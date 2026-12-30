'use strict';
// Use in a trusted server process. Never load the preview's localStorage on this side.
const {randomBytes}=require('node:crypto');
const account='acct_1CcecnEaQg9tvSSU';
const owner='christian@neilcreative.com';
const catalog=[
  {id:'audit',name:'Brand Audit',amount:50000,flow:'audit',interval:'once',product:'prod_Vr2Nct8mDPUEnF',price:'price_1UpKIkEaQg9tvSSUgU17xBB5'},
  {id:'advisory',name:'Executive Advisory',amount:250000,flow:'advisory',interval:'month',product:'prod_Vr2MMvsOVPPYhx',price:'price_1UpKIEEaQg9tvSSUWERpj9ck'}
];
const textId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
function requireThat(ok,message){if(!ok)throw Error(message)}
const mode=p=>p.interval==='month'?'subscription':'payment';
const asId=value=>typeof value==='string'?value:value?.id;
function validate(p){
  requireThat(p&&textId(p.id)&&['advisory','audit'].includes(p.flow)&&['month','once'].includes(p.interval)&&
    typeof p.name==='string'&&p.name.trim()&&p.name.length<=60&&Number.isSafeInteger(p.amount)&&p.amount>=50&&p.amount<=99999999,'Invalid product');
}
function completed(r){
 return r.type==='audit'&&r.product?.id==='audit'&&r.approvedBy===owner&&r.status==='approved'&&!r.sample&&!r.cancelled&&!r.deniedAt&&
  r.payment?.status==='paid'&&r.payment.amount===50000&&r.payment.currency==='usd'&&r.payment.sessionId&&r.end<=Date.now()&&r.auditCompletedAt>=r.end&&r.auditCompletedAt<=Date.now();
}
function eligibleAudit(db,r){
 if(!db||r.product?.id!=='advisory'||r.product.product!==catalog[1].product||r.product.amount!==250000||r.product.interval!=='month')return;
 const rows=db.people.flatMap(p=>p.items).filter(x=>x.email===r.email&&!x.sample);
 if(rows.some(x=>x.id!==r.id&&x.product?.id==='advisory'&&(x.payment||x.creditAuditId)))return;
 return rows.find(x=>completed(x)&&(!r.creditAuditId||r.creditAuditId===x.id));
}
function total(db,r){
 if(!r.credit&&!r.creditAuditId)return r.product.amount;
 requireThat(r.credit===50000&&r.creditAuditId&&eligibleAudit(db,r)?.id===r.creditAuditId,'Check the completed audit credit');
 return r.product.amount-r.credit;
}
async function activeAccess(db,access,stripe){
 const r=db.people.find(p=>p.email===access.email)?.items.find(x=>x.email===access.email&&x.type==='advisory'&&x.payment?.subscription===access.subscription);
 if(!r||!access.subscription||r.cancelled||r.deniedAt||r.payment.status!=='paid')return false;
 try{
  const sub=await stripe.subscriptions.retrieve(access.subscription);
  return sub.id===access.subscription&&sub.livemode&&sub.status==='active'&&sub.metadata?.bfd_request===r.id&&asId(sub.customer)===r.payment.customer&&asId(sub.items?.data?.[0]?.price)===r.product.price;
 }catch{return false}
}
function approved(r){
  requireThat(r&&textId(r.id)&&!r.sample&&!r.cancelled&&!r.deniedAt&&!r.payment&&r.approvedBy===owner&&
   /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)&&r.type===r.product?.flow,'Advisor approval required');
  validate(r.product);
  const at=t=>Number.isSafeInteger(t)&&t>0&&t<=Date.now();
  if(r.type==='advisory'){
    requireThat(r.phase==='payment'&&at(r.invitedAt)&&at(r.interview?.end)&&r.invitedAt<=r.interview.end&&
      at(r.interviewCompletedAt)&&r.interviewCompletedAt>=r.interview.end&&at(r.acceptedAt)&&r.acceptedAt>=r.interviewCompletedAt,
      'Complete the interview and accept the application first');
  }else{
    requireThat(r.status==='authorized'&&r.applicationId&&at(r.approvedAt)&&!r.start||r.status==='approved'&&at(r.approvedAt)&&r.requestedStart===r.start&&Number.isSafeInteger(r.start)&&r.start>r.approvedAt,'Approve the audit first');
  }
}
function verifyPrice(price,p,live,active=true){
  requireThat(price&&price.id===p.price&&asId(price.product)===p.product&&price.livemode===live&&(!active||price.active)&&
    price.unit_amount===p.amount&&price.currency==='usd'&&price.billing_scheme==='per_unit'&&
    (p.interval==='month'?price.type==='recurring'&&price.recurring?.interval==='month'&&price.recurring.interval_count===1&&price.recurring.usage_type==='licensed':
    price.type==='one_time'&&!price.recurring),'Stripe price or billing frequency does not match');
}
// store.lockRequest and store.lockProduct serialize operations and commit changes atomically.
// Application authentication and the record IDs come from the trusted admin route.
function integration({stripe,store,requireAdvisor,live=false,webhookSecret,returnUrl}){
  const url=new URL(returnUrl);
  requireThat(url.protocol==='https:'&&!url.username&&!url.password&&(!live||['https://neilcreative.com','https://app.neilcreative.com'].includes(url.origin)),'Invalid checkout return URL');
  async function admin(auth){
    const who=await requireAdvisor(auth);
    requireThat(who?.emailVerified===true&&who.email===owner&&who.role==='advisor','Advisor access required');
  }
  const idKey=(id,revision,part)=>({idempotencyKey:['bfd',account,id,revision,part].join(':')});
  async function productChange(auth,command){
    await admin(auth);
    const {action,id,revision}=command;
    requireThat(['create','edit','archive','restore'].includes(action)&&textId(id)&&Number.isSafeInteger(revision)&&revision>=0,'Invalid product action');
    return store.lockProduct(id,async(old,save)=>{
      requireThat((old?.revision||0)===revision&&((action==='create')===!old),'Reload the product list');
      const rev=revision+1;
      const metadata={bfd_id:id,bfd_app:'brand_for_demand'};
      if(old){
        const object=await stripe.products.retrieve(old.product);
        const builtIn=live&&catalog.some(x=>x.id===old.id&&x.product===object.id);
        requireThat(object.id===old.product&&object.livemode===live&&(builtIn||(object.metadata?.bfd_id===id&&object.metadata?.bfd_app===metadata.bfd_app)),'Product is outside this catalog');
      }
      if(action==='archive'||action==='restore'){
        const active=action==='restore';
        requireThat(old.active!==active,'Product already in this state');
        // The app is the storefront. Keep prices usable for in-flight approvals and subscriptions.
        await stripe.products.update(old.product,{metadata:{...metadata,bfd_listed:String(active)}},idKey(id,rev,'visibility'));
        const next={...old,active,revision:rev};await save(next);return next;
      }
      const {name,amount,flow,interval}=command;
      const p={name,amount,flow,interval,id,active:true,revision:rev};
      validate(p);
      requireThat(!old||old.active,'Restore product before editing');
      const object=old||await stripe.products.create({name,metadata:{...metadata,bfd_listed:'true'}},idKey(id,rev,'product'));
      p.product=old?old.product:object.id;
      const same=old&&old.amount===amount&&old.interval===interval;
      const price=same?await stripe.prices.retrieve(old.price):await stripe.prices.create({
        product:p.product,currency:'usd',unit_amount:amount,...(interval==='month'?{recurring:{interval:'month'}}:{}),metadata
      },idKey(id,rev,'price'));
      p.price=price.id;
      verifyPrice(price,p,live);
      await stripe.products.update(p.product,{name,default_price:p.price,metadata:{...metadata,bfd_listed:'true'}},idKey(id,rev,'default'));
      await save(p);return p;
    });
  }
  async function checkout(auth,id){
    await admin(auth);
    return createSession(id);
  }
  async function memberCheckout(email,id,consent){
    requireThat(email&&consent?.accepted===true&&consent.email===email,'Sign in and review the payment terms');
    return createSession(id,consent);
  }
  async function createSession(id,consent){
    requireThat(textId(id),'Invalid request');
    return store.lockRequest(id,async(r,save)=>{
      approved(r);requireThat(id===r.id,'Wrong request');
      const p=r.product,due=total(store.db,r);
      if(consent){
        requireThat(r.email===consent.email&&p.price===consent.price&&p.amount===consent.amount&&p.interval===consent.interval&&(!r.credit||consent.firstPayment===due&&consent.credit===r.credit),'Offer changed');
        if(!r.memberConsent)await save({...r,memberConsent:consent});
      }
      if(r.type==='audit'&&r.status!=='authorized')requireThat(r.start>Date.now(),'Requested time is past');
      verifyPrice(await stripe.prices.retrieve(p.price),p,live);
      let attempt=1;
      if(r.session){
        const existing=await stripe.checkout.sessions.retrieve(r.session.id);
        requireThat(existing.livemode===live&&existing.client_reference_id===id&&existing.id===r.session.id&&existing.mode===mode(p)&&existing.amount_total===due&&existing.metadata?.bfd_price===p.price,'Wrong session');
        if(existing.status==='open'&&existing.url)return existing.url;
        requireThat(existing.status==='expired'&&existing.payment_status==='unpaid','Payment already completed or processing');
        attempt=r.session.attempt+1;
      }
      const metadata={bfd_request:id,bfd_price:p.price,bfd_service:p.flow};
      // Only reuse a Stripe customer previously confirmed for this same verified applicant.
      const person=store.db?.people.find(x=>x.email===r.email&&x.items.includes(r));
      const previous=person?.items.find(x=>x.email===r.email&&x.payment?.status==='paid'&&x.payment.customer);
      let customer;
      if(previous&&consent){
        const saved=await stripe.customers.retrieve(previous.payment.customer);
        if(!saved.deleted&&saved.livemode===live&&saved.email?.toLowerCase()===r.email)customer=saved.id;
      }
      const data={
        ...(r.credit?{discounts:[{coupon:'gv5mK097'}]}:{}),
        mode:mode(p),payment_method_types:['card'],line_items:[{price:p.price,quantity:1}],
        client_reference_id:id,...(customer?{customer}:{customer_email:r.email,...(p.interval==='once'?{customer_creation:'always'}:{})}),
        success_url:url.href,cancel_url:url.origin+'/workspace?tab=billing',metadata,
        ...(p.interval==='month'?{subscription_data:{metadata}}:{payment_intent_data:{metadata}})
      };
      const s=await stripe.checkout.sessions.create(data,idKey(id,attempt,'checkout'));
      requireThat(s.status==='open'&&s.livemode===live&&s.url&&s.client_reference_id===id&&s.amount_total===due&&s.currency==='usd'&&s.mode===mode(p),'Unexpected Checkout response');
      await save({...r,session:{id:s.id,attempt,price:p.price,expires:s.expires_at}});
      return s.url;
    });
  }
  async function receive(raw,signature){
    requireThat(Buffer.isBuffer(raw)&&webhookSecret&&signature,'Raw signed webhook required');
    const event=stripe.webhooks.constructEvent(raw,signature,webhookSecret);
    requireThat(event.livemode===live&&(!event.account||event.account===account),'Wrong Stripe environment');
    if(event.type!=='checkout.session.completed')return {ignored:true};
    const incoming=event.data.object,id=incoming.metadata?.bfd_request;
    if(!id)return {ignored:true};
    requireThat(textId(id),'Invalid booking identifier');
    return store.lockRequest(id,async(r,save)=>{
      requireThat(r&&r.id===id&&r.session?.id===incoming.id,'Unrecognized session');
      if(r.payment?.sessionId===incoming.id)return {duplicate:true};
      approved(r);
      const p=r.product,due=total(store.db,r);
      const s=await stripe.checkout.sessions.retrieve(incoming.id,{expand:['line_items']});
      const list=s.line_items,line=list?.data?.[0];
      requireThat(s.id===incoming.id&&s.livemode===live&&s.status==='complete'&&s.payment_status==='paid'&&s.client_reference_id===id&&
        s.metadata?.bfd_request===r.id&&s.metadata?.bfd_price===p.price&&r.session.price===p.price&&s.metadata.bfd_service===p.flow&&
        (s.customer_email||s.customer_details?.email)?.toLowerCase()===r.email.toLowerCase()&&
        (!s.customer_details?.email||s.customer_details.email.toLowerCase()===r.email.toLowerCase())&&s.mode===mode(p)&&s.amount_total===due&&s.currency==='usd'&&
        list.data.length===1&&!list.has_more&&line.quantity===1&&line.amount_total===due&&
        (p.interval==='month'?asId(s.subscription):asId(s.payment_intent)),'Unverified payment');
      verifyPrice(line.price,p,live,false);
      const payment={status:'paid',currency:'usd',amount:due,reservationId:id,sessionId:s.id,eventId:event.id,
        customer:asId(s.customer)||null,subscription:asId(s.subscription)||null,paymentIntent:asId(s.payment_intent)||null,at:Date.now()};
      await save({...r,payment,delivery:"sent",...(r.type==='advisory'?{phase:'paid'}:{})});
      return {paid:true,id};
    });
  }
  async function validateCatalog(products){
    for(const p of products.filter(x=>x.active)){
      validate(p);
      verifyPrice(await stripe.prices.retrieve(p.price),p,live);
    }
    return true;
  }
  return {productChange,checkout,memberCheckout,receive,validateCatalog};
}
function production(options,env=process.env){
  requireThat(env.VERCEL_ENV==='production'&&
    /^rk_live_/.test(env.BFD_STRIPE_SECRET_KEY||'')&&/^whsec_/.test(env.BFD_STRIPE_WEBHOOK_SECRET||''),'Stripe writes disabled or not configured');
  const Stripe=require('stripe');
  return integration({...options,live:true,stripe:new Stripe(env.BFD_STRIPE_SECRET_KEY,{maxNetworkRetries:2}),
    webhookSecret:env.BFD_STRIPE_WEBHOOK_SECRET,returnUrl:'https://app.neilcreative.com/workspace?return=checkout'});
}
module.exports={activeAccess,eligibleAudit,completed,account,owner,catalog,production,integration,newId:()=>randomBytes(16).toString('hex')};

