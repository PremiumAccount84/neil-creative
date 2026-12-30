'use strict'
const core=require('./core.cjs')
const {strip,guideRecord}=require('./viewer.cjs')
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const addr=v=>String(v||'').trim().toLowerCase()
const app='/allison'
const tabs=[
 ['home','Home','M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'],
 ['billing','Billing','M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM2 10h20M6 15h4'],
 ['history','Transaction History','M3.5 11a8.6 8.6 0 1 1 2.1 7M3.5 5.5V11H9m3-4v5l3.5 2'],
 ['profile','Profile Details','M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4.5 21v-1a6 6 0 0 1 6-6h3a6 6 0 0 1 6 6v1Z']
]
const start='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#eae2d2">'
const {guideHead}=require('./portal.cjs')
function shell(role,tab){
 const preview=role==='owner'||role==='admin'
 const titlebar=preview?'<header class="preview">'+strip(role,'/thumbprint/portal?preview=1','Portals').replace('</span>', '</span><nc-theme></nc-theme>')+'</header>':'<div class="reader"><b>Neil Creative</b><nc-theme></nc-theme><form action="/allison?logout=1" method="post"><button>Sign out</button></form></div>'
 const selected=tabs.find(t=>t[0]===tab)?.[0]||'home'
 const route=key=>app+'?reader=1&tab='+key+(key==='home'?'#contents':'')
 const nav=tabs.map(([key,title,d])=>`<a data-tab="${key}" href="${escape(route(key))}" target="guide" ${key===selected?'aria-current="page"':''}><i><svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="${d}"/></svg></i><span>${title}</span></a>`).join('')
 return start+'<title>Private guide · Neil Creative</title>'+guideHead+'</head><body class="shell">'+titlebar+
  '<iframe name="guide" title="Private brand guide" '+(preview?'sandbox="allow-scripts allow-same-origin"':'')+'></iframe><footer><nav aria-label="Client portal">'+nav+'</nav></footer>'+ `
<script>
const frame=document.querySelector('iframe'),links=[...document.querySelectorAll('nav a')]
function mark(tab){
 for(const link of links){
  if(link.dataset.tab===tab)link.setAttribute('aria-current','page')
  else link.removeAttribute('aria-current')
 }
}
function sync(){
 const loc=frame.contentWindow.location
 if(loc.pathname!=='/allison')return
 if(frame.contentDocument.querySelector('#email')){
  location.replace('/allison')
  return
 }
 const key=new URLSearchParams(loc.search).get('tab')
 mark(key==='profile'||key==='history'?key:loc.hash==='#phase-3'||loc.hash==='#payment'||key==='billing'||key==='zelle'?'billing':'home')
}
function openPhase(){
 const hash=location.hash
 if(/^#phase-[123]$/.test(hash))frame.src='/allison?reader=1&tab=home'+hash
 else frame.src=document.querySelector('nav a[aria-current]').href
}
frame.addEventListener('load',()=>{frame.contentWindow.addEventListener('hashchange',sync);sync()})
window.addEventListener('hashchange',openPhase)
openPhase()
</script></body></html>`
}
function bill(html){
 // Keep the signed invoice and its payment instructions in the original guide.
 return html.replace('</head>','<style>.book.b3>.tools,.book.b3>.panel:not(#pricing):not(#payment),#pricing .folio{display:none!important}</style></head>')
}
function documentPage(title,body){
 return start+'<title>'+escape(title)+'</title>'+guideHead+'</head><body class="account"><main><small>Neil Creative</small><h1>'+escape(title)+'</h1>'+body+'</main></body></html>'
}
const contact=()=>'<a class="cta" href="mailto:'+escape(core.owner)+'">Contact Neil Creative</a>'
function history(db,email){
 const seen=new Set(),payments=[...coaching.current(db,email).payments]
 for(const person of db.people||[]){
  if(addr(person.email)!==email)continue
  for(const item of person.items||[]){
   if(addr(item.email)!==email)continue
   const payment=item.payment
   const ref=payment?.paymentIntent||payment?.sessionId||item.id
   if(!ref||payment?.status!=='paid'||payment.currency!=='usd'||seen.has(ref)||!Number.isSafeInteger(payment.amount)||payment.amount<=0||!Number.isFinite(payment.at)||!Number.isFinite(new Date(payment.at).getTime()))continue
   payments.push({label:item.product?.name||'Payment',amount:payment.amount,at:payment.at})
   seen.add(ref)
  }
 }
 const format=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
 const date=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'America/New_York'})
 const rows=payments.sort((a,b)=>b.at-a.at).map(x=>'<div class="row"><div><b>'+escape(x.label)+(x.channel?' · '+escape(x.channel):'')+'</b><time>'+date.format(x.at)+'</time></div><div><b>'+format.format(x.amount/100)+'</b><span class="paid">Paid</span></div></div>').join('')
 return '<article>'+(rows||'<p>No payments recorded here yet.</p>')+'</article><p>Zelle payments appear after Neil Creative confirms receipt.</p>'+contact()
}
async function account(tab,role){
 const title=tab==='profile'?'Profile Details':'Transaction History'
 if(role==='code')return documentPage(title,'<article><p>Verify your email to see your private account details.</p></article><a class="cta" target="_top" href="/allison?signin=email">Sign in with email</a>')
 try{
  const row=await guideRecord()
  if(!row)throw Error()
  const email=addr(row.email)
  let db
  try{db=(await core.storage()).db}catch{}
  if(tab==='history'){
   if(!db)throw Error()
   return documentPage(title,history(db,email))
  }
  const contactInfo=db?.officeContacts?.find(c=>addr(c.ref)===email)
  const fields=[['Name',row.name],['Email',email],['Company',contactInfo?.company??row.company],['Phone',contactInfo?.phone],['Service',row.area]]
  const info=fields.filter(([,v])=>v).map(([label,v])=>'<div><dt>'+label+'</dt><dd>'+escape(v)+'</dd></div>').join('')
  return documentPage(title,'<dl>'+info+'</dl><p>Need to update your information?</p>'+contact())
 }catch{
  return documentPage(title,'<article><p>We couldn’t load this information. Select this tab again to retry.</p></article>'+contact())
 }
}
const coaching=require('./coaching.cjs')
const checking=()=>documentPage('Billing','<article><p>We’re checking your payment. Please don’t pay again. Reopen Billing in a moment.</p></article>'+contact())
const btn=(title,action,consent='')=>'<form action="/allison?coach='+action+'" method="post" target="_top">'+consent+'<button class="primary">'+title+'</button></form>'
async function billing(role){
 const preview=['admin','owner'].includes(role)
 try{
  const row=await guideRecord(),store=await core.storage()
  let r=coaching.current(store.db,row.email)
  if(r.session&&!r.paid){
   try{
    const session=await coaching.stripe().checkout.sessions.retrieve(r.session)
    if(session.status!=='open')await coaching.settle(store,session)
    r=coaching.current(store.db,row.email)
    if(!r.paid&&r.session&&session.status!=='open')return checking()
   }catch{return checking()}
  }
  const price=coaching.money(r.amount||await coaching.amount(coaching.stripe()))
  if(r.paid==='Zelle')return documentPage('Billing','<article><p class="paid">Paid via Zelle · '+coaching.date(r.payments[0].at)+'</p><h2>Phase III</h2><p class="sum">'+price+'</p><p>One-time payment received. No subscription or renewal.</p></article>'+contact())
  if(r.paid==='Stripe'){
   const status=r.ended?'Ended':r.ending?'Cancellation scheduled':r.failedAt?'Payment needs attention':'Enrolled'
   const note=r.ended?'Automatic payments have ended.':r.ending?'Your plan ends '+(r.until?coaching.date(r.until):'at the end of this billing period')+'.':'Your first payment covered Phase III. Check Stripe for your next payment date or cancel before renewal.'
   return documentPage('Billing','<article><p class="paid">Phase III paid</p><h2>Monthly coaching</h2><p class="sum">'+price+' <em>/ month</em></p><b>'+status+'</b><p>'+note+'</p>'+(preview?'<p>Read-only preview</p>':role==='reader'?btn('Manage billing in Stripe','manage'):'<a href="/allison?signin=email" target="_top">Verify your email to manage billing</a>')+'</article>')
  }
  const terms='I authorize Neil Creative to charge '+price+' today for Phase III and '+price+' each month until I cancel. I can cancel in Billing before my next renewal. Access continues through the paid month.'
  const consent='<label class="accept"><input type="checkbox" name="accept" value="monthly-v1" required><span>'+terms+'</span></label>'
  const action=preview?'<p class="terms">'+terms+'</p><button class="primary" disabled>Checkout disabled in preview</button>':role==='reader'?btn(r.session?'Resume Stripe checkout':'Continue to Stripe','enroll',consent):'<a class="cta" target="_top" href="/allison?signin=email">Verify your email to enroll</a>'
  // An interrupted Stripe request can have an attempt but no session ID yet.
  // Retrying uses the same checkout. Never offer a second payment channel then.
  const pending=r.session||r.attempt
  const intro=pending?'Your Stripe checkout is in progress. Use the same checkout to continue.':'Choose one way to pay for Phase III. If you already sent Zelle, wait for confirmation.'
  const monthly='<article><p class="paid">Monthly membership</p><h2>Coaching</h2><p class="sum">'+price+' <em>/ month</em></p><p>Four weekly sessions in Phase III. Your first payment covers the invoice. Month to month, with no minimum term.</p>'+action+'<p class="hint">Credit card or Apple Pay on eligible devices</p></article>'
  const zelle=pending?'<p>Wait for Stripe checkout to expire before using Zelle.</p>':'<article><p class="paid">One-time payment</p><h2>Zelle</h2><p>'+price+' for Phase III only. No automatic renewal.</p><a class="cta" href="/allison?reader=1&amp;tab=zelle#phase-3">View invoice and Zelle details →</a></article>'
  return documentPage('Billing','<p>'+intro+'</p>'+monthly+zelle)
 }catch{return documentPage('Billing','<article><p>We couldn’t verify the billing details. Please contact Neil Creative before paying.</p></article>'+contact())}
}
async function decorate(html,role,tab){
 let paid='',hold=false
 try{
  const row=await guideRecord()
  const r=coaching.current((await core.storage()).db,row.email)
  paid=r.paid||'';hold=!!r.attempt&&!paid
 }catch{hold=true}
 if(tab==='zelle'&&!paid&&!hold)return bill(html)
 if(tab==='zelle')return billing(role)
 const script=`<script>
 (()=>{
  const paid=${!!paid},hold=${hold}
  const bill='/allison?reader=1&tab=billing'
  const cta=document.getElementById('payment-open')
  if(cta){
   const link=cta.cloneNode(false);link.removeAttribute('id');link.href=bill
   link.textContent=paid?'View billing':hold?'Check payment status':'Choose payment method'
   cta.replaceWith(link)
  }
  const go=a=>a.addEventListener('click',e=>{e.stopImmediatePropagation();e.preventDefault();location.assign(bill)},true)
  for(const a of document.querySelectorAll('a[href="#phase-3"]')){
   if(/view invoice|action needed|^invoice$/i.test(a.textContent.trim())){
    if(paid&&/view invoice/i.test(a.textContent))a.remove()
    else go(a)
   }
  }
  if(paid||hold){
   document.getElementById('payment')?.remove()
   const status=paid?'Payment received':'Checking payment'
   const panel=document.getElementById('pricing')
   const set=(sel,text)=>{const el=panel?.querySelector(sel);if(el)el.textContent=text}
   set('.eyebrow', 'Phase III · '+status)
   set('.bill-due',paid?'Your four weekly sessions are covered.':'Check Billing before making a payment.')
   const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
   let n
   while(n=walk.nextNode()){
    if(n.parentElement.closest('script,style'))continue
    n.nodeValue=n.nodeValue.replace(/payment required|action needed/ig,status).replace(/pay the invoice to start your four weeks of coaching\.?/ig,paid?'Your four weeks of coaching are covered.':'Check Billing for payment status.').replace(/pay your invoice to start phase iii\.?/ig,status)
   }
  }
 })()
 </script>`
 return html.replace(/<\/body>/i,()=>script+'</body>')
}

module.exports={shell,billing,decorate,account,documentPage}
