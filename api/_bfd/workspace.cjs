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
const tabs={home:'Dashboard',billing:'Transactions',services:'Files',profile:'Settings'}
const icons={home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',services:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10H3z',billing:'M2 5h20v14H2zM2 10h20M6 15h4',profile:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2'}
const href=(url,title,cls='btn')=>'<a class="'+esc(cls)+'" href="'+esc(url)+'">'+esc(title)+'</a>'
const help=href('mailto:'+core.owner,'Contact Neil Creative','text')
const safe=(url,host)=>{try{return new URL(url).origin==='https://'+host?url:null}catch{return null}}
const line=(text,value)=>'<div class="line"><span>'+esc(text)+'</span><b>'+esc(value)+'</b></div>'
const hidden=(name,value)=>'<input type="hidden" name="'+name+'" value="'+esc(value)+'">'
const post=(action,r,contents)=>'<form method="post" action="/workspace">'+hidden('action',action)+hidden('request',r.id)+contents+'</form>'
const css=`
.responses{margin-top:16px;border-top:1px solid #83877e50}
.responses summary{cursor:pointer;min-height:48px;padding-top:16px;font-weight:600}
.responses dl{margin:6px 0 0}
.responses dt{padding-top:14px;margin-top:14px;border-top:1px solid #83877e40;font-size:13px;opacity:.76}
.responses dd{margin:4px 0;overflow-wrap:anywhere;white-space:pre-wrap}
.edit label{display:grid;gap:6px;font-size:14px}
.edit input{background:transparent;border:1px solid #82877d;border-radius:14px;font:inherit;font-size:16px;font-weight:400;color:inherit;padding:14px;width:100%;min-width:0}
.edit .text{margin-top:8px}
.edit p{font-size:14px}
[role=alert]{color:#b33126}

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
[role=alert]{color:#ffb5ac}
.payment h2{font-size:38px}
.payment label{font-size:15px;font-weight:500}
section button:not(.text){background:var(--lime);color:#090a09;border-radius:30px}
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
function page(tab,body,preview='',heading=tabs[tab],applicant=false,demo='',branded=applicant||!!demo){
 const navQuery=demo?'&amp;review=application&amp;service='+esc(demo):preview?'&amp;preview='+esc(preview):''
 const nav=Object.entries(applicant?{home:'Home',profile:'Profile'}:tabs).map(([key,name])=>'<a href="/workspace?tab='+key+navQuery+'" '+(key===tab?'aria-current="page"':'')+'><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>'+name+'</a>').join('')
 const exit=demo||preview?href(demo||applicant?'/admin/pipeline':'/admin#clients','Exit preview','text'):'<form action="/login" method="post">'+hidden('action','logout')+'<button class="text">Sign out</button></form>'
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="'+(branded?'#090a09':'#f5f6f3')+'"><title>'+esc(heading)+' · Neil Creative</title><style>'+css+(branded?applicantCSS:'')+(branded&&!applicant?'nav{width:min(94%,470px);border-radius:24px}nav a{flex-direction:column;font-size:clamp(10px,2.9vw,12px);padding-inline:1px;gap:4px;border-radius:18px}':'')+'</style><link rel="stylesheet" href="/office/theme.css"><script src="/office/theme.js" data-portal="client"></script>'+(branded?'<link rel="stylesheet" href="/office/demand.css">':'')+'</head><body><main><header><strong>'+(branded?'Brand for Demand':'Neil Creative')+'</strong><nc-theme></nc-theme>'+exit+'</header><small>'+(demo?'Dashboard preview · Sample data':preview?'Read-only preview':applicant?'Applicant portal':'Client portal')+'</small><h1>'+esc(heading)+'</h1>'+body+'</main><nav aria-label="Client">'+nav+'</nav></body></html>'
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
const answersSchema=require('../../brand-for-demand/onboarding/questions.js')
const applicationGroups=[
 ['Business',['company','industry','offering','years','team','zip','site'],'M4 21V4h11v17M15 10h5v11M2 21h20M8 8h3M8 12h3M8 16h3'],
 ['Goals & challenges',['goal','obstacle','priority','requestNote'],'M20 12a8 8 0 1 1-8-8m4 8a4 4 0 1 1-4-4m0 4 8-8m-4 0h4v4'],
 ['Sales & funding',['revenue','funding','investments','loans','grants','volume','acquisition'],'M4 4v16h16M8 15v-3m5 3V6m5 9V9'],
 ['Advisory',['commitment','authority','budget'],'M3 4h18v13H9l-6 4zM7 9h10m-10 4h6'],
 ['Contact',['name','role','mobile','email','source'],'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 6 0 0 1 16 0']
]
const applicationIcon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+path+'"/></svg>'
function responses(r,standalone=false){
 const a=r.application,data=a?.data
 if(!data)return ''
 const rows=answersSchema.rows(data).filter(([label,value,key])=>{
  if(key==='zip'&&!data.zip&&!data.city&&!data.state)return false
  if(key==='name'&&!data.firstName&&!data.lastName)return false
  if(value!=='Skipped')return true
  const field=key==='site'?answersSchema.links.find(x=>x[1]===label)?.[0]||key:key
  return data[field]==='Skipped'||data[field+'Other']==='Skipped'
 })
 const groups=applicationGroups.map(([title,keys,path])=>({title,path,items:rows.filter(([, ,key])=>keys.includes(key))}))
 const extra=rows.filter(([, ,key])=>key!=='support'&&!applicationGroups.some(([,keys])=>keys.includes(key)))
 if(extra.length)groups.push({title:'Other details',path:'M5 6h14M5 12h14M5 18h14',items:extra})
 const short={company:'Name',offering:'Offering',years:'In business',zip:'Location',role:'Role',name:'Name',mobile:'Phone',acquisition:'Customer source',revenue:'12-month revenue'}
 const item=([label,value,key])=>{
  const text=String(value)
  const long=text.length>38||text.includes('\n')||key==='requestNote'
  return '<div'+(long?' class="full-answer"':'')+'><dt>'+esc(short[key]||label.replace(/ URL$/,''))+'</dt><dd>'+esc(text)+'</dd></div>'
 }
 const blocks=groups.filter(g=>g.items.length).map(({title,path,items},i)=>
  '<details class="answer-group"'+(i?'':' open')+'><summary>'+applicationIcon(path)+esc(title)+'</summary><dl>'+items.map(item).join('')+'</dl></details>'
 ).join('')
 const service=rows.find(([, ,key])=>key==='support')?.[1]
 const title=standalone?data.company||'Application':a.state==='draft'?'Saved answers':'View application'
 const caption=standalone?'Application'+(a.at&&Number.isFinite(new Date(a.at).getTime())?' · '+date(a.at):''):''
 const icon=applicationIcon('M6 3h8l5 5v13H5V3zM14 3v6h5M9 13h6M9 17h4')
 return '<details class="application-sheet"><summary><span class="sheet-icon">'+icon+'</span><span>'+esc(title)+(caption?'<span class="sheet-date">'+esc(caption)+'</span>':'')+'</span></summary>'+
  (service?'<div class="sheet-service">'+esc(service)+'</div>':'')+blocks+
  (!service&&!blocks?'<div class="sheet-note">No answers saved yet.</div>':a.state==='draft'?'':'<div class="sheet-note">Profile changes won’t affect these answers.</div>')+'</details>'
}
function profileFields(p,phone){
 const input=(key,label,value,attrs)=>'<label>'+label+'<input name="'+key+'" value="'+esc(value)+'" '+attrs+' required></label>'
 return input('firstName','First name',p.firstName,'autocomplete="given-name" maxlength="100"')+
  input('lastName','Last name',p.lastName,'autocomplete="family-name" maxlength="100"')+
  input('mobile','Mobile number',phone,'type="tel" autocomplete="tel" maxlength="24"')+
  input('email','Sign-in email',p.email,'type="email" autocomplete="email" maxlength="254" autocapitalize="none"')+
  '<p>Changing your email? We’ll send a code to the new address before saving your changes. Existing billing and calendar emails stay the same.</p>'
}
function profileCard(p,phone,editable,demo=false){
 const edit=editable||demo?'<details class="responses"><summary>Edit profile</summary>'+
  (demo?demoEdit(p,phone):'<form class="edit" method="post" action="/workspace">'+hidden('action','saveProfile')+hidden('person',p.id)+profileFields(p,phone)+'<button>Save changes</button></form>')+'</details>':''
 return '<section><h2 id="personName">'+esc(p.name)+'</h2><p id="personEmail">'+esc(p.email)+'</p>'+(phone?line('Mobile',phone):'')+edit+
  (demo?'<p>Sample profile only. Changes reset when you leave this page.</p>':help)+'</section>'
}
function demoEdit(p,phone){
 // Only used in the public sample. No form action, network request or persistent storage.
 return '<div class="edit" id="sampleEdit">'+profileFields(p,phone)+'<button type="button">Save changes</button></div>'+
  '<div class="edit" id="sampleCheck" hidden><p>Preview only. No email was sent. Use 123456 to try verification.</p><label>Verification code<input inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label><button type="button">Verify and save</button><button class="text" type="button">Cancel</button></div><p id="sampleNote" role="status"></p>'+
  '<script>(function(){const edit=document.getElementById("sampleEdit"),check=document.getElementById("sampleCheck"),note=document.getElementById("sampleNote"),email=document.getElementById("personEmail"),code=check.querySelector("input"),inputs=Array.from(edit.querySelectorAll("input"));function toggle(v){check.hidden=!v;edit.hidden=v;code.value="";note.textContent=""}function save(){document.getElementById("personName").textContent=inputs[0].value+" "+inputs[1].value;email.textContent=inputs[3].value;document.querySelector(".line b").textContent=inputs[2].value;toggle(false);edit.closest("details").open=false}edit.querySelector("button").onclick=()=>{if(inputs.every(el=>el.reportValidity())){if(inputs[3].value===email.textContent)save();else toggle(true)}};check.querySelector("button").onclick=()=>{if(code.value==="123456")save();else note.textContent="Use the sample code 123456."};check.querySelector(".text").onclick=()=>toggle(false)})()</script>'
}
function verifyCard(p,result){
 const action=(name,html)=>'<form class="edit" action="/workspace" method="post">'+hidden('action',name)+hidden('person',p.id)+html+'</form>'
 return '<section><h2>Check your new inbox</h2><p>Enter the six-digit code sent to '+esc(result.email)+'. It expires in 10 minutes. Your current email still works until you confirm.</p>'+
  (result.error?'<p role="alert">'+esc(result.error)+'</p>':'')+
  action('verifyProfile','<label>Verification code<input name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autofocus></label><button>Verify and save</button>')+
  '<div class="top">'+action('resendProfile','<button class="text">Resend code</button>')+action('cancelProfile','<button class="text">Cancel</button>')+'</div></section>'
}
function dashboardDemo(q){
 const stages=['review','approved','interview','enroll']
 const stage=stages.includes(q.stage)?q.stage:'review'
 const service=stage==='approved'?'audit':stage!=='review'?'advisory':['audit','advisory','unsure'].includes(q.service)?q.service:'audit'
 const preference=answersSchema.choices[['audit','advisory','unsure'].indexOf(service)]
 const p={name:'Jordan Lee',firstName:'Jordan',lastName:'Lee',email:'jordan@example.com'}
 const data={...p,support:preference,mobile:'(617) 555-0142',company:'Studio North',industry:'Architecture & design',offering:['Service'],years:'3–5 years',team:'4',city:'Boston',state:'MA',zip:'02110',site:'https://example.com/',linkedin:'',social:'',revenue:'$100,000–$249,999',funding:['None'],volumeMetric:'Customers',volumePeriod:'Monthly',volume:'12',acquisition:'Referrals',goal:'Attract more customers',obstacle:'We don’t get enough leads',priority:'Brand and messaging',role:'Founder or owner',source:'Referral',commitment:'Yes',authority:'I do',budget:'Yes'}
 const application={state:'pending',at:Math.floor(Date.now()/3600000)*3600000,preference,data}
 const rows=[{id:'example',application,phone:data.mobile}]
 const step=stage==='approved'&&q.step==='completed'?'completed':['approved','enroll'].includes(stage)&&['pay','paid','book'].includes(q.step)?q.step:''
 const demo=service+'&stage='+stage+(step?'&step='+step:'')
 let access
 if(stage!=='review'){
  application.childId='service'
  application.state=service
  const child={id:'service',applicationId:'example',type:service,product:stripeOps.catalog.find(x=>x.id===service)}
  if(service==='audit')Object.assign(child,{approvedBy:core.owner,status:'authorized'})
  else child.phase=stage==='interview'?'invited':'payment'
  if(stage==='enroll')child.approvedBy=core.owner
  if(step)child.onboardingAt=Date.now()
  if(step==='paid'||step==='book'||step==='completed'){
   child.payment={status:'paid',amount:child.product.amount,at:Date.now()}
   if(step==='completed'){
    const end=Date.now()-86400000
    Object.assign(child,{status:'approved',start:end-3600000,end,auditCompletedAt:end,email:p.email,report:{text:'Sample results\n\nYour offer is clear. Make your ideal customer just as easy to identify.\n\nNext step\nName that customer in your homepage headline and track qualified inquiries over the next 30 days.'}})
    Object.assign(child.payment,{currency:'usd',sessionId:'sample'})
   }
   if(service==='advisory'){
    child.phase='paid';child.payment.subscription='preview';child.plan={status:'active',current_period_end:Math.floor(Date.now()/1000)+30*86400}
    access={email:p.email}
   }
  }
  rows.unshift(child)
 }
 if(step==='completed'&&q.choice==='audit'){
  return page('home','<section><h2>Request another audit</h2><p>Preview only. Clients review their saved answers before submitting for approval.</p>'+href(demoURL(demo,'completed'),'Back to dashboard')+'</section>',true,'Next step',false,demo)
 }
 if(step==='book')return page('home','<section><h2>'+esc(rows[0].product.name)+'</h2><p>Preview only. Real appointments use live availability.</p>'+line('Sample time','Tuesday · 10 AM ET')+href(demoURL(demo,'paid'),'Back to dashboard')+'</section>',true,'Choose a time',false,demo.replace('step=book','step=paid'))
 return dashboard({q,p,rows,meetings:[],preview:true,demo,access})
}
// Only verified payment records unlock a new applicant's full workspace.
function applicantOnly(rows,meetings,access){
 return rows.some(r=>r.application)&&!meetings.length&&!access&&
  !rows.some(r=>r.payment?.status==='paid'||(!r.application&&!r.applicationId))
}
function approvedCards(parent,r,q,preview,demo){
 const monthly=r.product.interval==='month',amount=money(r.product.amount-(r.credit||0))
 const first='<section class="hero"><div class="top"><small>Application</small><span class="pill">Approved</span></div><h2>'+esc(r.product.name)+'</h2>'+
  line('Submitted',date(parent.created||parent.application.at))+responses(parent)+'</section>'
 if(!preview&&q.return==='checkout'&&r.session){
  const attempt=/^[0-4]$/.test(String(q.attempt))?Number(q.attempt):0
  const check='/workspace?return=checkout&attempt='+Math.min(4,attempt+1)
  const refresh=attempt<4?'<script>setTimeout(()=>location.replace("'+check+'"),3500)</script>':''
  return first+'<section><h2>Confirming payment</h2><p>We’re waiting for Stripe to confirm your payment. You don’t need to pay again.</p>'+href(check,'Check payment status')+'</section>'+refresh
 }
 if(!r.onboardingAt&&!r.session&&!r.memberConsent){
  const action=demo?href(demoURL(demo,'pay'),'Start onboarding'):preview?'':post('startOnboarding',r,'<button>Start onboarding</button>')
  return first+'<section><h2>Onboarding</h2><p>Once you pay, your dashboard opens and you can book your '+(monthly?'first session':'audit')+'.</p>'+action+'</section>'
 }
 const terms=monthly?'I agree to pay '+amount+' today and '+money(r.product.amount)+' each month after that until I cancel.':'I agree to a one-time payment of '+amount+' for my Brand Audit.'
 const controls='<label><input type="checkbox" name="agree" value="yes" role="switch" required>'+esc(terms)+'</label><button>Pay now</button>'
 const checkout=demo?'<p>Preview only. No payment will be made.</p><form action="/workspace" method="get">'+
  hidden('review','application')+hidden('stage',monthly?'enroll':'approved')+hidden('step','paid')+controls+'</form>':
  preview?'':post('pay',r,hidden('price',r.product.price)+hidden('total',r.product.amount-(r.credit||0))+controls)
 return first+'<section class="payment"><small>Due today</small><h2>'+amount+'</h2>'+
  (r.credit?'<p>Your $500 Brand Audit credit applies to the first month.</p>':'')+
  '<p>'+(monthly?'Renews monthly. Contact Neil Creative before your next payment to cancel.':'One-time payment.')+'</p>'+checkout+'</section>'
}
function demoURL(demo,step){
 return '/workspace?review=application&service='+demo.split('&step=')[0]+'&step='+step
}
function applicationCard(r,preview,tab){
 const a=r.application,draft=a.state==='draft'
 const discard=draft&&r.followupAuditId&&!preview?'<details class="responses"><summary>Discard request draft</summary><p>Only this unsent request and its edits will be removed. Your original application stays on file.</p>'+post('discardFollowUp',r,hidden('revision',a.revision)+'<button class="text">Confirm discard</button>')+'</details>':''
 if(r.followupAuditId&&a.preference===answersSchema.choices[1]&&(draft||a.state==='pending')){
  const action=draft&&!preview?href('/brand-for-demand/onboarding?draft='+r.id,'Review upgrade request')+discard:''
  return '<section class="hero"><div class="top"><small>Upgrade request</small><span class="pill">'+(draft?'Draft':'Under review')+'</span></div><h2>Executive Advisory</h2><p>'+(draft?'Your application is ready to review. Nothing has been sent.':'We’ll email you about the next step. Your plan hasn’t changed.')+'</p>'+line(draft?'Last saved':'Sent',date(a.at,true))+action+responses(r)+'</section>'
 }
 const note=({draft:'Your answers save automatically. Return anytime with the same email.',pending:'We’ll email you when there’s a decision.',held:'We’ll contact you when a spot opens.',declined:'Thank you for applying. We’re unable to move forward at this time.',recommendAudit:'We recommend the $500 Brand Audit. Contact us to discuss the next step.',recommendAdvisory:'We recommend Executive Advisory. Contact us to discuss the next step.'})[a.state]
 const action=draft&&!preview?href('/brand-for-demand/onboarding?draft='+r.id,a.revision?'Continue application':'Start application')+discard:a.state.startsWith('recommend')?help:''
 let meter=''
 if(draft){
  const questions=require('../../brand-for-demand/onboarding/questions.js').fields(a.draft).filter(q=>!['support','name','mobile','email'].includes(q.key))
  const step=questions.findIndex(q=>q.key===(a.step==='customers'?'volume':a.step))
  const review=a.step==='review'||a.editing||a.advisoryEdit
  const current=review?questions.length:Math.max(0,step)
  meter='<p>'+(review?'Review your answers':'Question '+(current+1)+' of '+questions.length)+'</p><progress aria-label="Application progress" max="'+questions.length+'" value="'+current+'"></progress>'
 }
 const service=a.preference.split(' · ')[0]
 return '<section class="'+(tab==='home'?'hero':'')+'"><div class="top"><small>Application status</small><span class="pill">'+esc(state(r))+'</span></div><h2>'+esc(service==='I’m not sure yet'?'Brand for Demand':service)+'</h2>'+meter+'<p>'+esc(note)+'</p>'+line(draft?'Last saved':'Submitted',date(a.at,true))+action+responses(r)+'</section>'
}
function card(r,preview,tab){
 if(r.application)return applicationCard(r,preview,tab)
 const title=esc(r.product.name),status=state(r),monthly=r.product.interval==='month'
 const price=r.inquiry?'Custom scope':money(r.product.amount)+(monthly?' / month':' one time')
 let html='<div class="top"><h2>'+title+'</h2><span class="pill">'+status+'</span></div><p>'+price+'</p>'
 if(r.credit)html+='<p><b>$500 Brand Audit credit · $2,000 for the first month, then $2,500 monthly.</b></p>'
 if(r.status==='authorized'&&tab!=='home')html+='<p>Audit approved. '+(r.payment?'Your payment is confirmed. Choose your audit time.':'After payment, choose an available audit time here.')+'</p>'
 const meeting=r.interview||r,at=meeting.start||r.requestedStart
 if(status==='Not accepted')html+='<p>Thank you for applying. We’re unable to move forward at this time.</p>'
 if(status!=='Closed'&&status!=='Not accepted'&&at)html+=line(r.interview?'Interview':r.status==='approved'?'Session':'Requested',date(at,true))
 if(r.phase==='interviewed')html+='<p>Interview complete. We’ll email you when there’s a final decision.</p>'
 else if(status==='In review')html+='<p>We’ll email you when your request has been reviewed.</p>'
 if(status==='Inquiry received')html+='<p>We’ll follow up to confirm scope and pricing.</p>'
 if(status==='New time needed')html+='<p>Contact us to arrange a new time.</p>'+help
 if(tab!=='home'&&status==='Choose a time'&&!preview)html+=href('/workspace?interview='+r.id,paidAudit(r)?'Schedule my audit':'Schedule a free interview')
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
 return '<section id="r'+r.id+'">'+html+'</section>'
}
function sessionCard(row){
 const when=date(row.requestedStart,true)
 const status=row.status==='approved'?'Confirmed':'Pending approval'
 return '<section><small>Client session · '+status+'</small><h2>'+when+'</h2><p>'+row.length+' min · Google Meet</p>'+
    (row.status==='approved'&&safe(row.meeting,'meet.google.com')?href(row.meeting,'Open Google Meet'):'')+'</section>'
}
async function interview(store,r,body,send,go,access=null,applicant=false){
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
 return send(page('home','<section><h2>'+esc(r.product.name)+'</h2><p>Free 30-minute interview · Eastern time</p>'+(slots.length?post('schedule',r,choices+'<button>Confirm interview</button>'):'<p>No times available. Contact us to arrange a time.</p>'+help)+'</section>','','Choose a time',applicant))
}
// Only a verified, completed audit can start a follow-up. Reuse answers,
// never the original approval, checkout, or scheduled appointment.
function options(rows,products){
 const audit=rows.filter(stripeOps.completed).sort((a,b)=>b.end-a.end)[0]
 if(!audit||rows.some(r=>['draft','pending','held','recommendAudit','recommendAdvisory'].includes(r.application?.state)||
   r.type==='audit'&&!r.deniedAt&&!r.cancelled&&!r.auditCompletedAt&&['authorized','approved','pending'].includes(r.status)||
   r.type==='advisory'&&!r.deniedAt&&!r.cancelled&&!['declined','screenedOut'].includes(r.phase)))return
 const parent=rows.find(r=>r.id===audit.applicationId&&r.application?.data)
 if(!parent)return
 const available=stripeOps.catalog.filter(c=>products.some(p=>p.active&&p.id===c.id&&p.price===c.price&&p.amount===c.amount))
 return {audit,parent,available}
}
async function followUp(store,owner,rows,item,service,go){
 const offer=options(rows,store.db.products)
 const product=offer?.available.find(p=>p.id===service)
 guard(offer?.audit===item&&product,'Return to your dashboard for the latest options.',409)
 const monthly=service==='advisory',support=answersSchema.choices[monthly?1:0]
 const data={...offer.parent.application.data,...core.contact(owner),support,mobile:owner.phone||item.phone}
 for(const key of ['goal','obstacle'])if(data[key+'Choice']==='Other'){
  data[key+'Other']=data[key];data[key]='Other'
 }
 if(!monthly)for(const key of ['commitment','authority','budget'])delete data[key]
 delete data.requestNote
 const now=Date.now(),request=core.newId()
 owner.items.unshift({...core.contact(owner),phone:data.mobile,company:data.company,id:request,created:now,
  type:'followup',followupAuditId:item.id,question:'After Brand Audit',goal:support,product:{name:support},
  attribution:offer.parent.attribution,application:{state:'draft',at:now,preference:support,revision:1,
  step:'review',draft:data}})
 await store.commit()
 return go('/brand-for-demand/onboarding?draft='+request)
}
function followCards(offer,preview,demo){
 const {audit,available}=offer
 const action=(service,title)=>demo?href(service==='advisory'?'/brand-for-demand/onboarding?review=upgrade':demoURL(demo,'completed')+'&choice='+service,title):
  preview?'':post('followUp',audit,hidden('service',service)+'<button>'+title+'</button>')
 const has=id=>available.some(p=>p.id===id)
 return (has('audit')?'<section class="hero"><small>Next step</small><h2>Book another session</h2><p>Brand Audit · $500 one time. Review your saved answers and request approval before paying.</p>'+action('audit','Request another audit')+'</section>':'')+
  (has('advisory')?'<section><small>Upgrade</small><h2>Executive Advisory</h2><p>Use your existing application. Your $500 credit brings your first month to $2,000, then $2,500 monthly. Interview and approval required.</p>'+action('advisory','Apply for an upgrade')+'</section>':'')
}
function reports(rows,tab,preview,demo,q){
 const audits=rows.filter(r=>r.type==='audit'&&r.payment?.status==='paid'&&!r.deniedAt&&!r.cancelled).sort((a,b)=>(b.end||b.created)-(a.end||a.created))
 const ready=audits.filter(r=>stripeOps.completed(r)&&r.report?.text)
 const suffix=demo?'&review=application&service='+demo:preview?'&preview='+encodeURIComponent(preview):''
 const link='/workspace?tab=services'+suffix
 if(tab==='home'){
  if(!audits.length)return ''
  return '<section><h2>Audit results</h2>'+(ready.length?href(link+'&report='+ready[0].id,'View results · '+date(ready[0].end),'text'):'<p>Your results will appear here once published.</p>')+'</section>'
 }
 const current=ready.find(r=>r.id===q.report)
 if(current)return '<section><small>Brand Audit · '+date(current.end)+'</small><h2>Audit results</h2><p style="white-space:pre-wrap;color:inherit">'+esc(current.report.text)+'</p>'+href(link,'All files','text')+'</section>'
 return audits.map(r=>'<section><small>Brand Audit'+(r.end?' · '+date(r.end):'')+'</small><h2>Audit results</h2>'+
  (ready.includes(r)?href(link+'&report='+r.id,'View results','text'):'<p>Waiting for results</p>')+'</section>').join('')
}
async function open(req,res,{send,go,q,body,client,secret,unlock,lock,orderStore}){
 const preview=String(q.preview||''),postRequest=req.method==='POST'
 res.setHeader('Referrer-Policy','no-referrer')
 if(q.review==='application'){
  guard(!postRequest&&!preview,'This preview is read-only.',403)
  return send(await dashboardDemo(q))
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
 const owner=db.people.find(p=>p.email===email)
 if(!preview&&owner?.emailChangedAt&&!(session.at>=owner.emailChangedAt))return go('/login')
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
 const editable=!preview&&owner&&rows.some(r=>r.application)
 if(postRequest&&['saveProfile','verifyProfile','resendProfile','cancelProfile'].includes(body.action)){
  guard(req.headers.origin===portal.app&&editable&&owner.id===body.person,'Sign in again to edit this profile.',403)
  const applicant=applicantOnly(rows,meetings,access)
  try{
   const result=await require('./profile.cjs').change({store,p:owner,session,body,secret,orderStore,lock,res})
   if(typeof result==='string')return go('/workspace?tab=profile&updated='+result)
   return send(page('profile',verifyCard(owner,result),'','Verify email',applicant))
  }catch(e){
   const message=e.safe?e.message:'Unable to save your changes. Please try again.'
   return send(page('profile','<section><p role="alert">'+esc(message)+'</p>'+href('/workspace?tab=profile','Back to profile')+help+'</section>','','Profile',applicant),e.safe?e.status:503)
  }
 }
 const item=rows.find(r=>r.id===(postRequest?body.request:q.interview))
 if(postRequest){
  guard(req.headers.origin===portal.app&&item&&!preview,'Please sign in again.',403)
  if(body.action==='followUp')return followUp(store,owner,rows,item,body.service,go)
  if(body.action==='discardFollowUp'){
   guard(item.type==='followup'&&item.followupAuditId&&item.application?.state==='draft'&&item.application.revision===Number(body.revision)&&owner.items.includes(item),'Refresh to see your current request.',409)
   owner.items=owner.items.filter(r=>r!==item)
   await store.commit()
   return go('/workspace')
  }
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
  if(body.action==='startOnboarding'){
   guard(item.applicationId&&due(item)&&rows.some(r=>r.id===item.applicationId&&r.application?.childId===item.id),'This offer is no longer available.',409)
   if(!item.onboardingAt){item.onboardingAt=Date.now();await store.commit()}
   return go('/workspace')
  }
  if(body.action==='pay'){
   guard(!item.applicationId||item.onboardingAt||item.session||item.memberConsent,'Start onboarding before payment.',409)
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
   guard(!customer.deleted&&customer.livemode&&customer.email?.toLowerCase()===(r.billingEmail||email),'Please confirm your billing address with support.',409)
   const url=portal.app+'/workspace?tab=billing'
   const s=await stripe.billingPortal.sessions.create({customer:customer.id,configuration:require('./members.cjs').configuration,return_url:url,flow_data:{type:'payment_method_update',after_completion:{type:'redirect',redirect:{return_url:url}}}})
   guard(safe(s.url,'billing.stripe.com'),'Billing unavailable.',503)
   return go(s.url)
  }
  guard(body.action==='schedule','Unknown action.')
 }
 if(!preview&&(q.interview||postRequest))return interview(store,item,postRequest?body:{},send,go,null,applicantOnly(rows,meetings,access))
 const p=owner||access||meetings[0]
 return send(await dashboard({q,p,rows,meetings,access,preview,session,req,client,db,editable}))
}
async function dashboard({q,p,rows,meetings,access,preview,session,req,client,db,editable,demo=''}){
 const email=p.email
 const applicant=applicantOnly(rows,meetings,access)
 const enrollment=rows.find(r=>r.applicationId&&due(r))
 const parent=enrollment&&rows.find(r=>r.id===enrollment.applicationId&&r.application?.childId===enrollment.id)
 const tab=Object.hasOwn(tabs,q.tab)&&(!applicant||q.tab==='profile')?q.tab:'home'
 let output=''
 if(tab==='profile'){
  const notice=editable&&({saved:'Profile saved.',verified:'Email verified. Use your new address to sign in.',cancelled:'Changes cancelled.'})[q.updated]
  output=(typeof notice==='string'?'<p role="status">'+notice+'</p>':'')+profileCard(p,p.phone||rows.find(r=>r.phone)?.phone,editable,demo)
 }else if(tab==='services'){
  output=reports(rows,tab,preview,demo,q)
  if(!q.report)for(const r of rows){
   if(r.application?.data)output+='<section><h2>'+esc(r.application.preference.split(' · ')[0])+'</h2>'+line('Application',date(r.application.at))+responses(r)+'</section>'
   if(r.payment&&!preview&&!r.cancelled&&!r.deniedAt&&/^https:\/\//.test(r.resource||'')&&(r.product.interval!=='month'||access?.subscription===r.payment.subscription))output+=href(r.resource,'Open resources')
  }
  if(!output)output='<section><h2>No files yet</h2><p>Shared files will appear here.</p></section>'
 }else if(parent&&(tab==='home'||tab==='billing'&&applicant)){
  output=approvedCards(parent,enrollment,q,preview,demo)
  if(!applicant)output+=reports(rows,tab,preview,demo,q)
 }else{
  const list=rows.filter(r=>!r.application).map(r=>({...r}))
  const applications=rows.filter(r=>r.application&&!r.application.childId)
  const offer=tab==='home'&&options(rows,db?.products||stripeOps.catalog.map(p=>({...p,active:true})))
  const follow=tab==='home'&&offer&&followCards(offer,preview,demo)
  if(follow)output+=follow
  if(tab==='billing'&&parent)output+=approvedCards(parent,enrollment,q,preview,demo)
  if(tab!=='billing')output+=applications.map(r=>card(r,preview,tab)).join('')
  const paid=list.filter(r=>r.payment)
  if(!demo&&paid.some(r=>r.payment.subscription)){
   const stripe=client()
   await Promise.all(paid.map(r=>hydrate(r,stripe)))
  }
  if(!preview&&q.return==='checkout'&&!paid.length&&!applicant)output+='<section><h2>Back from checkout</h2><p>Only confirmed payments appear below. If your payment is pending, refresh before trying again.</p>'+href('/workspace?tab=billing','Refresh billing','text')+'</section>'
  if(tab==='home'){
   const next=list.filter(r=>!r.cancelled&&!r.deniedAt&&(r.interview?.start||r.start)>Date.now()).sort((a,b)=>(a.interview?.start||a.start)-(b.interview?.start||b.start))[0]
   const dueNow=list.filter(due)
   const priority=dueNow[0]||list.find(r=>state(r)==='Choose a time')||next||list[0]
   const amount=dueNow.reduce((n,r)=>n+r.product.amount-(r.credit||0),0)
   const payments=paid.flatMap(r=>r.invoices?.some(x=>x.status==='paid')?r.invoices.filter(x=>x.status==='paid').map(i=>({at:(i.status_transitions?.paid_at||i.created)*1000,amount:i.amount_paid})):[r.payment]).sort((a,b)=>b.at-a.at)
   const renewal=paid.filter(r=>r.plan?.status==='active'&&!r.plan.cancel_at_period_end).map(r=>({at:(r.plan.current_period_end||r.plan.items.data[0].current_period_end)*1000,amount:r.product.amount})).filter(r=>r.at>Date.now()).sort((a,b)=>a.at-b.at)[0]
   const bookAudit=paidAudit(priority),bookSession=access&&!meetings.length&&priority?.type==='advisory'&&priority.payment?.status==='paid'
   const booking=bookAudit||bookSession
   const action=demo?(booking?href(demoURL(demo,'book'),'Book your session'):priority?.phase==='invited'?'<span class="btn">Book interview · Preview</span>':''):
    preview?'':amount?href('/workspace?tab=billing','Review billing'):booking?href(bookAudit?'/workspace?interview='+priority.id:'/workspace?client=1','Book your session'):
    priority?.phase==='invited'?href('/workspace?interview='+priority.id,'Book interview'):applicant?'':href('/workspace?tab=billing','View transactions','text')
   if(priority&&!follow&&!applications.length)output+='<section class="hero"><small>Next step · '+esc(priority.product.name)+'</small><h2'+(amount?' class="amount"':'')+'>'+(amount?money(amount):booking?'Payment confirmed':next?.type==='audit'?'Audit scheduled':esc(state(priority)))+'</h2>'+
    (next?line(next.interview?'Next interview':'Next session',date(next.interview?.start||next.start,true)):'')+
    (payments.length?line('Last payment · '+date(payments[0].at),money(payments[0].amount)):'')+
    (renewal?line('Next renewal · '+date(renewal.at),money(renewal.amount)):'')+
    action+'</section>'
   if(!applicant&&!preview&&(viewer.thumbprintEmails().has(email)||session.from==='/thumbprint/portal'))output+=href('/thumbprint/portal','Open Thumbprint','btn soft')
   if(!applicant&&!preview&&core.cookie(req,'ncmguide')&&await viewer.guideEmail(email))output+=href('/allison','Open my brand guide','btn soft')
   output+=reports(rows,tab,preview,demo,q)

  }
  if(tab!=='billing'){
   output+=meetings.map(row=>sessionCard(preview?{...row,meeting:null}:row)).join('')
   if(access&&!meetings.length&&!preview&&!(tab==='home'&&list.some(r=>r.type==='advisory'&&r.payment?.status==='paid')))output+='<section class="hero"><small>Private booking</small><h2>Client session</h2><p>'+core.schedules(db).client.length+' min · Google Meet</p>'+href('/workspace?client=1','Request a time')+'</section>'
  }
  const shown=tab==='billing'?list.filter(r=>(!parent||r.id!==enrollment.id)&&(due(r)||r.payment)):
   list.filter(r=>!stripeOps.completed(r)&&(!r.payment||r.end>Date.now()&&r.meeting||r.payment.subscription&&r.partial))
  if(shown.length&&tab==='home'&&!applicant)output+='<h3>Services & requests</h3>'
  if(shown.length||tab==='billing')output+=shown.map(r=>card(r,preview,tab)).join('')||'<section><h2>No payments due</h2><p>Approved services and receipts will appear here.</p></section>'
  if(tab==='home'&&!follow&&!applications.length)for(const r of rows.filter(x=>x.application?.childId).slice(0,1)){
   if(r.application?.childId&&r.application.data)output+='<section class="application-card">'+responses(r,true)+'</section>'
  }
  if(tab==='billing'&&!preview)output+=help
 }
 return page(tab,output,preview,applicant?(tab==='home'?'Welcome'+(p.firstName?', '+p.firstName:''):'Profile'):tabs[tab],applicant,demo,applicant||rows.some(r=>r.application))
}
module.exports={records,open,failure,state,due}
