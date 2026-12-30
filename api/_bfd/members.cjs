'use strict'
const crypto=require('node:crypto')
const blob=require('@vercel/blob')
const core=require('./core.cjs')
const portal=require('./portal.cjs')
const path='/thumbprint/portal'
const billing='https://billing.stripe.com/p/login/7sYdR9bVAbI3crY3LWeEo00',configuration='bpc_1Us9AqEaQg9tvSSUDkcar4xS'
const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]))
const email=x=>String(x||'').toLowerCase().trim()
const uid=()=>crypto.randomBytes(20).toString('hex')
const when=x=>new Date(x*1000).toLocaleDateString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric'})
const field=(n,v)=>'<input type="hidden" name="'+n+'" value="'+esc(v)+'">'
const form=(action,b)=>'<form action="'+path+'" method="post">'+field('action',action)+b+'</form>'
const link=(href,label,cls='')=>'<a class="'+cls+'" href="'+esc(href)+'">'+esc(label)+'</a>'
const titles={home:'Home',billing:'Billing',activity:'Activity',support:'Support'}
const icons={home:'M3 10 12 3 21 10 V21 H15 V14 H9 V21 H3Z',billing:'M2 5H22V19H2Z M2 10H22 M6 15H9',activity:'M3 12a9 9 0 1 0 9-9 9 9 0 0 0-8 5 M3 3v6h6 M12 7v5l4 2',support:'M4 17V12a8 8 0 1 1 16 0v6a3 3 0 0 1-3 3h-4 M4 12h4v6H4Z M20 12h-4v6h4Z'}
const css=`
*{box-sizing:border-box}body{margin:0;background:#f5f6f3;color:#151914;font:16px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main,.dock{width:min(100%,640px);margin:auto}main{padding:20px 18px calc(114px + env(safe-area-inset-bottom))}header,.row,.line{display:flex;align-items:center;justify-content:space-between;gap:12px}header{margin:4px 0 28px}header b{font-size:20px;letter-spacing:-1.1px}header b:after{content:'';display:inline-block;width:9px;height:9px;background:#b3f248;margin-left:3px}h1,h2,p{margin:0}h1{font-size:32px;line-height:1.1;letter-spacing:-1.5px;margin:5px 0 22px}h2{font-size:18px;letter-spacing:-.55px;margin:2px 0 12px}small,p,time{display:block;color:#555f54;font-size:14px}p{margin:.5em 0 1em}a,button{color:#19351a;font:inherit;font-weight:600;text-underline-offset:4px}button,.btn{display:block;width:100%;padding:14px 16px;min-height:48px;background:#c1fa55;border:0;border-radius:16px;text-align:center;color:#141b11;cursor:pointer;text-decoration:none}.muted,.alt{background:#eef0ec}.quiet{color:#566055;font-size:14px;padding:10px 0;background:none}section,.hero{padding:20px;margin-bottom:16px;border-radius:23px;background:white;overflow-wrap:anywhere}.hero{background:#172018;color:white}.hero small,.hero time{color:#dbe3d6}.hero .line{border-color:#405040}.hero .line:first-child{padding-top:0}.hero strong{font-size:clamp(24px,6.8vw,36px);letter-spacing:-1.4px;font-weight:650;margin-left:auto}.hero .line:last-child strong{color:#c1fa55}.line{padding:15px 0;flex-wrap:wrap;border-top:1px solid #e6eae3;font-variant-numeric:tabular-nums}.line:first-child{border:none}.line:last-child{padding-bottom:0}.line>div{flex:1;min-width:110px}.line>span{text-align:right;font-weight:600}.line time{margin-top:3px}input,textarea,select{display:block;width:100%;font:inherit;padding:13px;background:#fff;border-radius:13px;border:1px solid #adb5a9;margin:7px 0 16px}input[inputmode=numeric]{font-size:23px;letter-spacing:.25em}label,summary{font-weight:600}summary{cursor:pointer;padding:12px 0}.pill{font-size:13px;background:#e4f8c7;padding:6px 11px;border-radius:99px}.note{padding:14px 16px;background:#e8f3d8;border-radius:16px}.danger{color:#a52c22;background:#fff2ed}nav{position:fixed;bottom:0;left:0;right:0;padding:7px 10px max(8px,env(safe-area-inset-bottom));background:#fffffff7;border-top:1px solid #e4e8e0}.dock{display:flex}.dock a{flex:1;font-size:12px;text-align:center;padding:7px 0;border-radius:16px;text-decoration:none;color:#62695f}.dock a[aria-current]{background:#c1fa55;color:#152012}svg{width:23px;height:23px;display:block;margin:0 auto 3px;fill:none;stroke:currentColor;stroke-width:1.85;stroke-linecap:round;stroke-linejoin:round}summary+p{margin-top:0}.label{font-weight:600;font-size:13px;letter-spacing:.04em}a:focus-visible,button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #518018}section form+form{margin-top:10px}details+details{border-top:1px solid #e6eae3}h2.row{flex-wrap:wrap}
`
function view(title,body,tab='',eyebrow='Member portal',guide=false){
 const skin=guide?portal.guideHead:'<style>'+css+'</style><link rel="stylesheet" href="/office/theme.css"><script src="/office/theme.js" data-portal="member"></script>'
 const nav=tab?'<nav><div class="dock">'+Object.keys(titles).map(k=>'<a href="'+path+'?tab='+k+'" '+(tab===k?'aria-current="page"':'')+'><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'+titles[k]+'</a>').join('')+'</div></nav>':''
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f5f6f3"><meta name="apple-mobile-web-app-capable" content="yes"><title>'+esc(title)+' | Neil Creative</title>'+skin+'</head><body'+(guide?' class="entry"':'')+'><main><header><b>Neil Creative</b><nc-theme></nc-theme>'+(tab?form('logout','<button class="quiet">Sign out</button>'):link('/thumbprint','Services'))+'</header><small class="label">'+esc(eyebrow)+'</small><h1>'+esc(title)+'</h1>'+body+'</main>'+nav+'</body></html>'
}
const login=(message='',guide=false)=>view('Sign in','<section><p>Enter your authorized Thumbprint email or the billing email used at checkout.</p>'+form('send','<label>Email address<input type="email" required maxlength="254" name="email" autocomplete="email"></label><button>Email me a code</button>')+'</section>'+message+link('/thumbprint','Choose a membership'),'','Member portal',guide)
const verify=(message='',guide=false)=>view('Check your email','<section><p>'+portal.codeNotice+'</p>'+message+form('verify','<label>Sign-in code<input name="code" required inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" maxlength="6" autofocus></label><button>Sign in</button>')+'</section>'+link(path,'Use another email or request a new code'),'','Member portal',guide)
const resendKey=()=>[process.env.NC_RESEND_API_KEY,process.env.RESEND_API_KEY,process.env.RESEND_KEY].find(k=>k?.trim().startsWith('re_'))?.trim()
async function mail(to,subject,body,deliveryKey,googleClient){
 const key=resendKey()
 if(key){
  const msg={from:'Neil Creative <hello@updates.neilcreative.com>',to:[to],reply_to:core.owner,subject,text:body}
  const headers={Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':deliveryKey||'membership/'+uid()}
  // Retry an uncertain delivery only with the same key to prevent duplicate email.
  for(let attempt=0;attempt<2;attempt++){
   try{
    const result=await fetch('https://api.resend.com/emails',{method:'POST',headers,body:JSON.stringify(msg),signal:AbortSignal.timeout(4500),redirect:'error'})
    if(result.ok&&(await result.json()).id)return
    if([400,401,403,422,429].includes(result.status)){
     console.warn('Portal email rejected',result.status)
     break
    }
   }catch{}
   if(attempt===1)throw Error('Delivery could not be confirmed')
  }
 }

 const g=googleClient===undefined?await core.google((await core.storage()).db):googleClient
 if(!g?.gmail)throw Error('Email unavailable')
 await g.mail(to,subject,body)
}
async function read(key){
 const f=await blob.get(key,{access:'private',useCache:false})
 if(!f)return null
 if(f.statusCode!==200||!f.blob.etag)throw Error('Storage unavailable')
 return {etag:f.blob.etag,data:await new Response(f.stream).json()}
}
async function save(key,data,old){
 const opts={access:'private',contentType:'application/json',addRandomSuffix:false,allowOverwrite:!!old}
 if(old){
  const current=await blob.head(key),norm=e=>e.replace(/^W\//,'').replaceAll('"','')
  if(norm(current.etag)!==norm(old.etag))return false
  opts.ifMatch=current.etag
 }
 try{await blob.put(key,JSON.stringify(data),opts);return true}catch(e){if(/Precondition|AlreadyExists/.test(e.name))return false;throw e}
}
const names={support:'Support',pause:'Request a pause',add:'Add services',cancel:'Cancel membership'}
const id=x=>typeof x==='string'?x:x?.id
function safe(u){try{if(['https://invoice.stripe.com','https://pay.stripe.com','https://billing.stripe.com'].includes(new URL(u).origin))return u}catch{}return null}
const entry=(name,value,caption='')=>'<div class="line"><div>'+esc(name)+'<small>'+esc(caption)+'</small></div><span>'+esc(value)+'</span></div>'
const labelInv=i=>'Invoice '+(i.number||'')
const subFor=i=>id(i.parent?.subscription_details?.subscription||i.subscription)
const endFor=s=>s?.current_period_end||s?.items?.data?.[0]?.current_period_end
async function history(stripe,r){
 const sub=id(r?.paid?.subscription)
 let plan=null,invoices=[],complete=false
 if(!sub||!r.paid||!r.session)return {invoices,complete}
 try{
  const s=await stripe.subscriptions.retrieve(sub)
  if(s.id===sub&&s.livemode&&s.metadata?.nc_scope===r.id)plan=s
 }catch{}
 try{
  let after
  for(let page=0;page<10;page++){
   const list=await stripe.invoices.list({subscription:sub,limit:100,...(after?{starting_after:after}:{})})
   invoices.push(...list.data.filter(i=>i.livemode&&subFor(i)===sub&&i.status!=='draft'&&i.currency==='usd'))
   if(!list.has_more){complete=true;break}
   after=list.data.at(-1)?.id
  }
 }catch{}
 return {plan,invoices,complete}
}
// The first payment is either an ordinary invoice on the 21st or a prepaid
// month followed by five renewals. Never shorten the initial six months.
function cutoff(plan,r){
 const period=endFor(plan)
 if(!period||!r?.q.cycle||!plan?.billing_cycle_anchor)return 0
 const d=new Date(plan.billing_cycle_anchor*1000)
 const first=Number(r.q.cycle.anchor)
 if(!Number.isFinite(first)||Math.abs(plan.billing_cycle_anchor-first)>32*86400)return 0
 const prepaid=Math.abs(first-plan.billing_cycle_anchor)<86400
 d.setUTCMonth(d.getUTCMonth()+(r.consent.minMonths||6)-(prepaid?1:0))
 const minimum=Math.round(d.getTime()/1000)
 if(Math.abs(minimum-Date.parse(r.q.cycle.standardDate+' 14:00 UTC')/1000)>86400)return 0
 return Math.max(period,minimum)
}
function sessionCookie(lock,key,name,value,ttl){
  const raw=value?lock(Buffer.from(JSON.stringify({...value,exp:Date.now()+ttl*1000})),key).toString('base64url'):''
  return '__Host-ncm'+name+'='+raw+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+ttl
 }
function switchAccount(res,lock,secret,a){
 const key=crypto.createHmac('sha256',secret).update('member:sessions').digest()
 const identity={a,at:Date.now(),token:uid(),from:'/workspace'}
 const set=(name,value,ttl)=>sessionCookie(lock,key,name,value,ttl)
 res.setHeader('Set-Cookie',[set('otp',null,0),set('guide',null,0),set('id',identity,28800)])
}
async function member(req,res,ctx){
 const {q,body,send,go,orderStore,refresh,client,lock,unlock,secret,money,settings}=ctx
 const action=body.action||'',now=Date.now(),sec=Math.floor(now/1000)
 const hash=v=>crypto.createHmac('sha256',secret).update('member:'+v).digest('hex')
 const key=Buffer.from(hash('sessions'),'hex')
 const set=(name,value,ttl)=>sessionCookie(lock,key,name,value,ttl)
 function get(name){
  try{const v=JSON.parse(unlock(Buffer.from(core.cookie(req,'ncm'+name),'base64url'),key));if(v.exp>now)return v}catch{}
  return {}
 }
 const back=(tab='home')=>go(path+'?tab='+tab)
 const warning=t=>'<p role="alert" class="note">'+esc(t)+'</p>'
 const {destination=''}=ctx
 const {production,viewer,guideEmail,directory}=require('./viewer.cjs')
 const hub=destination==='hub'
 const guide=destination==='allison'
 const phase=guide&&/^phase-[123]$/.test(q.page||'')?'/'+q.page:''
 const route=guide?'/allison'+phase+'?signin=email':destination?'/thumbprint?signin=owner':path
 const target=guide?'/allison'+phase:'/thumbprint?preview=1'
 if(destination&&!production())return send(view('Sign in','Email access is available on the live site.'),403)
 const screen=(render,message)=>{
  const html=render(message,guide)
  if(!destination)return html
  return html.replaceAll('action="'+path+'"','action="'+route+'"').replace('href="'+path+'"','href="'+route+'"')
    .replace('Enter your authorized Thumbprint email or the billing email used at checkout.',guide?'Enter the email associated with this private guide.':'Enter your Neil Creative owner email to preview this portal.')
    .replace('Member portal',guide?'Private brand guide':'View as Client')
    .replace(link('/thumbprint','Choose a membership'),link(guide?'/allison':'/thumbprint','Use an access code'))
    .replace(link('/thumbprint','Services'),link(guide?'/allison':'/thumbprint','Back'))
 }
 const signIn=message=>hub?portal.screen('email',message):screen(login,message)
 const signup=hub&&portal.origin(req)===portal.app&&(action==='send'?body.registration==='bfd':action==='verify'&&get('otp').signup===true)
 const challenge=message=>hub?portal.screen('verify',message,signup):screen(verify,message)
 const store=destination&&!hub?{rows:[]}:await orderStore()
 const team=require('./viewer.cjs').thumbprintEmails()
 const shared=a=>!destination&&team.has(a)
 const byEmail=a=>store.rows.filter(r=>a&&r.consent?.accepted&&email(r.consent.billing)===a)
 const codeKey=a=>'neil-private/member-auth/'+hash('email:'+a)+'.json'
 // Choose the destination on the server. Only a verified code can trigger navigation.
 const destinationFor=async a=>{
  if(!a)return null
  if(a===core.owner)return '/admin'
  if(await guideEmail(a))return '/allison'
  if(team.has(a)||byEmail(a).length)return path
  const workspace=require('./workspace.cjs')
  const db=(await core.storage()).db
  return workspace.records(db,a).length||core.sessionAccess(db,a)?'/workspace':null
 }
 const eligible=async a=>hub?!!(await destinationFor(a)):a===core.owner||(guide?guideEmail(a):shared(a)||byEmail(a).length>0)
 if(action==='leaveGuide'){
  res.setHeader('Set-Cookie',[set('guide',null,0),set('otp',null,0)]);return go('/allison')
 }
 if(action==='logout'){
  res.setHeader('Set-Cookie',[set('id',null,0),set('otp',null,0),set('guide',null,0),'__Host-nctpr=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0','allison_access=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0']);return go(hub?'/login':path)
 }
 if(action==='send'){
  const a=email(body.email),nonce=uid()
  if(!/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(a)||a.length>254)return send(signIn(warning('Enter a valid email address.')),400)
  if(signup){
   try{
    await require('./onboarding.cjs').register({...body,email:a},req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||'unknown')
   }catch(e){
    const message=e.status===429?'Please wait before trying again.':'We couldn’t confirm your signup. Check your details and try again.'
    return send(signIn(warning(message)+'<a class="text" href="/brand-for-demand/onboarding">Return to signup</a>'),e.safe?e.status:503)
   }
  }
  if(await eligible(a)){
   const k=codeKey(a),old=await read(k),recent=(old?.data.recent||[]).filter(t=>t>now-3600000)
   if(recent.length<5&&!(recent.at(-1)>now-60000)){
    const code=String(crypto.randomInt(100000,1000000))
    const state={digest:hash(nonce+code),recent:[...recent,now],nonce,until:now+600000,attempts:0}
    if(await save(k,state,old)){
     try{await mail(a,'Neil Creative sign-in code','Your Neil Creative sign-in code is '+code+'.\n\nIt expires in 10 minutes and works once. Enter it only on '+new URL(portal.origin(req)).hostname+'. If you did not request it, you can ignore this email.')}
     catch{return send(signIn(warning('Code delivery is unavailable. Please contact Neil Creative.')),503)}
    }
   }else if(get('otp').a===a&&get('otp').destination===destination)return send(challenge())
  }
  res.setHeader('Set-Cookie',set('otp',{a,nonce,destination,signup},600))
  return send(challenge())
 }
 if(action==='verify'){
  const {a,nonce,destination:issuedFor=''}=get('otp')
  const fail=()=>send(challenge(warning('That code is invalid or expired. Check the latest email.')),401)
  if(issuedFor!==destination||!a||!nonce||!/^\d{6}$/.test(body.code)||!await eligible(a))return fail()
  const k=codeKey(a),old=await read(k),v=old?.data
  if(!v||v.nonce!==nonce||v.until<=now||v.attempts>=5||v.used)return fail()
  v.attempts++
  const ok=crypto.timingSafeEqual(Buffer.from(v.digest),Buffer.from(hash(nonce+body.code)))
  if(ok){v.used=true;delete v.digest}
  if(!await save(k,v,old)||!ok)return fail()
  if(hub){
   let next=await destinationFor(a)
   if(!next)return fail()
   const identity={a,at:now,token:uid(),from:next}
   const isGuide=next==='/allison'
   if(isGuide||next===path){
    try{
     const db=(await core.storage()).db
     if(require('./workspace.cjs').records(db,a).length||core.sessionAccess(db,a))next='/workspace'
    }catch{}
   }
   // Only the code-verified identity can select a saved application.
   if(signup&&next==='/workspace'){
    const db=(await core.storage()).db
    const lead=require('./workspace.cjs').records(db,a).find(r=>r.application?.state==='draft')
    if(lead)next='/brand-for-demand/onboarding?draft='+encodeURIComponent(lead.id)
   }
   // Set only the verified identity here. Each area checks its own access list.
   res.setHeader('Set-Cookie',[set('otp',null,0),set('guide',isGuide?identity:null,isGuide?28800:0),
    set('id',isGuide?null:identity,isGuide?0:28800),
    '__Host-nctpr=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0','allison_access=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0'])
   return go(next)
  }
  res.setHeader('Set-Cookie',[set('otp',null,0),set(guide&&a!==core.owner?'guide':'id',{a,at:now,token:uid()},28800)])
  if(destination)return go(target)
  if(a===core.owner)return go(directory)
  return back()
 }
 if(destination)return send(signIn())
 const role=q.preview==='1'?await viewer(req,secret,unlock):null
 if(q.preview==='1'&&!role)return send(signIn())
 const preview=!!role
 if(preview&&action)return send(warning('This preview is read-only.'),403)
 const user=preview?{a:core.owner,at:now}:get('id'),a=user.a
 if(!a)return send(signIn())
 // Only the client-specific Thumbprint order store is available here.
 const stripe=client(),orders=preview?store.rows.filter(o=>o.paid&&o.consent?.accepted):
  shared(a)?store.rows.filter(o=>o.consent?.accepted&&(o.paid||team.has(email(o.consent.billing)))):byEmail(a)
 const owner=a===core.owner
 if(!orders.length&&!owner&&!shared(a))return send(signIn())
 const unverified=orders.filter(o=>!o.paid&&o.session).slice(0,3)
 let syncing=false
 for(const o of unverified){try{await refresh(o,store,stripe)}catch{syncing=true}}
 const paid=orders.filter(o=>o.paid)
 const selected=paid.find(o=>o.id===(body.id||q.order||user.order))
 const r=selected||paid[0]||orders[0]
 if(!preview&&selected&&user.order!==selected.id&&!action)res.setHeader('Set-Cookie',set('id',{...user,order:selected.id},Math.max(1,Math.floor((user.exp-now)/1000))))
 const tab=Object.hasOwn(titles,q.tab)?q.tab:'home'
 const {invoices,complete,plan}=await history(stripe,r)
 const title=settings.client
 const more=preview?'&preview=1'+(r?'&order='+encodeURIComponent(r.id):''):''
 const accessNote=owner&&team.size?'<p>Thumbprint portal access · '+team.size+' authorized team email'+(team.size===1?'':'s')+'</p>':''
 const menu=owner?'<section><h2>View as Client</h2>'+accessNote+link('/allison?preview=1','Allison','btn alt')+link('/thumbprint?preview=1','Thumbprint services','btn alt')+(preview?'':link(directory,'Thumbprint membership','btn alt'))+'</section>':''
 const account=(content,name=titles[tab])=>{
  let html=view(name,(preview?'<p class="note">Client preview · Read only</p>':'')+(tab==='home'?menu:'')+content,tab,title)
  if(preview){
   html=html.replace(/(href="[^"]+\?tab=[a-z]+)"/g,'$1'+more+'"')
   if(role==='admin')html=html.replace(form('logout','<button class="quiet">Sign out</button>'),link('/admin#clients','Back to admin'))
  }
  return send(html)
 }
 const token=hash(user.token+':'+(r?.id||''))
 const button=(name,b)=>form(name,field('token',token)+field('id',r?.id||'')+b)
 const active=!!r?.paid&&(!plan||!['canceled','incomplete_expired'].includes(plan.status))
 const end=cutoff(plan,r)
 const actions=r?.requests||[]
 const cancellation=actions.find(v=>v.kind==='cancel')
 const card=button('card','<button class="alt">Update payment method</button>')
 if(action){
  if(!user.token||body.token!==token||body.id!==r?.id||!r?.paid)return back()
  if(action==='card'){
   if(plan?.customer){
    try{
     const s=await stripe.billingPortal.sessions.create({customer:id(plan.customer),configuration,return_url:portal.origin(req)+path+'?tab=billing',flow_data:{type:'payment_method_update',after_completion:{type:'redirect',redirect:{return_url:portal.origin(req)+path+'?tab=billing'}}}})
     if(safe(s.url)&&new URL(s.url).hostname==='billing.stripe.com')return go(s.url)
    }catch{}
   }
   return go(billing)
  }
  const kind=body.kind
  if(action!=='request'||!Object.hasOwn(names,kind)||!active&&kind!=='support')return back()
  const message=String(body.message||'').trim().slice(0,1200)
  if((kind==='cancel'&&(!body.confirm||cancellation||plan?.cancel_at||plan?.cancel_at_period_end))||(kind!=='cancel'&&!message))return back('support')
  if(actions.filter(v=>v.at>now-3600000).length>=8||actions.some(v=>v.kind===kind&&v.at>now-30000))return back('activity')
  const item={id:uid(),kind,at:now,message:kind==='cancel'?'Cancel at the end of the paid term.':message,status:kind==='cancel'?'Cancellation notice received':'Received'}
  r.requests=[item,...actions];await store.save()
  if(kind==='cancel'&&end>sec&&plan.status!=='past_due'){
   try{
    const result=await stripe.subscriptions.update(plan.id,end===endFor(plan)?{cancel_at_period_end:true}:{cancel_at:end,proration_behavior:'none'},{idempotencyKey:'nc-end-'+item.id})
    if(result.cancel_at===end||result.cancel_at_period_end&&end===endFor(plan)){item.status='Cancellation scheduled';item.until=end}
   }catch{}
  }
  try{
   await mail(core.owner,'Member portal | '+names[kind],[a,names[kind],item.message,item.status,item.until?'Billing stops '+when(item.until):kind==='cancel'?'Action required. Schedule the end of billing under the agreed term.':'Review and reply to the member before changing the plan.',core.site+'/thumbprint/manage?order='+r.id].join('\n\n'))
   item.notified=true
  }catch{item.notified=false}
  await store.save()
  return back('activity')
 }
 const paidInvoices=invoices.filter(i=>i.status==='paid'&&i.amount_paid>0).sort((x,y)=>(y.status_transitions?.paid_at||y.created)-(x.status_transitions?.paid_at||x.created))
 const first=r?.paid,price=r?.q
 const last=paidInvoices[0],latest=last?(last.status_transitions?.paid_at||last.created):first?Math.floor(first.at/1000):0
 const next=endFor(plan)||price?.cycle?.anchor,stop=plan?.cancel_at||cancellation?.until
 const isDue=active&&!plan?.pause_collection&&plan?.status!=='paused'&&next>sec&&!(plan?.cancel_at_period_end||stop&&stop<=next)
 const cutoffDate=Date.parse(price?.cycle?.standardDate+' 14:00 UTC')/1000
 let amount=isDue?(next>=cutoffDate-86400?price.standard:price.monthly):null
 let exact=false
 if(isDue&&plan&&tab==='home')try{
  const inv=await stripe.invoices.createPreview({subscription:plan.id})
  if(inv.currency==='usd'&&Number.isSafeInteger(inv.amount_due)&&inv.amount_due>=0){amount=inv.amount_due;exact=true}
 }catch{}
 const fallback=link(billing,'Open Stripe billing','btn alt')
 let capability=''
 if(!preview&&owner&&!r&&tab==='billing'){
  const check=async fn=>{try{await fn();return 'Connected'}catch{return 'Unavailable'}}
  const [subs,inv,portal]=await Promise.all([check(()=>stripe.subscriptions.list({limit:1})),check(()=>stripe.invoices.list({limit:1})),check(()=>stripe.billingPortal.configurations.retrieve(configuration))])
  capability='<section><h2>Connection check</h2>'+entry('Subscriptions',subs)+entry('Invoices',inv)+entry('Billing portal API',portal)+entry('Email delivery',resendKey()?'Resend configured':'Gmail')+fallback+'</section>'
 }
 const empty=shared(a)&&!orders.length?'Choose services to review your plan and start your membership.':preview?'No paid membership yet.':owner&&!r?'Owner preview. No client data is shown.':syncing?'Payment confirmation is pending.':'Your membership starts after your first payment.'
 const status=!first?'Not enrolled':!active?'Ended':plan?.status==='past_due'?'Past due':plan?.pause_collection||plan?.status==='paused'?'Paused':stop||plan?.cancel_at_period_end?'Ending':plan?'Active':'Enrolled'
 const homeLink=link(preview?'/thumbprint?preview=1':'/thumbprint',shared(a)&&!first?'Choose services':'Return to services','btn')
 if(tab==='home'){
  const part=(n,d,v)=>'<div class="line"><div><small>'+n+'</small><time>'+esc(d)+'</time></div><strong>'+esc(v)+'</strong></div>'
  const hero='<div class="hero">'+part(last||!first||complete?'Last payment':'Last verified payment',latest?when(latest):'No payments yet',latest?money(last?.amount_paid??first.amount):'—')+part(exact||!isDue?'Next payment':'Next scheduled payment',isDue?when(next):!first||!active||stop||plan?.cancel_at_period_end?'None scheduled':'Check Stripe billing',amount==null?'—':money(amount))+'</div>'
  const options=paid.length>1?'<section><h2>Memberships</h2>'+paid.map(o=>link(path+'?order='+o.id+(preview?'&preview=1':''),'Plan '+o.id.slice(0,8),'btn alt')).join('')+'</section>':''
  const heading='<h2 class="row">Monthly membership <span class="pill">'+status+'</span></h2>'
  const services=price?price.lines.map(l=>'<details><summary>'+esc(l.name)+'</summary><p>'+esc(l.work)+'</p></details>').join(''):''
  const notice=(!first?warning(empty):!plan?'<p>Showing the original plan. '+(preview?'':link(billing,'Check current billing on Stripe'))+'</p>':'')+(stop?warning('Automatic billing ends '+when(stop)+'. Coverage continues through the last paid service month.'):cancellation?warning('Your cancellation notice is on file. We’ll confirm your final service date.'):'')
  const summary=price?'<p>Standard rate '+money(price.standard)+'/month.'+(price.discount&&price.cycle?' First six months at '+money(price.monthly)+'/month. Standard billing from '+esc(price.cycle.standardDate)+'.':'')+' Payments on the 21st cover the following month.</p>':''
  return account(hero+notice+options+'<section>'+heading+summary+services+'</section>'+(active?link(path+'?tab=support','Manage membership','btn'):!first?homeLink:'')+'<p>'+link('/thumbprint/terms','Membership terms')+'</p>','Your membership')
 }
 if(tab==='billing'){
  const invoiceRows=invoices.map(i=>'<div class="line"><div>'+(!preview&&safe(i.hosted_invoice_url)?link(safe(i.hosted_invoice_url),labelInv(i)):esc(labelInv(i)))+'<small>'+when(i.created)+' · '+esc(i.status)+'</small></div><span>'+money(i.total)+'</span></div>').join('')
  const tx=paidInvoices.map(i=>entry('Payment received',money(i.amount_paid),when(i.status_transitions?.paid_at||i.created))).join('')||(first?entry('First payment',money(first.amount),when(first.at/1000)):'')
  return account(capability+(first&&!preview?'<section>'+card+'<p>Your card stays with Stripe. You may need to verify your billing email again.</p></section>':'')+'<section><h2>Transactions</h2>'+(tx||'<p>No payments yet.</p>')+'</section><section><h2>Invoices</h2>'+invoiceRows+(!complete&&first&&preview?'<p>Invoice history is incomplete.</p>':!complete&&first?'<p>View your full billing history securely on Stripe.</p>':!invoiceRows?'<p>No invoices yet.</p>':'')+(first&&!preview?fallback:'')+'</section>')
 }
 if(tab==='activity'){
  const events=actions.map(v=>[v.at,names[v.kind],v.status+(v.notified===false?' · Saved, but notification failed. Please contact support.':'')])
  if(first)events.push([first.at,'Membership payment received',money(first.amount)])
  if(r?.consent)events.push([Date.parse(r.consent.at),'Terms accepted','Automatic payments authorized'])
  for(const i of invoices)if(i.id!==paidInvoices.at(-1)?.id||i.status!=='paid')events.push([(i.status_transitions?.paid_at||i.created)*1000,labelInv(i),i.status+' · '+money(i.total)])
  if(!preview)events.push([user.at,'Signed in','Email verified'])
  return account('<section>'+events.sort((x,y)=>y[0]-x[0]).slice(0,30).map(([at,name,v])=>entry(name,'',when(at/1000)+' · '+v)).join('')+'</section>')
 }
 if(preview)return account('<section><h2>Support</h2><p>Members can request service changes, ask for a pause or contact support. These actions are disabled in preview.</p></section>')
 const request=(kind,prompt,tip)=>'<details><summary>'+names[kind]+'</summary><p>'+tip+'</p>'+button('request',field('kind',kind)+'<label>'+prompt+'<textarea name="message" rows="3" required maxlength="1200"></textarea></label><button>Send request</button>')+'</details>'
 const cancel=stop||cancellation||plan?.cancel_at_period_end?'<p>Cancellation is on file. See Activity for details.</p>':'<details><summary>Cancel membership</summary><p>All six initial payments remain due. Billing ends '+(end?'on '+when(end):'after the minimum term or current paid period, whichever is later')+'. Your last paid month stays covered. This ends all services including hosting. Arrange migration before coverage ends.</p>'+button('request',field('kind','cancel')+'<label><input type="checkbox" name="confirm" value="yes" required style="width:20px;display:inline;vertical-align:middle;margin-right:8px">I want to end this membership.</label><button class="danger">Confirm cancellation</button>')+'</details>'
 return account((active?'<section><h2>Manage membership</h2>'+request('add','Which services would you like to add?','You’ll review and approve the new price before billing changes.')+request('pause','When would you like to pause and resume?','Billing continues until Neil Creative approves your request.')+cancel+'</section>':'')+'<section><h2>Contact Neil Creative</h2>'+(first?request('support','How can we help?','We’ll reply to your billing email. Please leave out payment details.'):'')+link('mailto:'+core.owner,'Email support','btn alt')+'</section>')
}
module.exports={member,cutoff,history,configuration,mail,read,save,switchAccount}
