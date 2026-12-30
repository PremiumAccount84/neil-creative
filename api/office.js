'use strict';
const core=require('./_bfd/core.cjs');
const {guard}=core;
const {pipeline,stage}=require('./_bfd/pipeline.cjs');
const crm=require('./_bfd/companies.cjs');
const {get}=require('@vercel/blob');
const Stripe=require('stripe');
const env=process.env;
const id=x=>typeof x==='string'?x:x?.id;
const address=x=>String(x||'').trim().toLowerCase();
const when=x=>x?x*1000:null;
const fmt=(amount,currency='usd')=>(amount/100).toLocaleString('en-US',{style:'currency',currency});
const validEmail=x=>typeof x==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)&&x.length<=254;
const safeLink=(url,host)=>{try{return new URL(url).origin==='https://'+host?url:null}catch{return null}};
async function readPortals(){
 const file=await get('neil-private/office-portals-v1.json',{access:'private',useCache:false});
 guard(file?.statusCode===200,'Portal directory unavailable.',503);
 const rows=await new Response(file.stream).json();
 guard(Array.isArray(rows)&&rows.every(x=>validEmail(x.email)&&/^[a-z][a-z0-9-]{0,47}$/.test(x.key)&&x.url==='/'+x.key),'Invalid client directory.',503);
 return rows
}
async function readOrders(){
 const file=await get('neil-private/tpr-orders-v1.json',{access:'private',useCache:false});
 if(!file)return [];
 guard(file.statusCode===200,'Could not read service orders.',503);
 return new Response(file.stream).json()
}
async function collect(resource,params,issues,label){
 const data=[];
 if(!resource)return data;
 try{
  for(let i=0;i<10;i++){
   const batch=await resource.list({limit:100,...params,...(data.length?{starting_after:data.at(-1).id}:{})});
   data.push(...batch.data);
   if(!batch.has_more)return data
  }
  issues.add(label+' limited to the latest 1,000 records. Open Stripe for earlier history.')
 }catch(e){
  // Report the category only. Raw processor errors can include sensitive details.
  const denied=e.statusCode===403||e.type==='StripePermissionError';
  const issue=denied?'Stripe denied read access to ':e.statusCode===401?'Stripe could not authenticate access to ':'Unable to load ';
  issues.add(issue+label.toLowerCase()+'.')
 }
 return data
}
const ended=s=>['canceled','incomplete_expired'].includes(s?.status);
function build(db,orders,sources,issues){
 const {customers,charges,invoices,plans,sessions,products}=sources;
 const clients=new Map(),byCustomer=new Map(),byOrder=new Map(),byRequest=new Map(),ledger=[],seen=new Set();
 const plansById=new Map(plans.map(s=>[s.id,s]));
 const linkedPlans=new Set();
 const activeCustomers=new Set(plans.filter(s=>!ended(s)).map(s=>id(s.customer)).filter(Boolean));
 const productNames=new Map(products.map(x=>[x.id,x.name]));
 const getPerson=(email,name,key,phone)=>{
  email=address(email);
  const ref=email||key;
  if(!clients.has(ref))clients.set(ref,{ref,email,name:name||email||'No contact provided',phone:phone||'',activity:[],services:[],due:[],orders:[]});
  const p=clients.get(ref);
  if(!p.phone&&phone)p.phone=phone;
  if(name&&(!p.name||p.name===email||p.name==='No contact provided'))p.name=name;
  return p
 };
 const event=(p,text,at)=>{if(at)p.activity.push({text,at})};
 const payment=(p,row)=>{
  if(seen.has(row.id)||row.intent&&seen.has(row.intent))return;
  seen.add(row.id);if(row.intent)seen.add(row.intent);
  ledger.push({...row,ref:p.ref});event(p,row.status+' · '+row.label,row.at)
 };
 const remember=(p,x)=>{if(id(x.customer))byCustomer.set(id(x.customer),p)};
 const locate=x=>byOrder.get(x.metadata?.nc_scope)||byRequest.get(x.metadata?.bfd_request)||byCustomer.get(id(x.customer))||getPerson(x.customer_email||x.customer_details?.email||x.billing_details?.email||x.receipt_email,x.customer_name||x.customer_details?.name||x.billing_details?.name,id(x.customer)||x.id,x.customer_phone||x.customer_details?.phone||x.billing_details?.phone);
 const txSession=new Map(sessions.map(s=>[s.id,s]));
 const pending=[],portalOwners=new Map(),verifiedBilling=new Map();
 for(const row of sources.portals||[]){
  const p=getPerson(row.email,row.name,row.key);
  p.portal={key:row.key,url:row.url,title:row.title,area:row.area};
  p.company=row.company;p.stage='Active';
  portalOwners.set(row.key,p)
 }
 for(const person of db.people){
  const p=getPerson(person.email,person.name||[person.firstName,person.lastName].join(' '),person.id);
  p.hasApplication=person.items.some(r=>!!stage(r));
  p.local=person.id;p.stage=p.portal?'Active':person.stage;p.firstName=person.firstName;p.lastName=person.lastName;
  p.notes=person.notes||'';p.follow=person.follow||'';
  // A new public form must not reassign an established contact.
  p.company=p.company||person.items.slice().reverse().find(r=>r.company)?.company||'';
  for(const r of person.items){
   if(r.id)byRequest.set(r.id,p);
   if(r.payment?.subscription&&!ended(plansById.get(id(r.payment.subscription)))||
      r.payment?.customer&&activeCustomers.has(id(r.payment.customer)))linkedPlans.add(p.ref);
   if(r.payment&&r.id&&r.email===person.email){
    if(r.billingEmail&&r.payment.customer)verifiedBilling.set(r.payment.customer,p);
    (p.deliverables??=[]).push({id:r.id,name:r.product.name,resource:r.resource||'',at:r.created});
   }
   if(r.id&&r.email===person.email&&(r.application||r.inquiry||['audit','advisory'].includes(r.type))&&!r.sample)p.workspace=true;
   if(!r.cancelled&&!r.deniedAt&&r.status==='approved'&&r.start&&(!r.end||r.end>Date.now())&&!r.auditCompletedAt)p.booked=true;
   const label=r.product?.name||'Service inquiry';
   p.site=p.site||r.site||'';p.company=p.company||r.company||'';p.phone=p.phone||r.phone||'';
   if(r.application?.decidedAt)event(p,'Application · '+r.application.state,r.application.decidedAt);
   if(r.profileAt)event(p,'Application submitted',r.profileAt);
   event(p,label+' · '+(r.phase||r.status||'Added'),r.created);
   for(const [k,v] of [['approvedAt','Approved'],['acceptedAt','Accepted'],['deniedAt','Declined'],['invitedAt','Interview invitation'],['interviewCompletedAt','Interview complete']])event(p,v+' · '+label,r[k]);
   const session=txSession.get(r.session?.id||r.payment?.sessionId);
   if(session)remember(p,session);
   if(r.payment||session?.payment_status==='paid'){
    const sub=r.payment?.subscription||id(session?.subscription);
    if(!sub||!plans.some(x=>x.id===sub))p.services.push({name:label,status:sub?'Subscription recorded':'Purchased',amount:r.product?.amount,interval:r.product?.interval,sub});
    if(r.payment&&!session)pending.push([p,{id:r.payment.sessionId||r.id,intent:r.payment.paymentIntent,amount:r.payment.amount,at:r.payment.at,label,currency:'usd',status:'Paid'}])
   }else if(r.id&&!r.cancelled&&!r.deniedAt&&r.approvedBy&&(r.status==='authorized'||(r.status==='approved'&&r.start>Date.now())||r.phase==='payment')&&(!session||session.payment_status==='unpaid'&&session.status!=='complete')){
    p.due.push({type:'booking',id:r.id,label,amount:r.product.amount-(r.credit||0),currency:'usd',email:r.email,interval:r.product.interval})
   }
  }
 }
 for(const s of customers){
  const p=verifiedBilling.get(s.id)||getPerson(s.email,s.name,s.id,s.phone);
  byCustomer.set(s.id,p);p.customers=[...(p.customers||[]),s.id];
  event(p,'Stripe customer created',when(s.created))
 }
 for(const r of orders){
  const session=txSession.get(r.session),who=session?.customer_details;
  const p=portalOwners.get('thumbprint')||byCustomer.get(id(session?.customer))||getPerson(who?.email||session?.customer_email||r.consent?.billing,who?.name||r.consent?.signer||r.q.person,'order-'+r.id,who?.phone);
  if((r.paid?.subscription&&!ended(plansById.get(id(r.paid.subscription))))||
    (session?.subscription&&!ended(plansById.get(id(session.subscription)))))linkedPlans.add(p.ref);
  byOrder.set(r.id,p);if(session&&!byCustomer.has(id(session.customer)))remember(p,session);
  const paid=!!r.paid||session?.payment_status==='paid',sub=r.paid?.subscription||id(session?.subscription);
  const order={id:r.id,at:r.created,paid,sub,signer:r.consent?.signer,lines:r.q.lines.map(({name,amount,work})=>({name,amount,work})),monthly:r.q.monthly,standard:r.q.standard,setup:r.q.setup};
  p.orders.push(order);
  event(p,paid?'Service order placed':'Checkout started',r.created);
  if(paid&&(!sub||!plans.some(x=>x.id===sub)))p.services.push({name:'Custom service plan',amount:r.q.monthly,interval:'month',sub,status:'Subscription recorded'});
  if(r.paid&&!session)pending.push([p,{id:r.session,at:r.paid.at,amount:r.paid.amount,currency:'usd',status:'Paid',label:'Custom service plan'}]);
  const billing=address(session?.customer_details?.email||session?.customer_email||r.consent?.billing);
  if(!paid&&validEmail(billing)&&address(r.consent?.billing)===billing&&session?.payment_status==='unpaid'&&session.status!=='complete')p.due.push({type:'order',id:r.id,amount:r.q.monthly+r.q.setup,label:'Service order',email:billing,currency:'usd'})
 }
 for(const s of sessions){
  if(!s.metadata?.nc_scope&&!s.metadata?.bfd_request&&s.status!=='complete')continue;
  const p=locate(s);if(!byCustomer.has(id(s.customer)))remember(p,s);
  if(s.subscription&&!ended(plansById.get(id(s.subscription))))linkedPlans.add(p.ref);
  if(s.payment_status!=='paid')continue;
  const label=s.metadata?.nc_scope?'Custom service plan':s.metadata?.bfd_request?'Booking':'Stripe checkout';
  pending.push([p,{id:s.id,intent:id(s.payment_intent),invoice:id(s.invoice),amount:s.amount_total,currency:s.currency,status:'Paid',at:when(s.created),label}])
 }
 for(const s of plans){
  const p=locate(s);if(!byCustomer.has(id(s.customer)))remember(p,s);
  const closed=ended(s);
  if(!closed){
   (p.subscriptions??=[]).push({id:s.id,status:s.status,customer:id(s.customer),ending:!!(s.cancel_at_period_end||s.cancel_at)});
  }
  for(const i of s.items.data){
   const name=productNames.get(id(i.price?.product))||i.price?.nickname||'Subscription';
   event(p,'Subscription started · '+name,when(s.start_date||s.created));
   if(closed){event(p,'Subscription ended · '+name,when(s.ended_at));continue}
   p.services.push({name,status:s.status.replaceAll('_',' '),sub:s.id,amount:i.price?.unit_amount==null?null:i.price.unit_amount*(i.quantity||1),currency:i.price.currency,interval:i.price.recurring?.interval,until:when(i.current_period_end||s.current_period_end),ending:!!(s.cancel_at_period_end||s.cancel_at)})
  }
 }
 const paidInvoices=new Set(),intents=new Map();
 for(const inv of invoices){
  const p=locate(inv);remember(p,inv);
  const label=inv.number||'Invoice';
  for(const ip of inv.payments?.data||[]){const pi=id(ip.payment?.payment_intent);if(pi)intents.set(pi,inv.id)}
  if(id(inv.payment_intent))intents.set(id(inv.payment_intent),inv.id);
  if(inv.status==='open'&&inv.amount_remaining>0){
   const eligible=inv.hosted_invoice_url&&(inv.collection_method==='send_invoice'||inv.attempt_count>0);
   event(p,'Open invoice · '+label,when(inv.created));
   p.due.push({type:'invoice',id:inv.id,amount:inv.amount_remaining,currency:inv.currency,label,email:inv.customer_email,disabled:!eligible,due:when(inv.due_date),auto:inv.collection_method==='charge_automatically'})
  }
  if(inv.status==='paid'&&inv.amount_paid>0)paidInvoices.add(inv.id)
 }
 const covered=new Set();
 for(const c of charges){
  const p=locate(c),pi=id(c.payment_intent),invoice=id(c.invoice)||intents.get(pi);
  if(invoice&&c.paid)covered.add(invoice);
  const status=c.refunded?'Refunded':c.amount_refunded?'Partial refund':c.status==='failed'?'Failed':!c.captured?'Pending':c.paid?'Paid':'Pending';
  payment(p,{id:c.id,refundable:c.livemode===true&&c.paid&&c.captured&&!c.disputed&&!c.refunded&&c.status==='succeeded'&&c.currency==='usd'?Math.max(0,c.amount_captured-(c.amount_refunded||0)):0,at:when(c.created),amount:c.amount_captured||c.amount,currency:c.currency,refund:c.amount_refunded||0,status,intent:pi,label:c.description||'Card payment'})
 }
 for(const inv of invoices){
  if(!paidInvoices.has(inv.id)||covered.has(inv.id)||charges.length&&!inv.payments?.data?.length&&!inv.payment_intent)continue;
  payment(locate(inv),{id:inv.id,at:when(inv.status_transitions?.paid_at||inv.created),amount:inv.amount_paid,currency:inv.currency,label:inv.number||'Invoice',status:'Paid',intent:id(inv.payment_intent)});
  covered.add(inv.id)
 }
 for(const [p,row] of pending){
  if(row.invoice&&covered.has(row.invoice))continue;
  if(!row.intent&&ledger.some(x=>x.ref===p.ref&&x.amount===row.amount&&x.status!=='Failed'&&Math.abs(x.at-row.at)<86400000))continue;
  payment(p,row)
 }
 const guide=portalOwners.get('allison')
 if(guide&&db.coaching&&db.coaching.email===guide.ref){
  const r=db.coaching
  if(r.paid==='Stripe'&&!r.ended&&!ended(plansById.get(r.sub))&&!guide.services.some(s=>s.sub===r.sub)){
   guide.services.push({name:'Monthly coaching',amount:r.amount,interval:'month',currency:'usd',sub:r.sub,status:r.ending?'Ending':r.failedAt?'Payment issue':'Enrolled'})
  }
  for(const item of r.payments||[]){
   if(item.channel==='Stripe'&&(covered.has(item.id)||paidInvoices.has(item.id)||ledger.some(x=>x.id===item.id||item.id===r.first&&x.id===r.session)))continue
   payment(guide,{id:item.id,at:item.at,label:item.label+' · '+item.channel,amount:item.amount,currency:'usd',status:'Paid'})
  }
 }
 for(const m of db.clientMeetings||[]){
  const person=getPerson(m.email,m.name,m.email);
  if(!m.cancelled&&!m.deniedAt&&m.status==='approved'&&(m.end||m.start)>Date.now())person.booked=true;
  event(person,'Client session · '+m.status,m.created)
 }
 const paidRefs=new Set(ledger.filter(t=>t.status==='Paid').map(t=>t.ref));
 const deleted=new Set(db.deletedClientRefs||[]);
 for(const p of clients.values()){
  p.deleted=deleted.has(p.ref);
  const access=core.sessionAccess(db,p.email);
  p.paidHistory=paidRefs.has(p.ref);
  // Preserve existing clients during an upgrade. Unpaid applicants remain
  // accessible via Prospects, Payment due and their direct contact link.
  p.prospectOnly=!!(p.hasApplication&&!p.portal&&!p.paidHistory&&!p.services.length&&!p.orders.length&&p.stage!=='Active');
  delete p.hasApplication;
  p.canSchedule=!!access;
  const hasPlan=linkedPlans.has(p.ref)||p.subscriptions?.length||p.services.some(s=>s.sub)||
    p.customers?.some(key=>activeCustomers.has(key))||
    (access?.subscription&&!ended(plansById.get(access.subscription)));
  p.deleteBlock=hasPlan?'All subscriptions must end before you can delete this client.':
    p.portal?'This client has an active portal.':
    p.stage==='Active'?'Change the Active status to Closed in Contacts before deleting.':
    p.booked?'This client has a confirmed session.':
    access&&!access.subscription?'Turn off client session requests before deleting.':
    issues.size?'Refresh after all billing and client records are available.':'';
  // Show a returning client with new activity even if their old record was removed.
  if(p.deleted&&(hasPlan||p.portal||p.stage==='Active'||p.booked||access&&!access.subscription))p.deleted=false;

  const extra=(db.officeContacts||[]).find(x=>x.ref===p.ref);
  if(extra){p.phone=extra.phone||p.phone;p.company=extra.company||p.company;event(p,'Contact updated',extra.at)}
  for(const h of db.officeReminders||[])if(h.ref===p.ref)event(p,h.sent?'Payment reminder sent':'Reminder delivery unconfirmed',h.at);
  for(const d of p.due)d.last=(db.officeReminders||[]).find(h=>h.id===d.id)?.at;
  p.activity.sort((a,b)=>b.at-a.at)
 }
 const {requests}=pipeline(db);
 const upcoming=core.items(db).concat(db.clientMeetings||[]).filter(r=>!r.cancelled&&!r.deniedAt).map(r=>({at:r.interview?.start||r.start,label:r.interview?'Interview':r.product?.name,name:r.name})).filter(x=>x.at>Date.now()).sort((a,b)=>a.at-b.at).slice(0,3);
 return {...crm.directory(db,[...clients.values()]),requests,upcoming,published:!!db.published,clients:[...clients.values()],ledger:ledger.sort((a,b)=>b.at-a.at),products:db.products.map(({id,name,amount,flow,interval,revision,active,product})=>({id,name,amount,flow,interval,revision,active,product})),version:db.version,issues:[...issues],at:Date.now()}
}
async function snapshot(db,stripe){
 const issues=new Set();
 if(!stripe)issues.add('Stripe is disconnected. Only local records are shown.');
 const [portals,orders,customers,charges,invoices,plans,sessions,products]=await Promise.all([
  readPortals().catch(()=>{issues.add('Client portal directory unavailable.');return []}),
  readOrders().catch(()=>{issues.add('Service orders are unavailable.');return []}),
  collect(stripe?.customers,{},issues,'Customers'),collect(stripe?.charges,{},issues,'Payments'),
  collect(stripe?.invoices,{expand:['data.payments']},issues,'Invoices'),
  collect(stripe?.subscriptions,{status:'all'},issues,'Subscriptions'),
  collect(stripe?.checkout.sessions,{},issues,'Checkout sessions'),
  collect(stripe?.products,{},issues,'Product names')
 ]);
 if(stripe){
  const refs=[...orders.map(r=>r.session),...core.items(db).map(r=>r.session?.id)].filter(s=>s&&!sessions.some(x=>x.id===s));
  if(refs.length>40)issues.add('Some older orders require individual verification.');
  for(let k=0;k<Math.min(refs.length,40);k+=5)await Promise.all(refs.slice(k,k+5).map(async key=>{
   try{sessions.push(await stripe.checkout.sessions.retrieve(key))}catch{issues.add('Some checkouts could not be verified.')}
  }))
 }
 const denied=[...issues].filter(t=>t.startsWith('Stripe denied read access to '));
 if(denied.length){
  for(const t of denied)issues.delete(t);
  issues.add('Stripe denied read access to '+denied.map(t=>t.slice('Stripe denied read access to '.length,-1)).sort().join(', ')+'.')
 }
 const data=build(db,orders,{portals,customers,charges,invoices,plans,sessions,products},issues)
 const guide=data.clients.find(p=>p.portal?.key==='allison')
 if(guide&&stripe){
  try{
   const coaching=require('./_bfd/coaching.cjs')
   const r=coaching.current(db,guide.ref)
   guide.phase={amount:r.amount||await coaching.amount(stripe),paid:r.paid||'',today:coaching.day(Date.now()),open:r.attempt&&!r.paid&&r.expires>Date.now()/1000}
  }catch{guide.phase={unavailable:true}}
 }
 return data
}
async function remind(store,stripe,auth,b){
 const {db,commit}=store;
 guard(stripe&&b.confirm===true&&typeof b.id==='string'&&validEmail(b.email),'Review the recipient and payment.',400);
 const log=db.officeReminders||=[];
 guard(!log.some(h=>h.id===b.id&&Date.now()-h.at<86400000),'A reminder was already attempted in the last 24 hours.',409);
 let email,amount,currency='usd',label,url,monthly=false;
 const verify=()=>guard(address(email)===address(b.email)&&validEmail(email)&&b.amount===amount&&amount>0&&currency===b.currency,'The amount or email changed. Refresh before sending.',409);
 if(b.type==='invoice'){
  const inv=await stripe.invoices.retrieve(b.id);
  guard(inv.livemode&&inv.status==='open'&&inv.amount_remaining>0&&(inv.collection_method==='send_invoice'||inv.attempt_count>0),'No outstanding invoice to remind.',409);
  email=inv.customer_email;amount=inv.amount_remaining;currency=inv.currency;label=inv.number||'your invoice';
  url=safeLink(inv.hosted_invoice_url,'invoice.stripe.com')
 }else if(b.type==='booking'){
  const r=core.byId(db,b.id);email=r.email;amount=r.product.amount-(r.credit||0);label=r.product.name;monthly=r.product.interval==='month';verify();
  guard(!r.payment&&r.approvedBy===core.owner&&!r.cancelled&&!r.deniedAt&&(r.status==='authorized'||(r.status==='approved'&&r.start>Date.now())||r.phase==='payment'),'Payment is no longer pending.',409);
  url='https://app.neilcreative.com/workspace?tab=billing'
 }else if(b.type==='order'){
  const order=(await readOrders()).find(o=>o.id===b.id);
  guard(order?.session&&!order.paid,'Order is no longer pending.',409);
  const s=await stripe.checkout.sessions.retrieve(order.session);
  guard(s.livemode&&s.status!=='complete'&&s.payment_status==='unpaid'&&s.client_reference_id===order.id,'Order is no longer pending.',409);
  email=s.customer_details?.email||s.customer_email||order.consent?.billing;amount=s.amount_total;currency=s.currency;label='your service order';
  url=core.site+'/thumbprint?order='+order.id
 }else guard(false);
 verify();guard(url,'There is no verified payment link for this balance.',409);
 const g=await core.google(db);guard(g?.gmail,'Reconnect your email in booking settings.',409);
 const entry={id:b.id,ref:b.ref,at:Date.now(),sent:false};
 log.unshift(entry);db.officeReminders=log;await commit();
 const msg=['Hello,','', 'A quick reminder from Neil Creative. Your payment of '+fmt(amount,currency)+' for '+label+' is still open.'+(monthly?' This is a monthly subscription.':''),'','Review the details and pay securely here.',url,'','If you’ve already paid, please disregard this message. Reply with any questions.','','Neil Creative'].join('\n');
 try{await g.mail(email,'Payment reminder from Neil Creative',msg);entry.sent=true;await commit()}
 catch{guard(false,'Delivery could not be confirmed. Check Sent Mail before trying again.',502)}
}
// Resolve the target again from the authenticated directory before writing to Stripe.
async function billingChange(db,stripe,b){
 guard(stripe&&b.confirm===true&&typeof b.id==='string'&&b.ref,'Confirm the billing change.');
 const view=await snapshot(db,stripe);
 const p=view.clients.find(x=>x.ref===b.ref);
 guard(p&&p.name===b.name,'Client changed. Refresh and try again.',409);
 try{
  if(b.action==='cancelSubscription'){
   const plan=p.subscriptions?.find(s=>s.id===b.id);
   guard(plan&&plan.customer&&plan.status===b.status&&plan.ending===b.ending,'Subscription changed. Refresh and review it.',409);
   const sub=await stripe.subscriptions.retrieve(plan.id);
   guard(sub.livemode&&sub.id===plan.id&&id(sub.customer)===plan.customer&&!ended(sub)&&
     sub.status===plan.status&&!!(sub.cancel_at_period_end||sub.cancel_at)===plan.ending,
     'Subscription changed. Refresh and review it.',409);
   const result=await stripe.subscriptions.cancel(plan.id,{prorate:false,invoice_now:false});
   guard(result.id===plan.id&&result.status==='canceled','Refresh to check the cancellation.',409);
   return {ok:true,status:result.status};
  }
  const t=view.ledger.find(x=>x.id===b.id&&x.ref===p.ref);
  guard(t?.refundable>0&&t.refundable===b.amount&&t.currency==='usd'&&b.currency===t.currency&&
    Number.isSafeInteger(b.amount)&&t.at===b.at,'Payment changed. Refresh and review it.',409);
  const c=await stripe.charges.retrieve(t.id);
  guard(c.id===t.id&&c.livemode&&c.paid&&c.captured&&c.status==='succeeded'&&!c.disputed&&!c.refunded&&
    c.currency===t.currency&&c.amount_captured===t.amount&&c.amount_refunded===t.refund&&
    c.amount_captured-c.amount_refunded===b.amount,'Payment changed. Refresh and review it.',409);
  const result=await stripe.refunds.create({charge:c.id,amount:b.amount},
    {idempotencyKey:'office-refund-'+c.id+'-'+c.amount_refunded+'-'+b.amount});
  guard(id(result.charge)===c.id&&result.amount===b.amount&&['succeeded','pending','requires_action'].includes(result.status),
    'Refund not confirmed. Review this payment in Stripe before retrying.',409);
  return {ok:true,status:result.status};
 }catch(e){
  if(e.safe)throw e;
  if(e.statusCode===403||e.type==='StripePermissionError')guard(false,'Stripe denied this action. Check the app’s restricted key permissions.',403);
  guard(false,'Stripe did not confirm this change. Check Stripe before retrying.',502);
 }
}
module.exports=async function office(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex');
 const send=(data,status=200)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
 try{
  guard(env.VERCEL_ENV==='production'&&core.cookie(req,'bfd'),'Sign in to Neil Creative.',401);
  guard(['GET','POST'].includes(req.method),'Unsupported method.',405);
  if(req.method==='POST')guard(req.headers.origin===core.site&&req.headers['content-type']?.split(';')[0]==='application/json','Invalid request.',403);
  const store=await core.storage(),{db}=store,auth=core.authenticated(req,db);
  guard(auth,'Sign in to Neil Creative.',401);
  const stripe=/^rk_live_/.test(env.BFD_STRIPE_SECRET_KEY||'')?new Stripe(env.BFD_STRIPE_SECRET_KEY,{maxNetworkRetries:1,timeout:6000}):null;
  if(req.method==='GET')return send(await snapshot(db,stripe));
  const b=req.body;
  guard(b&&b.version===db.version&&typeof b.ref==='string'&&b.ref.length<=320,'Records changed. Refresh to continue.',409);
  if(['company','review'].includes(b.action)){
   const view=await snapshot(db,stripe);
   const companyId=crm.save(db,b,view);
   await store.commit();return send({ok:true,companyId})
  }
  if(b.action==='cancelSubscription'||b.action==='refundCharge'){
   guard(auth.emailVerified&&auth.email===core.owner,'Sign in as the owner.',403);
   return send(await billingChange(db,stripe,b));
  }
  if(b.action==='deleteClient'||b.action==='restoreClient'){
   guard(auth.emailVerified&&auth.email===core.owner,'Sign in as the owner.',403);
   guard(b.confirm===true&&b.ref&&b.name,'Confirm the client change.');
   const view=await snapshot(db,stripe);
   const person=view.clients.find(p=>p.ref===b.ref);
   const remove=b.action==='deleteClient';
   if(remove)guard(person&&!person.deleteBlock&&!view.issues.length,person?.deleteBlock||'Unable to verify client status.',409);
   guard(person&&person.name===b.name&&person.deleted!==remove,'Refresh the client list and try again.',409);
   // The directory merges local records, portals and Stripe. Keep the removal
   // in Neil Creative so a billing refresh cannot re-add the client.
   const refs=new Set(db.deletedClientRefs||[]);
   if(remove)refs.add(person.ref);
   else refs.delete(person.ref);
   db.deletedClientRefs=[...refs];
   await store.commit();
   return send({ok:true});
  }
  if(b.action==='sessionAccess'){
   guard(validEmail(b.ref)&&b.ref===address(b.ref)&&b.ref!==core.owner&&typeof b.enable==='boolean','Check the client email.')
   const person=(await snapshot(db,stripe)).clients.find(x=>x.ref===b.ref&&x.email===b.ref)
   guard(person,'Refresh the client list.',409)
   db.sessionAccess=(db.sessionAccess||[]).filter(x=>x.email!==b.ref)
   if(b.enable)db.sessionAccess.push({email:b.ref,name:person.name})
   await store.commit()
  }else if(b.action==='resource'){
   const person=db.people.find(x=>x.id===b.person);
   const r=person?.items.find(x=>x.id===b.request&&x.payment&&x.email===person.email);
   guard(r&&typeof b.url==='string'&&b.url.length<1800,'Please refresh this client.',409);
   if(b.url){
    let target;try{target=new URL(b.url)}catch{}
    guard(target?.protocol==='https:'&&!target.username&&!target.password,'Use a secure HTTPS link.');
    r.resource=target.href
   }else delete r.resource;
   await store.commit()
  }else if(b.action==='zelle'){
   const record=await require('./_bfd/viewer.cjs').guideRecord()
   guard(record?.email&&auth.emailVerified&&auth.email===core.owner,'Sign in as the owner.',403)
   await require('./_bfd/coaching.cjs').zelle(store,record,b,auth)
  }else if(b.action==='remind')await remind(store,stripe,auth,b);
  else if(b.action==='contact'){
   guard(typeof b.company==='string'&&b.company.length<=120&&typeof b.phone==='string'&&b.phone.length<=50);
   db.officeContacts=[{ref:b.ref,phone:b.phone.trim(),company:b.company.trim(),at:Date.now()},...(db.officeContacts||[]).filter(x=>x.ref!==b.ref)];await store.commit()
  }else guard(false);
  return send({ok:true})
 }catch(err){return send({error:err.safe?err.message:'Could not verify this request. Refresh and check the connection.'},err.safe?err.status:503)}
};
