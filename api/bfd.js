'use strict';
const {S,owner,newId,site,adminPath,bookPath,items,byId,storage,guard,digest,authenticated,signIn,credentials,google,starts,schedules,setHours,sessionAccess,contact,submit,cookie,setCookie}=require('./_bfd/core.cjs');
const crm=require('./_bfd/companies.cjs');
const submissions=require('./_bfd/submissions.cjs');
const env=process.env;
const {production,eligibleAudit,activeAccess,completed}=require('./_bfd/stripe.cjs');
const billing=store=>production({store,requireAdvisor:async actor=>actor});
const configured=()=>!!(env.BFD_STRIPE_SECRET_KEY&&env.BFD_STRIPE_WEBHOOK_SECRET);
async function paymentReady(store){
 if(!configured())return false;
 try{return await billing(store).validateCatalog(store.db.products)}
 catch(e){console.error('Catalog check failed',e.type||e.name,e.code||'');return false}
}
async function rawEvent(req){
 const body=Object.getOwnPropertyDescriptor(req,'body')?.value;
 if(Buffer.isBuffer(body)||typeof body==='string')return bytes(req,1048576);
 const chunks=[];let total=0;
 for await(const value of req){
  total+=value.length;guard(total<=1048576,'Webhook too large.',413);chunks.push(Buffer.from(value));
 }
 return Buffer.concat(chunks);
}
const pub=({id,name,amount,flow,interval,revision})=>({id,name,amount,flow,interval,revision,active:true});
async function bytes(req,max){
 if(Buffer.isBuffer(req.body)){guard(req.body.length<=max);return req.body}
 if(typeof req.body==='string'){guard(Buffer.byteLength(req.body)<=max);return Buffer.from(req.body)}
 const parts=[];let length=0;
 for await(const chunk of req){length+=chunk.length;guard(length<=max,'Body too large.',413);parts.push(Buffer.from(chunk))}
 return Buffer.concat(parts);
}
const current=(db,b)=>guard(db.version===b.version,'Please refresh. Another change was saved.',409);
function recipientLink(r){
 return 'https://app.neilcreative.com/workspace';
}
async function deliver(store,r,g,auth){
 const {commit}=store;
 const send=async(subject,msg)=>g.mail(r.email,subject,'Hi '+r.firstName+',\n\n'+msg+'\n\nChristian Neil Jones\nNeil Creative');
 if(r.status==='approved'||r.phase==='scheduled'){
  if(!r.eventCreated){await g.event(r);r.eventCreated=true;await commit()}
 }
 if(r.application){
  const note={held:'You’re on the waitlist. I’ll be in touch when a spot opens.',declined:'Thank you for applying. I’m unable to move forward at this time.',recommendAudit:'I recommend starting with the $500 Brand Audit. Reply to discuss the next step.',recommendAdvisory:'I recommend Executive Advisory at $2,500 per month. Reply to discuss the next step.'};
  await send('Your Brand for Demand application',note[r.application.state]+'\n\n'+recipientLink(r));
 }else if(r.status==='authorized'&&!r.payment){
  await send('Your Brand Audit is approved','Sign in to pay $500 once, then choose a time for your audit.\n\n'+recipientLink(r));
 }else if(r.phase==='invited'){
  await send('Your Brand for Demand interview','I’d like to hear more about your business. Sign in with this email address to choose a free 30-minute interview in your portal.\n\n'+recipientLink(r));
 }else if((r.phase==='payment'||r.status==='approved')&&!r.payment){
  const url='https://app.neilcreative.com/workspace';
  const price=r.credit?'$2,000 for your first month after your $500 Brand Audit credit, then $2,500':(r.product.amount/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
  const when=r.type==='audit'?new Date(r.start).toLocaleString('en-US',{timeZone:S.zone,dateStyle:'full',timeStyle:'short'})+' Eastern time':'';
  await send(r.type==='audit'?'Your booking has been approved':'Your application has been approved',
    (when?'Your session is confirmed for '+when+'. Your calendar invitation includes a Google Meet link.':'I’d love to work with you. You’re accepted.')+
    '\n\n'+r.product.name+' · '+price+(r.product.interval==='month'?' per month. Your subscription automatically renews each month until cancelled.':' one time.')+
    '\n\nSign in with this email to review your service and pay securely by card or Apple Pay where available.\n'+url+
    '\n\nYou can return to the portal anytime to check your service and billing.');
 }else if(['declined','screenedOut'].includes(r.phase)||r.status==='declined'){
  await send('An update on your request','Thank you for your interest in '+r.product.name+'. I’m unable to move forward with this request.');
 }
 r.delivery='sent';r.sentAt=Date.now();await commit();
}
async function perform(req,res){
 const url=new URL(req.url,site),q=url.searchParams;
 const send=(data,code=200)=>{res.statusCode=code;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
 guard(env.VERCEL_ENV==='production','Booking is available only on Neil Creative.',503);
 if(q.has('event')){
  guard(q.get('event')==='stripe'&&configured()&&req.method==='POST','Not found.',404);
  const signature=req.headers['stripe-signature'];
  guard(signature,'Signature required.',400);
  const raw=await rawEvent(req);
  // Reject invalid requests before reading any client data.
  const Stripe=require('stripe');
  let event;
  try{event=new Stripe(env.BFD_STRIPE_SECRET_KEY).webhooks.constructEvent(raw,signature,env.BFD_STRIPE_WEBHOOK_SECRET)}
  catch{guard(false,'Invalid signature.',400)}
  if(event.data?.object?.metadata?.nc_coaching||['invoice.paid','invoice.payment_failed','customer.subscription.updated','customer.subscription.deleted'].includes(event.type)){
   await require('./_bfd/coaching.cjs').event(event)
   return send({received:true})
  }
  if(event.type==='checkout.session.completed'&&event.data?.object?.metadata?.nc_scope){
   await require('./_bfd/tpr.cjs').confirmed(event.data.object);
   return send({received:true});
  }
  if(event.type!=='checkout.session.completed'||!event.data?.object?.metadata?.bfd_request)return send({ignored:true});
  const received=await billing(await storage()).receive(raw,signature);
  return send({received:!!(received.paid||received.duplicate)});
 }
 if(req.method==='POST')guard(req.headers.origin===site&&req.headers['content-type']?.split(';')[0]==='application/json','Invalid origin.',403);
 if(req.method==='GET'&&q.has('admin')&&!cookie(req,'bfd'))return send({login:true,configured:credentials()},401);
 const store=await storage(),{db,commit}=store;
 const auth=authenticated(req,db);
 if(req.method==='GET'&&(q.has('login')||q.has('code')||q.has('state'))){
  guard(req.headers.host==='neilcreative.com','Please use neilcreative.com.',403);
  return signIn(req,res,url,store);
 }
 if(req.method==='GET'&&q.has('status')){
  const connected=!!(db.grant&&credentials());
  return send({storage:true,google:connected,payments:configured(),open:!!(db.published&&connected&&configured()),
    products:db.published?db.products.filter(p=>p.active).map(pub):[]});
 }
 if(req.method==='GET'&&q.has('admin')){
  if(!auth)return send({login:true,configured:credentials()},401);
  if(q.get('since')===String(db.version))return send({unchanged:true});
  const g=await google(db).catch(()=>null);
  const [connected,payments,report]=await Promise.all([g?g.grid().catch(()=>null):null,paymentReady(store),submissions.status(db,g)]);

  return send({pipeline:require('./_bfd/pipeline.cjs').pipeline(db),now:Date.now(),grid:connected,settings:db.settings,schedules:schedules(db),clientMeetings:db.clientMeetings||[],products:db.products,people:db.people,deletedClientRefs:db.deletedClientRefs||[],version:db.version,published:db.published,connected:!!connected,gmail:!!g?.gmail,payments,...report});
 }
 if(req.method==='GET'){
  const review=q.has('review')&&!!auth;
  if(!review)return send(db.published?{open:false,apply:true}:{open:false});
  if(!db.grant)return send({open:false});
  if(q.has('review')&&!auth)return send({open:false});
  const g=await google(db),grid=await g.grid();
  return send({open:true,review,now:Date.now(),length:db.settings.length,window:db.settings.window,products:db.products.filter(p=>p.active).map(pub),times:starts(db,grid)});
 }
 guard(req.method==='POST','Method not supported.',405);
 if(req.headers['content-length'])guard(Number(req.headers['content-length'])<=48000,'Body too large.',413);
 const b=req.body&&typeof req.body==='object'&&!Buffer.isBuffer(req.body)?req.body:JSON.parse((await bytes(req,48000)).toString());
 guard(b&&typeof b.action==='string');
 const ip=req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||'unknown';
 if(b.action==='onboard'){
  return send({error:'Sign in to your portal to apply.'},403);
 }
 if(b.action==='waitlist'){
  const r=submissions.waitlist(db,b,ip);
  if(r){
   crm.capture(r,b);
   if(typeof b.profileToken==='string'&&/^[a-f0-9]{32}$/.test(b.profileToken))r.profileKey=digest(b.profileToken);
   if(db.published&&b.service==='implementation'){
    r.inquiry=true;
    const p=db.people.find(p=>p.items.includes(r));if(p?.stage==='Waitlist')p.stage='New';
   }
   await submissions.capture(store,r)
  }
  return send({ok:true});
 }
 if(b.action==='submit'){
  if(b.review!==true)return send({error:'Apply through your portal.'},403);
  guard(auth,'Sign in to test this form.',401);
  const g=await google(db),grid=await g.grid();
  if(db.products.find(p=>p.id===b.product)?.flow==='audit')guard(starts(db,grid).includes(b.time),'Please select another available time.',409);
  submit({...db,people:[],rates:[]},b,grid,ip);
  return send({ok:true,review:true});
 }
 if(['invitation','schedule'].includes(b.action)){
  const r=byId(db,b.id);
  guard(!r.applicationId&&r.phase==='invited'&&r.invite&&r.invite===b.token,'This invitation is no longer active.',410);
  const g=await google(db),grid=await g.grid(),times=starts(db,grid,true);
  if(b.action==='invitation')return send({times,product:pub(r.product),now:Date.now()});
  guard(times.includes(b.time),'Choose a new time. This time is unavailable.',409);
  r.interview={start:b.time,end:b.time+30*S.minute,length:30,buffer:schedules(db).interview.buffer,timezone:S.zone};r.phase='scheduled';delete r.invite;r.delivery='pending';
  await commit();let sent=true;try{await deliver(store,r,g,null)}catch{sent=false}
  return send({ok:true,sent});
 }
 guard(auth,'Sign in to continue.',401);
 if(b.action==='logout'){
  db.sessions=db.sessions.filter(s=>s.hash!==digest(cookie(req,'bfd')));await commit();
  res.setHeader('Set-Cookie',setCookie('bfd','',0));return send({ok:true});
 }
 current(db,b);
 if(['sheet-create','sheet-check','sync-copies'].includes(b.action)){
  await submissions.manage(store,b.action);
  return send({ok:true});
 }
 if(b.action==='hours'){
  setHours(db,b.kind??'audit',b.settings);await commit();return send({ok:true});
 }
 if(['confirmSession','declineSession','retrySession'].includes(b.action)){
  const r=(db.clientMeetings||[]).find(x=>x.id===b.id)
  guard(r,'Unknown session.',404)
  const g=await google(db)
  if(b.action!=='retrySession'){
   guard(r.status==='pending','This request was already reviewed.',409)
   if(b.action==='confirmSession'){
    const s=schedules(db).client
    const access=sessionAccess(db,r.email);
    if(access?.subscription)guard(await activeAccess(db,access,new (require('stripe'))(env.BFD_STRIPE_SECRET_KEY)),'Check the active subscription before confirming.',409);
    guard(access&&r.length===s.length&&starts(db,await g.grid(),'client').includes(r.requestedStart),'Access or availability changed. Decline this request and ask for a new time.',409)
    Object.assign(r,{status:'approved',start:r.requestedStart,end:r.requestedStart+r.length*S.minute,buffer:s.buffer})
   }else r.status='declined'
   r.delivery='pending';await commit()
  }else guard(r.delivery==='pending'&&['approved','declined'].includes(r.status),'Delivery is complete.',409)
  try{
   if(r.status==='approved'){await g.event(r);r.eventCreated=true}
   else await g.mail(r.email,'Client session update','The requested time is unavailable. Please contact Neil Creative to arrange another session.')
   r.delivery='sent';await commit()
   return send({ok:true,sent:true})
  }catch{return send({ok:true,sent:false})}
 }
 if(b.action==='publish'){
  if(b.active===true){
   const g=await google(db);await g.grid();guard(g.gmail&&await submissions.checkSheet(g,db.sheetId)&&db.products.some(p=>p.active)&&await paymentReady(store),'Check email, Sheets, active products and Stripe before opening bookings.',409)
  }
  db.published=b.active===true;await commit();return send({ok:true});
 }
 if(b.action==='client'){
  const c=contact(b.data);guard(['New','In review','Follow up','Active','Waitlist','Closed'].includes(b.data.stage));
  const follow=b.data.follow||'';guard(!follow||/^\d{4}-\d\d-\d\d$/.test(follow));
  guard(!db.deletedClientRefs?.includes(c.email),'Restore this client from Clients → Deleted before editing or adding them.',409);
  guard(!db.people.some(x=>x.id!==b.id&&x.email===c.email),'That client already exists.',409);
  let person=db.people.find(x=>x.id===b.id);
  if(!b.id){
   const product=db.products.find(p=>p.active&&p.id===b.data.service);guard(product);
   if(b.data.company){
    guard(typeof b.data.company==='string'&&b.data.company.length<=120);
    db.officeContacts=[{ref:c.email,company:b.data.company.trim(),phone:db.officeContacts?.find(x=>x.ref===c.email)?.phone||'',at:Date.now()},...(db.officeContacts||[]).filter(x=>x.ref!==c.email)];
   }
   person={id:newId(),items:[{type:product.flow,product:{...product},created:Date.now()}]};db.people.unshift(person);
  }
  guard(person);Object.assign(person,c,{notes:String(b.data.notes||'').slice(0,4000),stage:b.data.stage,follow});await commit();return send({ok:true});
 }
 if(b.action==='product'){
  const op=b.command;
  guard(op&&['create','edit','archive','restore'].includes(op.action));
  if(op.action==='create')guard(/^[a-f0-9]{32}$/.test(op.id));
  if(op.action==='edit'||op.action==='create')guard(typeof op.name==='string'&&!/[\r\n]/.test(op.name)&&!db.products.some(p=>p.active&&p.id!==op.id&&p.name.toLowerCase()===op.name.toLowerCase()),'Choose a unique product name.');
  const old=db.products.find(p=>p.id===op.id);
  guard((op.action==='create'?!old:old)&&(old?.revision||0)===op.revision,'Reload the product list.',409);
  if(op.action==='restore')guard(!db.products.some(p=>p.active&&p.name.toLowerCase()===old.name.toLowerCase()),'Rename the active product first.');
  await billing(store).productChange(auth,op);return send({ok:true});
 }
 let r=byId(db,b.id);
 const now=Date.now();
 if(b.action==='auditReport'){
  guard(completed(r),'Mark this paid audit complete first.',409);
  guard(['draft','publish','hide'].includes(b.mode));
  if(b.mode==='hide'){
   guard(r.report,'No published report.',409);
   r.reportDraft??=r.report.text;
   delete r.report;
  }else{
   guard(typeof b.text==='string'&&b.text.trim()&&b.text.length<=10000,'Enter up to 10,000 characters.');
   if(b.mode==='draft')r.reportDraft=b.text.trim();
   else{
    r.report={text:b.text.trim(),at:now};
    delete r.reportDraft;
   }
  }
  await commit();return send({ok:true});
 }
 if(b.action==='auditComplete'){
  guard(!r.auditCompletedAt&&completed({...r,auditCompletedAt:now}),'Confirm payment and wait until the audit ends.',409);
  r.auditCompletedAt=now;
  const pending=items(db).find(x=>x.email===r.email&&x.phase==='payment'&&eligibleAudit(db,x)&&!x.credit);
  if(pending){
   guard(!pending.session,'Check the outstanding Stripe session before confirming this audit.',409);
   pending.creditAuditId=r.id;pending.credit=50000;
  }
  await commit();return send({ok:true});
 }
 if(b.action==='complete'){
  guard(r.phase==='scheduled'&&r.interview.end<=now,'Wait until the interview has ended.',409);
  r.phase='interviewed';r.interviewCompletedAt=now;await commit();return send({ok:true});
 }
 if(b.action==='decide'){
  r=require('./_bfd/onboarding.cjs').decide(db,r,b.decision);
 }else if(b.action==='retry'){
  guard(r.application&&r.delivery==='pending'&&!r.application.childId||['invited','payment','scheduled','declined','screenedOut'].includes(r.phase)||['authorized','approved','declined'].includes(r.status));
  guard(!r.payment||r.status==='approved'&&r.delivery==='pending');
 }else if(b.action==='invite'){
  guard(r.phase==='applied');r.invite=newId()+newId();r.phase='invited';r.invitedAt=now;
 }else if(b.action==='accept'){
  guard(r.phase==='interviewed'&&r.interviewCompletedAt&&r.interview.end<=now&&!r.session);
  const audit=eligibleAudit(db,r);
  if(audit){r.creditAuditId=audit.id;r.credit=50000}
  r.acceptedAt=now;r.approvedBy=owner;r.phase='payment';
 }else if(b.action==='deny'){
  if(r.status==='pending')r.status='declined';
  else{guard(['applied','interviewed'].includes(r.phase));r.phase=r.phase==='applied'?'screenedOut':'declined'}
  r.deniedAt=now;
 }else if(b.action==='approve'){
  guard(r.status==='pending'&&r.length===db.settings.length);
  guard(starts(db,await (await google(db)).grid()).includes(r.requestedStart),'This time is no longer available.',409);
  Object.assign(r,{approvedAt:now,approvedBy:owner,buffer:db.settings.buffer,status:'approved',start:r.requestedStart,end:r.requestedStart+r.length*S.minute});
 }else guard(false);
 const person=db.people.find(p=>p.items.includes(r));
 if(!r.application&&person&&['New','In review'].includes(person.stage))person.stage=r.deniedAt?'Closed':'In review';
 r.delivery='pending';await commit();
 try{await deliver(store,r,await google(db),auth);return send({ok:true,sent:true})}
 catch(e){console.error('Delivery incomplete',e.name,e.providerStatus||e.type||'');return send({ok:true,sent:false})}
}
async function handler(req,res){
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
 try{await perform(req,res)}catch(e){
  console.error('Booking request failed',e.name,e.providerStatus||e.status||e.type||'');
  if(!res.headersSent){res.statusCode=e.safe?e.status:503;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:e.safe?e.message:'Service unavailable. Please try again shortly.'}))}
 }
}
module.exports=handler;
module.exports.config={api:{bodyParser:false}};
