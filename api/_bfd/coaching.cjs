'use strict'
const core=require('./core.cjs')
const {guideRecord}=require('./viewer.cjs')
const {guard}=core
const priceId='price_1UsA8wEaQg9tvSSUH1u0wb51',product='prod_Vty55A28r5vzMd'
const portal='bpc_1UsA9REaQg9tvSSU0wzArYcB'
const id=x=>typeof x==='string'?x:x?.id
const addr=v=>String(v||'').toLowerCase().trim()
const money=n=>(n/100).toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0})
const day=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(t)
const date=t=>new Date(t).toLocaleDateString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric'})
function stripe(){
 guard(process.env.VERCEL_ENV==='production'&&/^rk_live_/.test(process.env.BFD_STRIPE_SECRET_KEY||''),'Payments unavailable.',503)
 return new (require('stripe'))(process.env.BFD_STRIPE_SECRET_KEY,{maxNetworkRetries:1,timeout:7500})
}
async function amount(api){
 const p=await api.prices.retrieve(priceId)
 guard(p.id===priceId&&p.active&&p.livemode&&p.currency==='usd'&&id(p.product)===product&&p.recurring?.interval==='month'&&p.recurring.interval_count===1&&p.unit_amount>0,'Please contact Neil Creative to confirm the current price.',503)
 return p.unit_amount
}
function current(db,email){
 const r=db.coaching
 if(!r)return {payments:[]}
 guard(r.email===addr(email),'Check the billing contact.',409)
 return r
}
async function settle(store,s){
 const r=store.db.coaching
 guard(r&&s.id&&s.livemode&&s.mode==='subscription'&&s.client_reference_id===r.attempt&&s.metadata?.nc_coaching===r.attempt&&(!r.session||s.id===r.session)&&
  s.currency==='usd'&&s.amount_total===r.amount&&addr(s.customer_details?.email||s.customer_email)===r.email,'Unable to confirm checkout.',409)
 if(r.paid)return
 if(s.status==='expired'){delete store.db.coaching;await store.commit();return}
 if(s.status!=='complete'||s.payment_status!=='paid')return
 guard(id(s.customer)&&id(s.subscription)&&id(s.invoice),'Payment confirmation pending.',409)
 Object.assign(r,{paid:'Stripe',session:s.id,customer:id(s.customer),sub:id(s.subscription),first:id(s.invoice)})
 r.payments.unshift({id:r.first,at:Date.now(),amount:r.amount,channel:'Stripe',label:'Phase III · First month'})
 await store.commit()
}
async function begin(store,email,api,back){
 const now=Date.now()
 let r=current(store.db,email)
 guard(!r.paid,'Phase III has already been paid.',409)
 if(r.session){
  const s=await api.checkout.sessions.retrieve(r.session)
  if(s.status==='open'&&s.client_reference_id===r.attempt&&s.metadata?.nc_coaching===r.attempt)return s.url
  await settle(store,s)
  return back
 }
 const fresh=!r.attempt
 if(fresh){
  const cents=await amount(api)
  r={email:addr(email),amount:cents,attempt:core.newId(),accepted:now,expires:Math.floor(now/1000)+3600,terms:'Monthly renewal · phase III v1',payments:[]}
  store.db.coaching=r
  await store.commit()
 }
 const metadata={nc_coaching:r.attempt,terms_version:'monthly-v1',accepted_at:new Date(r.accepted).toISOString()}
 const data={mode:'subscription',customer_email:r.email,payment_method_types:['card'],automatic_tax:{enabled:false},line_items:[{price:priceId,quantity:1}],
  metadata,subscription_data:{metadata},client_reference_id:r.attempt,expires_at:r.expires,
  success_url:back+'&result=success',cancel_url:back+'&result=cancel',
  custom_text:{submit:{message:'Your first payment covers Phase III. You authorize '+money(r.amount)+' today and automatically each month until canceled. Cancel before the next renewal in Billing. No minimum commitment.'}}}
 let s
 try{
  s=await api.checkout.sessions.create(data,{idempotencyKey:'guide-monthly-'+r.attempt})
 }catch(err){
  // Release only after a definitive rejection on a fresh attempt.
  // Ambiguous responses must reuse the original Stripe idempotency key.
  if(fresh&&[400,401,403,404].includes(err.statusCode)){
   delete store.db.coaching
   await store.commit()
  }
  throw err
 }
 guard(s.livemode&&s.client_reference_id===r.attempt&&s.amount_total===r.amount&&s.mode==='subscription'&&s.currency==='usd'&&s.status==='open'&&s.url,'Unable to start checkout.',503)
 r.session=s.id;await store.commit()
 return s.url
}
async function pay(action,body,origin=core.site){
 const back=origin+'/allison?tab=billing'
 const row=await guideRecord()
 guard(row?.email,'Sign in again.',403)
 const store=await core.storage(),r=current(store.db,row.email),api=stripe()
 if(action==='manage'){
  guard(r.paid==='Stripe'&&r.customer&&r.sub,'Subscription not available.')
  const p=await api.billingPortal.sessions.create({customer:r.customer,configuration:portal,return_url:back})
  guard(new URL(p.url).origin==='https://billing.stripe.com','Unable to open billing.')
  return p.url
 }
 guard(action==='enroll'&&body.accept==='monthly-v1','Confirm your monthly payment authorization.')
 const url=await begin(store,row.email,api,back)
 guard(url===back||new URL(url).origin==='https://checkout.stripe.com','Unable to start checkout.',503)
 return url
}
async function zelle(store,row,b,actor){
 const {db}=store,r=current(db,row.email)
 guard(!r.paid&&b.confirm==='yes'&&addr(row.email)===b.ref,'Check the payment status and client before recording payment.',409)
 const at=Date.parse(b.date+'T17:00:00Z')
 guard(/^\d{4}-\d{2}-\d{2}$/.test(b.date)&&Number.isFinite(at)&&day(at)===b.date&&b.date<=day(Date.now()),'Enter the date payment was received.')
 const api=stripe(),cents=await amount(api)
 guard(cents===b.amount,'Confirm the invoice amount again.',409)
 if(r.attempt){
  guard(r.session,'Checkout is starting. Refresh before recording payment.',409)
  const s=await api.checkout.sessions.retrieve(r.session)
  guard(s.id===r.session&&s.status==='expired'&&s.payment_status!=='paid','A Stripe checkout is open or complete. Wait for it to expire or confirm the Stripe payment first.',409)
 }
 db.coaching={email:b.ref,amount:cents,paid:'Zelle',recordedBy:actor.email,recordedAt:Date.now(),payments:[{id:'zelle_'+core.newId(),at,amount:cents,channel:'Zelle',label:'Phase III · One-time payment'}]}
 await store.commit()
}
async function event(e){
 if(!e.livemode)return
 const o=e.data.object,subEvent=e.type.startsWith('customer.subscription.')
 const meta=o.metadata?.nc_coaching||o.parent?.subscription_details?.metadata?.nc_coaching||o.subscription_details?.metadata?.nc_coaching
 if(e.type==='checkout.session.completed'&&!meta)return
 if(!meta&&!e.type.startsWith('invoice.'))return
 const store=await core.storage(),r=store.db.coaching
 if(!r?.attempt||meta&&meta!==r.attempt)return
 if(e.type==='checkout.session.completed')return settle(store,o)
 const sub=subEvent?o.id:id(o.parent?.subscription_details?.subscription||o.subscription)
 if(!r.sub&&meta===r.attempt&&r.session)await settle(store,await stripe().checkout.sessions.retrieve(r.session))
 if(!sub||sub!==r.sub||id(o.customer)!==r.customer)return
 const at=e.created*1000
 if(subEvent){
  if((r.statusAt||0)>at||r.ended)return
  r.statusAt=at;r.status=o.status;r.ended=e.type==='customer.subscription.deleted'||o.status==='canceled'
  r.ending=!!o.cancel_at_period_end||!!o.cancel_at
  r.until=(o.cancel_at||o.items?.data?.[0]?.current_period_end||o.current_period_end||0)*1000
 }else if(e.type==='invoice.paid'&&o.id&&o.status==='paid'&&o.currency==='usd'&&o.amount_paid>0){
  if(o.id!==r.first&&o.billing_reason==='subscription_create')return
  const old=r.payments.find(p=>p.id===o.id)
  const p=old||{id:o.id,label:'Coaching membership · Renewal',channel:'Stripe'}
  p.at=(o.status_transitions?.paid_at||e.created)*1000;p.amount=o.amount_paid
  if(!old)r.payments.unshift(p)
  if((r.failedAt||0)<=at)r.failedAt=0
 }else if(e.type==='invoice.payment_failed'&&!r.payments.some(p=>p.id===o.id)&&(r.failedAt||0)<at)r.failedAt=at
 else return
 await store.commit()
}
module.exports={stripe,amount,current,settle,pay,zelle,event,day,date,money}
