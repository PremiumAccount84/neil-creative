'use strict'
const crypto=require('node:crypto')
const core=require('./core.cjs')
const viewer=require('./viewer.cjs')
const members=require('./members.cjs')
const schema=require('../../brand-for-demand/onboarding/questions.js')
const {guard}=core

// Only the authenticated applicant can change their personal contact information.
// Never merge accounts. Keep Stripe's original billing address and submitted answers.
async function available(db,p,email,orderStore){
 const involved=new Set([p.email,email])
 const occupied=db.people.some(other=>other!==p&&involved.has(other.email))||
  core.items(db).some(r=>r.email===email)||
  db.officeContacts?.some(row=>row.ref===email)||
  [...involved].some(a=>a===core.owner||viewer.thumbprintEmails().has(a))||
  core.sessionAccess(db,email)||db.clientMeetings?.some(row=>row.email===email)||
  p.items.some(r=>r.email&&r.email!==p.email||r.session&&!r.payment||r.payment&&!r.applicationId||r.inquiry)
 const message='This email change needs assistance. Contact Neil Creative to keep your account connected.'
 guard(!occupied,message,409)
 const guide=await viewer.guideRecord()
 guard(!involved.has(guide?.email?.trim().toLowerCase()),message,409)
 const orders=await orderStore()
 guard(!orders.rows.some(r=>involved.has(r.consent?.billing?.trim().toLowerCase())),message,409)
}

async function update(store,p,details){
 const old=p.email
 Object.assign(p,details)
 for(const row of p.items){
  if(row.email!==old||!(row.application||row.applicationId||row.signup))continue
  if(row.payment&&old!==p.email)row.billingEmail??=old
  Object.assign(row,details)
  if(row.mobile)row.mobile=p.phone
  const a=row.application
  if(a?.state==='draft'){
   Object.assign(a.draft,{firstName:p.firstName,lastName:p.lastName,email:p.email,mobile:p.phone})
   a.revision++
  }
  // Leave a.data and company onboarding snapshots as originally submitted.
 }
 for(const record of [...(store.db.sessionAccess||[]),...(store.db.clientMeetings||[])]){
  if(record.email===old)Object.assign(record,{email:p.email,name:p.name})
 }
 for(const contact of store.db.officeContacts||[])if(contact.ref===old)Object.assign(contact,{ref:p.email,phone:p.phone,at:Date.now()})
 p.profileVersion=core.newId()
 if(old!==p.email)p.emailChangedAt=Date.now()
 await store.commit()
}

// Use a separate, session-bound challenge. A login code cannot confirm a profile change.
async function change({store,p,session,body,secret,orderStore,lock,res}){
 const mac=value=>crypto.createHmac('sha256',secret).update('profile:'+value).digest('hex')
 const key='neil-private/profile-auth/'+mac(p.id)+'.json'
 const now=Date.now(),old=await members.read(key),pending=old?.data
 const binding=mac(JSON.stringify([p.id,p.email,p.profileVersion,session.token]))
 const save=async value=>guard(await members.save(key,value,old),'This request has changed. Please try again.',409)
 const recent=(pending?.recent||[]).filter(t=>t>now-3600000)
 const expire='This request expired. Edit your profile to start again.'
 const active=pending?.binding===binding&&pending.until>now&&pending.attempts<5
 if(body.action==='cancelProfile'){
  if(active)await save({recent})
  return 'cancelled'
 }
 if(body.action==='verifyProfile'){
  guard(active,expire,409)
  const code=typeof body.code==='string'?body.code.trim():''
  const expected=mac(binding+pending.nonce+code)
  const valid=/^\d{6}$/.test(code)&&crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(pending.digest))
  if(!valid){
   pending.attempts++
   await save(pending.attempts>=5?{recent}:pending)
   guard(pending.attempts<5,expire,409)
   return {email:pending.details.email,error:'That code didn’t match. Try the latest code.'}
  }
  await available(store.db,p,pending.details.email,orderStore)
  await save({recent})
  await update(store,p,pending.details)
  members.switchAccount(res,lock,secret,p.email)
  return 'verified'
 }
 const resend=body.action==='resendProfile'
 if(resend)guard(active,expire,409)
 const details=resend?pending.details:{...core.contact(body),phone:String(body.mobile||'').trim()}
 guard(schema.validMobile(details.phone),'Enter a valid mobile number.')
 if(details.email===p.email){
  await update(store,p,details)
  return 'saved'
 }
 await available(store.db,p,details.email,orderStore)
 if(recent.length>=5||recent.at(-1)>now-60000){
  const error=recent.length>=5?'Too many requests. Try again in an hour.':'Wait a minute before requesting another code.'
  if(active&&pending.details.email===details.email)return {email:pending.details.email,error}
  guard(false,error,429)
 }
 const code=String(crypto.randomInt(100000,1000000)),nonce=core.newId()
 await save({recent:[...recent,now],binding,details,nonce,digest:mac(binding+nonce+code),until:now+600000,attempts:0})
 try{
  await members.mail(details.email,'Verify your Neil Creative email change',
   'Your code to change your Brand for Demand sign-in email is '+code+'.\n\nIt expires in 10 minutes. Only enter this code on app.neilcreative.com. If you didn’t request this change, ignore this message.')
 }catch{guard(false,'Unable to send a code. Your email is unchanged. Please try again shortly.',503)}
 return {email:details.email}
}
module.exports={change}
