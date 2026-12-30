'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const core=require('../api/_bfd/core.cjs')
const viewer=require('../api/_bfd/viewer.cjs')
const row={name:'Sample Reader',email:'reader@example.test'}
let db,session
const fakeStore={get db(){return db},commit:async()=>{}}
viewer.guideRecord=async()=>row
core.storage=async()=>fakeStore
const coaching=require('../api/_bfd/coaching.cjs')
const tabs=require('../api/_bfd/guide-tabs.cjs')
const guide=require('../api/allison.js')
const tpr=require('../api/_bfd/tpr.cjs')
const theme=/href="\/office\/guide\.css"/
const bill=/coach=enroll|coach=manage|tab=zelle/
test.beforeEach(()=>{
 db={}
 session=undefined
 coaching.stripe=()=>({checkout:{sessions:{retrieve:async()=>session}}})
 coaching.amount=async()=>123400
})
function record(data){
 db.coaching={email:row.email,payments:[],amount:123400,...data}
}
async function request(extra={}){
 const req={method:'GET',url:'/allison',query:{},headers:{host:'neilcreative.com',origin:'https://neilcreative.com'},...extra}
 const res={headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},send(html){this.html=html},end(){}}
 await guide(req,res)
 return res
}
test('guide sign-in, shell and account surfaces are scoped to the book',async()=>{
 const gate=await request()
 assert.equal(gate.code,200)
 for(const page of [gate.html,tabs.shell('admin'),tabs.shell('owner'),tabs.shell('reader'),await tabs.account('profile','reader'),await tabs.account('history','reader'),await tabs.billing('reader')]){
  assert.match(page,theme)
  assert.doesNotMatch(page,/office\/theme\.css/)
 }
 assert.doesNotMatch(require('../api/_bfd/portal.cjs').screen('email'),theme)
 assert.match(tabs.shell('owner'),/sandbox="allow-scripts allow-same-origin"/)
 assert.match(tabs.shell('reader','billing'),/data-tab="billing"[^>]+aria-current="page"/)
 assert.match(tabs.shell('reader'),/logout=1/)
})
test('preview is read-only and access codes do not expose private details',async()=>{
 for(const role of ['admin','owner','code']){
  const page=await tabs.billing(role)
  assert.doesNotMatch(page,/coach=enroll|coach=manage/)
  assert.match(page,role==='code'?/Verify your email/:/disabled>Checkout disabled/)
 }
 for(const tab of ['profile','history']){
  const page=await tabs.account(tab,'code')
  assert.match(page,/Verify your email/)
  assert.doesNotMatch(page,/Sample Reader|reader@example/)
 }
})
test('preview cannot submit a payment even with a valid-looking form',async t=>{
 t.mock.method(tpr,'guideViewer',async()=>'admin')
 const res=await request({method:'POST',query:{coach:'enroll'},body:{accept:'monthly-v1'}})
 assert.equal(res.code,403)
})
test('verified checkout requires consent and shows the live price for both methods',async()=>{
 const page=await tabs.billing('reader')
 assert.match(page,/\$1,234/)
 assert.match(page,/coach=enroll[^>]+target="_top"/)
 assert.match(page,/name="accept" value="monthly-v1" required/)
 assert.match(page,/tab=zelle#phase-3/)
 const invoice=await tabs.decorate('<head></head><body>Test</body>','reader','zelle')
 assert.match(invoice,/#pricing/)
 assert.doesNotMatch(invoice,/office\/theme.css/)
})
test('interrupted and open checkouts do not offer a second method',async()=>{
 record({attempt:'pending'})
 assert.doesNotMatch(await tabs.billing('reader'),/tab=zelle/)
 db.coaching.session='sample'
 session={status:'open'}
 const page=await tabs.billing('reader')
 assert.match(page,/Resume Stripe checkout/)
 assert.doesNotMatch(page,/tab=zelle/)
})
test('processing or unverified payments never prompt another charge',async()=>{
 record({attempt:'attempt',session:'sample'})
 session={status:'complete',payment_status:'unpaid',id:'sample',livemode:true,mode:'subscription',client_reference_id:'attempt',metadata:{nc_coaching:'attempt'},customer_email:row.email,currency:'usd',amount_total:123400}
 const page=await tabs.billing('reader')
 assert.match(page,/checking your payment/)
 assert.doesNotMatch(page,bill)
 session=undefined
 assert.doesNotMatch(await tabs.billing('reader'),bill)
})
test('paid Stripe and Zelle accounts show status and history without a new enrollment',async()=>{
 for(const paid of ['Stripe','Zelle']){
  record({paid,payments:[{channel:paid,label:'Session',amount:123400,at:Date.now()}]})
  const page=await tabs.billing('reader')
  assert.doesNotMatch(page,/coach=enroll|tab=zelle/)
  assert.equal(page.includes('coach=manage'),paid==='Stripe')
  assert.doesNotMatch(await tabs.billing('admin'),bill)
  assert.match(await tabs.account('history','reader'),/\$1,234\.00/)
 }
})
test('failure to verify pricing blocks payment and provides a support link',async()=>{
 coaching.amount=async()=>{throw Error('unavailable')}
 const page=await tabs.billing('reader')
 assert.doesNotMatch(page,bill)
 assert.match(page,/mailto:/)
})
