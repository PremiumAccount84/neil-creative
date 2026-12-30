'use strict'
const core=require('./core.cjs')
const {guard,S}=core
const portal=require('./portal.cjs')
const viewer=require('./viewer.cjs')
const stripeOps=require('./stripe.cjs')
const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:n%100?2:0}).format(n/100)
const date=(ms,time=false)=>new Date(ms).toLocaleString('en-US',{timeZone:S.zone,month:'short',day:'numeric',year:'numeric',...(time?{hour:'numeric',minute:'2-digit',timeZoneName:'short'}:{})})
const id=o=>typeof o==='string'?o:o?.id
const tabs={home:'Home',services:'Services',billing:'Billing',profile:'Profile'}
const icons={home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',services:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',billing:'M2 5h20v14H2zM2 10h20M6 15h4',profile:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2'}
const href=(url,title,cls='btn')=>'<a class="'+esc(cls)+'" href="'+esc(url)+'">'+esc(title)+'</a>'
const help=href('mailto:'+core.owner,'Contact Neil Creative','text')
const safe=(url,host)=>{try{return new URL(url).origin==='https://'+host?url:null}catch{return null}}
const line=(text,value)=>'<div class="line"><span>'+esc(text)+'</span><b>'+esc(value)+'</b></div>'
const hidden=(name,value)=>'<input type="hidden" name="'+name+'" value="'+esc(value)+'">'
const post=(action,r,contents)=>'<form method="post" action="/workspace">'+hidden('action',action)+hidden('request',r.id)+contents+'</form>'
const sheet='https://neilcreative.com/brand-for-demand#services'
const css=`
*{box-sizing:border-box}body{margin:0;background:#f5f6f3;color:#151812;font:16px/1.46 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:-.016em}
main{max-width:680px;margin:auto;padding:calc(16px + env(safe-area-inset-top)) 20px calc(118px + env(safe-area-inset-bottom))}
header,.line,nav,.top{display:flex;align-items:center;justify-content:space-between;gap:12px}header{padding:0 0 14px;border-bottom:1px solid #dce0d8;margin-bottom:30px}
header strong{font-size:21px;letter-spacing:-.065em}header strong:after{content:'';display:inline-block;background:#b9ef54;width:9px;height:9px;margin-left:4px}
h1,h2,h3,p{margin:0;overflow-wrap:anywhere}h1{font-size:clamp(32px,6vw,45px);line-height:1.02;letter-spacing:-.06em;margin-bottom:22px}
h2{font-size:23px;letter-spacing:-.045em;line-height:1.18}h3{letter-spacing:-.035em;margin:24px 0 10px}
small{display:block;text-transform:uppercase;letter-spacing:.12em;font-weight:700;color:#56604d;font-size:11px;margin-bottom:9px}
section{background:white;border:1px solid #e6eae2;border-radius:24px;margin:13px 0;padding:21px;overflow-wrap:anywhere}
p{color:#51584c;margin-top:9px}.hero{background:#c0fa5d;border:none;padding:25px}.hero p,.hero small{color:#344523}.hero h2{font-size:clamp(27px,6vw,37px);letter-spacing:-.055em}
.line{padding-top:12px;margin-top:12px;border-top:1px solid #161e111a;font-size:15px;align-items:baseline}.line b{text-align:right}.line span{color:#4b5347}
.top{align-items:flex-start;flex-wrap:wrap}.pill{border-radius:20px;font-size:12px;background:#eff4ea;padding:6px 11px;font-weight:650}
a,button,select{color:inherit;font:inherit;letter-spacing:inherit}a,button{font-weight:650;border:0;text-decoration:none;cursor:pointer;min-height:44px;background:none;padding:0}
.btn,button:not(.text){display:flex;align-items:center;justify-content:center;background:#161a14;color:white;width:100%;border-radius:16px;padding:15px;margin-top:17px}
.soft{background:#e9ede5;color:#171b14}.text{display:inline-flex;align-items:center;font-size:14px;text-decoration:underline;text-underline-offset:4px}
select{display:block;width:100%;max-width:100%;background:white;border:1px solid #bbb;border-radius:14px;padding:13px;margin-top:8px}
label{display:flex;align-items:center;gap:14px;margin-top:18px;font-weight:600}input[type=checkbox]{appearance:none;flex:none;width:51px;height:31px;margin:0;padding:3px;border-radius:20px;background:#b9bfb5;cursor:pointer}input[type=checkbox]:before{content:"";display:block;width:25px;height:25px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0002}input:checked[type=checkbox]{background:#45830e}input:checked[type=checkbox]:before{transform:translateX(20px)}
nav{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom));width:min(94%,470px);left:50%;transform:translateX(-50%);background:#161a14;color:white;box-shadow:0 10px 28px #20271520;border-radius:24px;gap:3px;padding:7px}
nav a{display:grid;flex:1;justify-items:center;align-content:center;gap:3px;font-size:12px;border-radius:17px;padding:8px 0}
nav a[aria-current]{background:#c0fa5d;color:#161a14}svg{width:21px;height:21px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
:focus-visible{outline:3px solid #699931;outline-offset:3px}@media(max-width:380px){main{padding-inline:14px}section,.hero{padding:17px}}
`
const applicantCSS=`
:root{color-scheme:dark;--lime:#e4fc55}
body{background:#090a09;color:#fafaf7;-webkit-font-smoothing:antialiased}
main{max-width:624px;padding-inline:clamp(18px,5.4vw,28px)}
header{border-color:#282a27;margin-bottom:clamp(32px,7vh,64px)}
header strong{font-size:17px;letter-spacing:-.04em}
header strong:after{display:none}
header .text{text-decoration:none;font-weight:550}
h1{font-size:clamp(32px,8.7vw,50px);font-weight:650;line-height:1.075;letter-spacing:-.05em;text-wrap:balance}
section,.hero{border:1px solid #323431;background:#161715;padding:clamp(19px,5.5vw,30px)}
small,.hero small,p,.hero p,.line span{color:#b4b6b0}
.line{border-color:#323431;font-size:14px}
.line b{font-weight:500}
.hero h2{font-size:clamp(25px,5vw,32px);letter-spacing:-.04em}
.hero .top{align-items:center;margin-bottom:18px}
.top small{margin:0}
.pill{color:var(--lime);background:#282d1b;padding:6px 11px}
.btn{background:var(--lime);color:#090a09;border-radius:60px;font-weight:650;margin-top:22px}
nav{background:#1d1e1c;border:1px solid #323431;width:min(78%,320px);border-radius:32px;padding:5px;box-shadow:0 6px 28px #0005}
nav a{display:flex;gap:8px;align-items:center;justify-content:center;border-radius:30px;font-size:14px}
nav a[aria-current]{color:#fafaf7;background:#363833}
nav a[aria-current] svg{stroke:var(--lime)}
svg{width:19px;height:19px}
progress{display:block;appearance:none;width:100%;height:5px;margin:10px 0 22px;border:0;border-radius:10px;overflow:hidden;background:#3c3e39;accent-color:var(--lime)}
progress::-webkit-progress-bar{background:#3c3e39}
progress::-webkit-progress-value{background:var(--lime);border-radius:10px}
progress::-moz-progress-bar{background:var(--lime)}
:focus-visible{outline:2px solid var(--lime)}
`
function page(tab,body,preview='',heading=tabs[tab],applicant=false,demo=''){
 const navQuery=demo?'&amp;review=application&amp;service='+demo:preview?'&amp;preview='+esc(preview):''
 const nav=Object.entries(applicant?{home:'Home',profile:'Profile'}:tabs).map(([key,name])=>'<a href="/workspace?tab='+key+navQuery+'" '+(key===tab?'aria-current="page"':'')+'><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>'+name+'</a>').join('')
 const exit=demo||preview?href(demo||applicant?'/admin/pipeline':'/admin#clients','Exit preview','text'):'<form action="/login" method="post">'+hidden('action','logout')+'<button class="text">Sign out</button></form>'
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="'+(applicant?'#090a09':'#f5f6f3')+'"><title>'+esc(heading)+' · Neil Creative</title><style>'+css+(applicant?applicantCSS:'')+'</style></head><body><main><header><strong>'+(applicant?'Brand for Demand':'Neil Creative')+'</strong>'+exit+'</header><small>'+(demo?'Dashboard preview · Sample data':preview?'Read-only preview':applicant?'Applicant portal':'Client portal')+'</small><h1>'+esc(heading)+'</h1>'+body+'</main><nav aria-label="Client">'+nav+'</nav></body></html>'
}
const failure=message=>page('home','<section><p>'+esc(message)+'</p>'+href('/workspace','Return to home')+help+'</section>','','Please review')
// Contact edits must never transfer access to a different email.
function records(db,email){
 if(!email||email===core.owner)return []
 return (db.people||[]).flatMap(p=>p.email===email?p.items.filter(r=>r.email===email&&r.id&&!r.sample&&(r.application||r.inquiry||['audit','advisory'].includes(r.type))):[]).sort((a,b)=>b.created-a.created)
}
function due(r){
 return !r.payment&&!r.cancelled&&!r.deniedAt&&r.approvedBy===core.owner&&(r.type==='audit'?r.status==='authorized'&&!!r.applicationId||r.status==='approved'&&r.start>Date.now():r.type==='advisory'&&r.phase==='payment')
}
const paidAudit=r=>r?.type==='audit'&&r.applicationId&&r.approvedBy===core.owner&&r.status==='authorized'&&r.payment?.status==='paid'&&r.payment.amount===50000&&!r.cancelled&&!r.deniedAt
function state(r){
 if(r.application)return ({draft:r.application.revision?'In progress':'Not started',pending:'Under review',held:'On the waitlist',declined:'Not accepted',audit:'Audit approved',advisory:'Interview invited',recommendAudit:'Brand Audit recommended',recommendAdvisory:'Executive Advisory recommended'})[r.application.state]
 if(paidAudit(r))return 'Choose a time'
 if(r.applicationId&&r.deniedAt)return 'Not accepted'
 if(r.cancelled||r.deniedAt||['screenedOut','declined'].includes(r.phase)||r.status==='declined')return 'Closed'
 if(r.payment){
  if(r.payment.subscription)return ({active:'Active',trialing:'Trial',past_due:'Payment due',canceled:'Ended',unpaid:'Payment due',paused:'Paused'})[r.plan?.status]||'Check billing'
  return r.auditCompletedAt?'Completed':r.end&&r.end<Date.now()?'Awaiting completion':'Paid'
 }
 if(due(r))return 'Ready to pay'
 if(r.phase==='invited')return 'Choose a time'
 if(r.phase==='scheduled')return r.interview.end>Date.now()?'Interview scheduled':'Awaiting review'
 if(r.type==='audit'&&r.requestedStart<=Date.now())return 'New time needed'
 return r.inquiry?'Inquiry received':'In review'
}
async function hydrate(r,stripe){
 if(!r.payment?.subscription)return
 const sub=r.payment.subscription
 try{
  const plan=await stripe.subscriptions.retrieve(sub)
  if(plan.id!==sub||!plan.livemode||plan.metadata?.bfd_request!==r.id||id(plan.items?.data?.[0]?.price)!==r.product.price||r.payment.customer&&id(plan.customer)!==r.payment.customer)return
  r.plan=plan
  let after
  r.invoices=[]
  do{
   const list=await stripe.invoices.list({subscription:sub,limit:100,...(after?{starting_after:after}:{})})
   r.invoices.push(...list.data.filter(x=>x.livemode&&x.status!=='draft'&&x.currency==='usd'&&id(x.customer)===id(plan.customer)&&id(x.parent?.subscription_details?.subscription||x.subscription)===sub))
   after=list.has_more?list.data.at(-1)?.id:null
  }while(after&&r.invoices.length<1000)
  if(after)r.partial=true
 }catch{r.partial=true}
}
function profileCard(name,email,phone,demo=false){
 return '<section><h2>'+esc(name)+'</h2><p>'+esc(email)+'</p>'+(phone?line('Mobile',phone):'')+
  (demo?'<p>This sample profile is read-only. Nothing was saved or sent.</p>':'<p>Use this address to sign in. Contact us to update your details or request help.</p>'+help)+'</section>'
}
// The public walkthrough only uses a service choice and synthetic account details.
function dashboardDemo(q){
 const services=['audit','advisory','unsure']
 const service=services.includes(q.service)?q.service:'audit'
 const preference=require('../../brand-for-demand/onboarding/questions.js').choices[services.indexOf(service)]
 const tab=q.tab==='profile'?'profile':'home'
 const application={state:'pending',at:Math.floor(Date.now()/3600000)*3600000,preference}
 const body=tab==='profile'?profileCard('Jordan Lee','jordan@example.com','(617) 555-0142',true):applicationCard({application},true,tab)
 return page(tab,body,'',tab==='profile'?tabs.profile:'Welcome, Jordan',true,service)
}
function applicationCard(r,preview,tab){
 const a=r.application,draft=a.state==='draft'
 const note=({draft:'Your answers save automatically. Return anytime with the same email.',pending:'We’ll email you when there’s a decision.',held:'We’ll contact you when a spot opens.',declined:'Thank you for applying. We’re unable to move forward at this time.',recommendAudit:'We recommend the $500 Brand Audit. Contact us to discuss the next step.',recommendAdvisory:'We recommend Executive Advisory. Contact us to discuss the next step.'})[a.state]
 const action=draft&&!preview?href('/brand-for-demand/onboarding?draft='+r.id,a.revision?'Continue application':'Start application'):a.state.startsWith('recommend')?help:''
 let meter=''
 if(draft){
  const questions=require('../../brand-for-demand/onboarding/questions.js').fields(a.draft).filter(q=>!['support','name','mobile','email'].includes(q.key))
  const step=questions.findIndex(q=>q.key===(a.step==='customers'?'volume':a.step))
  const review=a.step==='review'||a.editing||a.advisoryEdit
  const current=review?questions.length:Math.max(0,step)
  meter='<p>'+(review?'Review your answers':'Question '+(current+1)+' of '+questions.length)+'</p><progress aria-label="Application progress" max="'+questions.length+'" value="'+current+'"></progress>'
 }
 const service=a.preference.split(' · ')[0]
 return '<section class="'+(tab==='home'?'hero':'')+'"><div class="top"><small>Application status</small><span class="pill">'+esc(state(r))+'</span></div><h2>'+esc(service==='I’m not sure yet'?'Brand for Demand':service)+'</h2>'+meter+'<p>'+esc(note)+'</p>'+line(draft?'Last saved':'Submitted',date(a.at,true))+action+'</section>'
}
function card(r,preview,tab){
 if(r.application)return applicationCard(r,preview,tab)
 const title=esc(r.product.name),status=state(r),monthly=r.product.interval==='month'
 const price=r.inquiry?'Custom scope':money(r.product.amount)+(monthly?' / month':' one time')
 let html='<div class="top"><h2>'+title+'</h2><span class="pill">'+status+'</span></div><p>'+price+'</p>'
 if(r.credit)html+='<p><b>$500 Brand Audit credit · $2,000 for the first month, then $2,500 monthly.</b></p>'
 if(r.status==='authorized')html+='<p>Audit approved. '+(r.payment?'Your payment is confirmed. Choose your audit time.':'After payment, choose an available audit time here.')+'</p>'
 if(r.auditCompletedAt&&!preview&&r.offerUpgrade)html+='<p>Interested in Executive Advisory? Your completed audit qualifies for a $500 credit toward your first month, subject to approval.</p>'+help
 const meeting=r.interview||r,at=meeting.start||r.requestedStart
 if(status==='Not accepted')html+='<p>Thank you for applying. We’re unable to move forward at this time.</p>'
 if(status!=='Closed'&&status!=='Not accepted'&&at)html+=line(r.interview?'Interview':r.status==='approved'?'Session':'Requested',date(at,true))
 if(r.phase==='interviewed')html+='<p>Interview complete. We’ll email you when there’s a final decision.</p>'
 else if(status==='In review')html+='<p>We’ll email you when your request has been reviewed.</p>'
 if(status==='Inquiry received')html+='<p>We’ll follow up to confirm scope and pricing.</p>'
 if(status==='New time needed')html+='<p>Contact us to arrange a new time.</p>'+help
 if(status==='Choose a time'&&!preview)html+=href('/workspace?interview='+r.id,paidAudit(r)?'Schedule my audit':'Schedule a free interview')
 if((r.payment||r.phase==='scheduled')&&status!=='Closed'&&meeting.end>Date.now()&&safe(r.meeting,'meet.google.com')&&!preview)html+=href(r.meeting,'Open Google Meet')
 if(due(r)&&!preview){
  if(tab!=='billing')html+=href('/workspace?tab=billing#r'+r.id,'Review and pay')
  else{
   const agreement=monthly?'I agree to the monthly price and automatic renewal each month until I cancel.':'I agree to the service and one-time price shown above.'
   html+='<p>'+(monthly?'Your first payment is due today. To stop renewal, contact Neil Creative before your next payment.':'Payment is due today for the approved session.')+'</p>'+help+
   post('pay',r,hidden('price',r.product.price)+hidden('total',r.product.amount-(r.credit||0))+'<label><input type="checkbox" name="agree" value="yes" role="switch" required>'+agreement+'</label><button>Continue to Stripe · '+money(r.product.amount-(r.credit||0))+'</button>')
  }
 }
 if(r.payment){
  const plan=r.plan,until=plan?.current_period_end||plan?.items?.data?.[0]?.current_period_end
  if(until&&['active','trialing'].includes(plan.status))html+=line(plan.cancel_at_period_end?'Ends':'Next billing date',date(until*1000))
  if(r.payment.subscription&&(!plan||r.partial))html+='<p>Some billing details are unavailable. Please check again later.</p>'
  if(tab==='billing'){
   if(!r.invoices?.some(i=>i.status==='paid'))html+=line('Paid · '+date(r.payment.at),money(r.payment.amount))
   for(const inv of r.invoices||[]){
    html+=line(date(inv.created*1000)+' · '+inv.status,money(inv.status==='paid'?inv.amount_paid:inv.amount_due))
    if(!preview&&safe(inv.hosted_invoice_url,'invoice.stripe.com'))html+=href(inv.hosted_invoice_url,'View invoice','text')
   }
   if(!preview&&plan&&r.payment.customer&&['active','past_due','trialing'].includes(plan.status))html+=post('card',r,'<button>Update payment method</button>')+href('mailto:'+core.owner+'?subject='+encodeURIComponent('Cancel '+r.product.name),'Request cancellation','text')
  }
 }
 if(tab==='services'&&r.payment&&(!monthly||status==='Active')&&/^https:\/\//.test(r.resource||'')&&!preview)html+=href(r.resource,'Open resources')
 return '<section id="r'+r.id+'">'+html+'</section>'
}
function sessionCard(row){
 const when=date(row.requestedStart,true)
 const status=row.status==='approved'?'Confirmed':'Pending approval'
 return '<section><small>Client session · '+status+'</small><h2>'+when+'</h2><p>'+row.length+' min · Google Meet</p>'+
    (row.status==='approved'&&safe(row.meeting,'meet.google.com')?href(row.meeting,'Open Google Meet'):'')+'</section>'
}
async function interview(store,r,body,send,go,access=null){
 const audit=paidAudit(r)
 const kind=access?'client':audit?'audit':'interview'
 guard(access||audit||r?.phase==='invited'&&r.invite&&!r.deniedAt&&!r.cancelled,'That invitation is no longer active.',409)
 const g=await core.google(store.db)
 const cfg=core.schedules(store.db)[kind]
 const slots=core.starts(store.db,await g.grid(),kind)
 if(body.action==='schedule'||body.action==='clientSession'){
  const start=Number(body.time)
  guard(slots.includes(start),'This time is no longer available. Choose another time.',409)
  if(access){
   guard(Number(body.length)===cfg.length,'Session length changed. Please choose a time again.',409)
   const row={...access,id:core.newId(),type:'session',product:{name:'Client session'},status:'pending',created:Date.now(),length:cfg.length,requestedStart:start}
   ;(store.db.clientMeetings??=[]).unshift(row)
   await store.commit()
   try{await g.mail(core.owner,'Client session request','Review the requested time for '+access.email+' in your pipeline.\n'+core.site+'/admin/pipeline')}catch{console.warn('Session notification pending')}
   return go('/workspace')
  }
  if(audit){
   guard(Number(body.length)===cfg.length,'Audit length changed. Please choose a time again.',409)
   Object.assign(r,{start,requestedStart:start,status:'approved',length:cfg.length,end:start+cfg.length*S.minute,buffer:cfg.buffer})
  }else{
   r.interview={start,end:start+30*S.minute,length:30,buffer:cfg.buffer,timezone:S.zone}
   r.phase='scheduled';delete r.invite
  }
  r.delivery='pending'
  await store.commit()
  try{await g.event(r);r.eventCreated=true;r.delivery='sent';r.sentAt=Date.now();await store.commit()}
  catch{console.warn('Calendar delivery pending')}
  return go('/workspace')
 }
 const days=new Map()
 for(const slot of slots){
  const day=date(slot)
  if(!days.has(day))days.set(day,[])
  days.get(day).push(slot)
 }
 const choices=Array.from(days,([day,times])=>'<details><summary style="padding:14px 0;font-weight:650;cursor:pointer">'+esc(day)+'</summary>'+times.map(t=>'<label><input required type="radio" name="time" value="'+t+'">'+esc(new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:S.zone}))+'</label>').join('')+'</details>').join('')
 if(access){
  const request=post('clientSession',{id:'client'},hidden('length',cfg.length)+choices+'<button>Request session</button>')
  return send(page('home','<section><h2>Client session</h2><p>'+cfg.length+' min · Eastern time · Google Meet</p><p>We’ll email you once your time is approved. No charge is made here.</p>'+(slots.length?request:'<p>No times are available.</p>'+help)+'</section>','','Choose a time'))
 }
 if(audit)return send(page('home','<section><h2>Brand Audit</h2><p>'+cfg.length+' min · Eastern time · Google Meet</p>'+(slots.length?post('schedule',r,hidden('length',cfg.length)+choices+'<button>Confirm audit</button>'):'<p>No times available. Contact us to arrange a time.</p>'+help)+'</section>','','Choose a time'))
 return send(page('home','<section><h2>'+esc(r.product.name)+'</h2><p>Free 30-minute interview · Eastern time</p>'+(slots.length?post('schedule',r,choices+'<button>Confirm interview</button>'):'<p>No times available. Contact us to arrange a time.</p>'+help)+'</section>','','Choose a time'))
}
async function open(req,res,{send,go,q,body,client,secret,unlock}){
 const preview=String(q.preview||''),postRequest=req.method==='POST'
 res.setHeader('Referrer-Policy','no-referrer')
 if(q.review==='application'){
  guard(!postRequest&&!preview,'This preview is read-only.',403)
  return send(dashboardDemo(q))
 }
 const session=viewer.identity(req,secret,unlock)||viewer.identity(req,secret,unlock,'guide')
 if(!preview&&portal.origin(req)!==portal.app)return go(portal.app+'/workspace')
 if(!preview&&!postRequest&&q.application==='check'){
  const enrolled=!!session&&records((await core.storage()).db,session.a).some(r=>r.application)
  res.setHeader('Content-Type','application/json; charset=utf-8')
  res.statusCode=200
  return res.end(JSON.stringify({signedIn:!!session,enrolled}))
 }
 if(!preview&&!session)return go('/login')
 const store=await core.storage(),{db}=store
 let email=session?.a
 if(preview){
  guard(!postRequest&&core.authenticated(req,db),'Owner access required.',403)
  email=db.people.find(p=>p.id===preview)?.email
 }
 const rows=records(db,email)
 let access=core.sessionAccess(db,email)
 if(access?.subscription&&!preview&&(!postRequest||body.action==='clientSession')){
  if(!await stripeOps.activeAccess(db,access,client()))access=null
 }
 const meetings=(db.clientMeetings||[]).filter(x=>x.email===email&&['pending','approved'].includes(x.status)&&(x.end||x.requestedStart)>Date.now())
 if(!rows.length&&!access&&!meetings.length)return preview?send(failure('No client workspace available.'),404):go('/login')
 if(!preview&&(!postRequest&&q.client==='1'||postRequest&&body.action==='clientSession')){
  guard(access&&!meetings.length&&(!postRequest||req.headers.origin===portal.app),'Session requests are unavailable or you already have an upcoming session.',409)
  return interview(store,null,postRequest?body:{},send,go,access)
 }
 const item=rows.find(r=>r.id===(postRequest?body.request:q.interview))
 if(postRequest){
  guard(req.headers.origin===portal.app&&item&&!preview,'Please sign in again.',403)
  if(['readDraft','saveDraft','apply'].includes(body.action)){
   res.setHeader('Content-Type','application/json; charset=utf-8')
   try{
    const result=await require('./onboarding.cjs').draft(store,item,body)
    res.statusCode=200;return res.end(JSON.stringify(result))
   }catch(e){
    res.statusCode=e.safe?e.status:503
    return res.end(JSON.stringify({error:e.safe?e.message:'Could not save. Please try again.'}))
   }
  }
  if(body.action==='pay'){
   const p=item.product
   guard(body.agree==='yes'&&body.price===p.price&&Number(body.total)===p.amount-(item.credit||0)&&due(item),'Review the latest price and accept the payment terms.',409)
   const billing=stripeOps.production({store,requireAdvisor:async()=>null})
   const url=await billing.memberCheckout(email,item.id,{accepted:true,email,at:Date.now(),price:p.price,amount:p.amount,firstPayment:p.amount-(item.credit||0),credit:item.credit||0,interval:p.interval,terms:'service-2'})
   guard(safe(url,'checkout.stripe.com'),'Checkout unavailable.',503)
   return go(url)
  }
  if(body.action==='card'){
   const stripe=client(),r={...item}
   await hydrate(r,stripe)
   guard(r.plan&&r.payment.customer&&id(r.plan.customer)===r.payment.customer,'Please contact us to update this payment method.',409)
   const customer=await stripe.customers.retrieve(r.payment.customer)
   guard(!customer.deleted&&customer.livemode&&customer.email?.toLowerCase()===email,'Please confirm your billing address with support.',409)
   const url=portal.app+'/workspace?tab=billing'
   const s=await stripe.billingPortal.sessions.create({customer:customer.id,configuration:require('./members.cjs').configuration,return_url:url,flow_data:{type:'payment_method_update',after_completion:{type:'redirect',redirect:{return_url:url}}}})
   guard(safe(s.url,'billing.stripe.com'),'Billing unavailable.',503)
   return go(s.url)
  }
  guard(body.action==='schedule','Unknown action.')
 }
 if(!preview&&(q.interview||postRequest))return interview(store,item,postRequest?body:{},send,go)
 const applicant=rows.length>0&&rows.every(r=>r.application)&&!meetings.length&&!access
 const tab=Object.hasOwn(tabs,q.tab)&&(!applicant||q.tab==='profile')?q.tab:'home'
 const p=db.people.find(p=>p.email===email)||access||meetings[0]
 let output=''
 if(tab==='profile'){
  output=profileCard(p.name,email,rows.find(r=>r.phone)?.phone)
 }else{
  const list=rows.filter(r=>!r.application).map(r=>({...r}))
  const applications=rows.filter(r=>r.application&&!r.application.childId)
  if(tab!=='billing')output+=applications.map(r=>card(r,preview,tab)).join('')
  if(!list.some(r=>r.type==='advisory'&&!r.deniedAt))for(const r of list)if(r.auditCompletedAt)r.offerUpgrade=true
  const paid=list.filter(r=>r.payment)
  if(paid.some(r=>r.payment.subscription)){
   const stripe=client()
   await Promise.all(paid.map(r=>hydrate(r,stripe)))
  }
  if(q.return==='checkout')output+='<section><h2>Back from checkout</h2><p>Only confirmed payments appear below. If your payment is pending, refresh before trying again.</p>'+href('/workspace?tab=billing','Refresh billing','text')+'</section>'
  if(tab==='home'){
   const next=list.filter(r=>!r.cancelled&&!r.deniedAt&&(r.interview?.start||r.start)>Date.now()).sort((a,b)=>(a.interview?.start||a.start)-(b.interview?.start||b.start))[0]
   const dueNow=list.filter(due)
   const priority=dueNow[0]||list.find(r=>state(r)==='Choose a time')||next||list[0]
   const amount=dueNow.reduce((n,r)=>n+r.product.amount-(r.credit||0),0)
   const payments=paid.flatMap(r=>r.invoices?.some(x=>x.status==='paid')?r.invoices.filter(x=>x.status==='paid').map(i=>({at:(i.status_transitions?.paid_at||i.created)*1000,amount:i.amount_paid})):[r.payment]).sort((a,b)=>b.at-a.at)
   const renewal=paid.filter(r=>r.plan?.status==='active'&&!r.plan.cancel_at_period_end).map(r=>({at:(r.plan.current_period_end||r.plan.items.data[0].current_period_end)*1000,amount:r.product.amount})).filter(r=>r.at>Date.now()).sort((a,b)=>a.at-b.at)[0]
   if(priority)output+='<section class="hero"><small>'+(amount?'Ready to pay':esc(priority.product.name))+'</small><h2>'+(amount?money(amount):esc(state(priority)))+'</h2>'+
    (next?line(next.interview?'Next interview':'Next session',date(next.interview?.start||next.start,true)):'')+
    (payments.length?line('Last payment · '+date(payments[0].at),money(payments[0].amount)):'')+
    (renewal?line('Next renewal · '+date(renewal.at),money(renewal.amount)):'')+
    (preview?'':amount?href('/workspace?tab=billing','Review billing'):paidAudit(priority)||priority.phase==='invited'?href('/workspace?interview='+priority.id,paidAudit(priority)?'Schedule audit':'Book interview'):href('/workspace?tab=services','My services'))+'</section>'
   if(!preview&&(viewer.thumbprintEmails().has(email)||session.from==='/thumbprint/portal'))output+=href('/thumbprint/portal','Open Thumbprint','btn soft')
   if(!preview&&core.cookie(req,'ncmguide')&&await viewer.guideEmail(email))output+=href('/allison','Open my brand guide','btn soft')
   if(list.length)output+='<h3>Services & requests</h3>'
  }
  if(tab!=='billing'){
   output+=meetings.map(row=>sessionCard(preview?{...row,meeting:null}:row)).join('')
   if(access&&!meetings.length&&!preview)output+='<section class="hero"><small>Private booking</small><h2>Client session</h2><p>'+core.schedules(db).client.length+' min · Google Meet</p>'+href('/workspace?client=1','Request a time')+'</section>'
  }
  const shown=tab==='billing'?list.filter(r=>due(r)||r.payment):list
  if(shown.length||tab==='billing')output+=shown.map(r=>card(r,preview,tab)).join('')||'<section><h2>No payments due</h2><p>Approved services and receipts will appear here.</p></section>'
  if(tab==='services'&&!preview&&!applications.length)output+=href(sheet,'Explore services','btn soft')
  if(tab==='billing')output+=help
 }
 return send(page(tab,output,preview,tab==='home'?'Welcome'+(p.firstName?', '+p.firstName:''):tabs[tab],applicant))
}
module.exports={records,open,failure,state,due}
