
(async()=>{
 'use strict';
 const params=new URLSearchParams(location.search),admin=location.pathname.endsWith('/admin')||location.pathname.startsWith('/admin/'),invite=location.hash.match(/^#interview\/([0-9a-f]{32})\/([0-9a-f]{64})$/);
 const sections={pipeline:'requests',calendar:'calendar',contacts:'clients',settings:'settings'};
 if(admin){document.documentElement.classList.add('nc');document.title='Admin · Neil Creative'}
 const endpoint='/api/bfd',home='/brand-for-demand',bookURL=home+'/book';
 const reviewMode=!admin&&!invite&&params.has('review');
 const base=document.querySelector('#main');
 function landing(heading,message,link=home,cta='Back to Brand for Demand'){
   base.innerHTML=`<section class="guest-area"><div class="guest-card"><span class="adv-kicker">Brand for Demand</span><h2>${heading}</h2><p>${message}</p><a class="primary adv-link" href="${link}">${cta}</a></div></section>`;
 }
 async function api(data,since=null){
   const response=await fetch(endpoint+(!data?(admin?'?admin=1'+(since===null?'':'&since='+encodeURIComponent(since)):reviewMode?'?review=1':''):''),{cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
   const result=await response.json();
   if(!response.ok&&!result.login)throw new Error(result.error||'Please refresh and try again.');
   return result;
 }
 const invitation=invite?{id:invite[1],token:invite[2]}:null;
 if(!admin&&!invite&&!reviewMode&&params.get('return')==='checkout')return landing('Thank you','Check your portal for payment confirmation.','https://app.neilcreative.com/workspace','Open portal');
 let initial;
 try{
   initial=await api(!admin&&invite?{action:'invitation',...invitation}:null);
 }catch{return landing('Unable to open this page',invite?'Your invitation may have already been used. Please contact Christian.':'Please try again or join the waitlist on the main page.')}
 if(admin&&initial.login){
   if(initial.configured)return landing('Advisor sign-in','Use your Neil Creative Google account to manage requests and availability.',endpoint+'?login=1','Continue with Google');
   return landing('Advisor setup','Google sign-in is pending. Client records are private and the waitlist is open.');
 }
 if(!admin&&!invite&&(reviewMode||initial.apply))return location.replace(home+'/onboarding'+(reviewMode?'?review=1':''));
 if(!admin&&!invite&&!initial.open)return landing('Join the waitlist','We’ll email you when booking opens. Choose your service on the main page.',home+'#services','View services');
 if(!admin&&invite)initial={...initial,products:[initial.product]};
 const REVIEW={now:initial.now,grid:initial.grid};
 let busy=false;


const S=Schedule, $=s=>document.querySelector(s), main=$('#main'), modal=$('#modal');
const paths={
 card:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
 wallet:'<path d="M3 9V6l13-3v4M3 8h17v12H3zM20 12h-5v4h5"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h.3m3.7 0h.3m3.7 0h.3M8 17.5h.3m3.7 0h.3"/>',
 file:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6M8 13h8m-8 4h6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 video:'<rect x="2" y="5" width="13" height="14" rx="3"/><path d="m15 10 7-4v12l-7-4"/>',
 globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 9h18M3 15h18"/>',
 prev:'<path d="m15 6-6 6 6 6"/>',next:'<path d="m9 6 6 6-6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
 check:'<path d="m4.5 12 5 5 10-10"/>',plus:'<path d="M5 12h14M12 5v14"/>', x:'<path d="m6 6 12 12M6 18 18 6"/>',
 admin:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
 eye:'<path d="M2 12q10-15 20 0-10 15-20 0Z"/><circle cx="12" cy="12" r="3"/>',
 people:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-2q0-4 7-4t7 4v2m0-16a4 4 0 0 1 0 8m2 3q4 .5 4 4v1"/>',
 search:'<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>',
 lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.25"/>'
};
const ico=k=>`<svg aria-hidden="true" viewBox="0 0 24 24">${paths[k]}</svg>`;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(t,opts,z='UTC')=>new Intl.DateTimeFormat('en-US',{timeZone:z,...opts}).format(t);
const dayLabel=(key,full=false)=>fmt(Date.parse(key+'T12:00Z'),{month:full?'long':'short',day:'numeric',weekday:full?'long':'short'});
const monthLabel=ym=>fmt(Date.parse(ym+'-01T12:00Z'),{month:'long',year:'numeric'});
const week=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const service={audit:'Brand Audit',advisory:'Executive Advisory',waitlist:'Waitlist'};
const stages=['New','In review','Follow up','Active','Waitlist','Closed'];
const today=S.dateKey(REVIEW.now),lastDay=S.addDays(today,42);
let tz=Intl.DateTimeFormat().resolvedOptions().timeZone||S.zone;
const copy=x=>JSON.parse(JSON.stringify(x));
const originals=[
  {id:'audit',name:'Brand Audit',amount:50000,interval:'once',flow:'audit',active:true},
  {id:'advisory',name:'Executive Advisory',amount:250000,interval:'month',flow:'advisory',active:true}
];
const money=p=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:p.amount%100?2:0}).format(p.amount/100);
const rate=p=>money(p)+(p.interval==='month'?' per month':' one time');
const caption=p=>esc(p.name)+' · '+money(p)+(p.interval==='month'?'/mo':'');
const chosenProducts={audit:'audit',advisory:'advisory'};
let productDraft='',removing='';
const choices=()=>db.products.filter(p=>p.active);
const offer=flow=>choices().find(p=>p.id===chosenProducts[flow]&&p.flow===flow)||choices().find(p=>p.flow===flow);
const selectedProduct=()=>offer(view);
function productPanel(){
 const row=p=>`<div class="product-row">
  <div><b>${esc(p.name)}</b><small>${rate(p)} · ${p.flow==='audit'?'Booking request':'Interview first'}</small></div>
  <div>${p.active?btn('Edit','product-edit','link',reviewAttrs(p))+btn('Remove','product-remove','link danger',reviewAttrs(p)):btn('Restore','product-restore','secondary',reviewAttrs(p))}</div>
 </div>`;
 const past=db.products.filter(p=>!p.active);
 return `<article class="box products">
  <div class="product-head"><h3>Products</h3>${btn(ico('plus')+'Add product','product-new','primary')}</div>
  ${choices().map(row).join('')||'<p>There are no products on your booking menu.</p>'}
  ${past.length?`<details><summary>Removed products (${past.length})</summary>${past.map(row).join('')}</details>`:''}
  <small class="product-note">${ico('card')}<span>${db.payments?'Stripe connected · Cards and Apple Pay on eligible devices':'Check Stripe connection'}<br>Payment links go out only after approval. Removing a product hides it from new requests and keeps existing subscriptions.</span></small>
 </article>`;
}
function openProduct(p){
 productDraft=p?.id||'new';
 const dollars=p?String(p.amount/100):'';
 showDialog(p?'Edit product':'Add product',`<form class="flow" id="product-form">
  <label class="field">Product name<input name="name" maxlength="60" required value="${esc(p?.name)}" placeholder="e.g. Strategy session" autocomplete="off"></label>
  <label class="field">Price in USD<input name="price" type="number" inputmode="decimal" min="0.50" max="999999.99" step="0.01" required value="${dollars}" placeholder="500"></label>
  <label class="field">Billing<select name="interval">${selectOpts([['once','One-time payment'],['month','Monthly subscription · auto-renews']],p?.interval||'once')}</select></label>
  <label class="field">Client process<select name="flow">${selectOpts([['audit','Request a time → approval'],['advisory','Apply → interview → approval']],p?.flow||'audit')}</select></label>
  <small>Applies to new requests only. Existing clients keep their terms.</small>
  ${submit(p?'Save product':'Create product')}${btn('Cancel','close','link')}
 </form>`);
}

async function sendAdmin(action,extras={},next=''){
 if(!admin||busy)return;
 const keepDraft=changed&&action!=='hours';
 busy=true;document.body.classList.add('saving');
 try{
  const reply=await api({action,version:db.version,...extras});
  if(reply.login||action==='logout')return location.replace(home+'/admin');
  const updated=await api();
  if(updated.login)return location.reload();
  db=updated;REVIEW.now=db.now;REVIEW.grid=db.grid;
  if(!keepDraft){draft=copy(rules());changed=false}
  if(modal.open)modal.close();
  if(next&&appTabs.some(([id])=>id===next))view=next;
  productDraft=removing=confirmDeny=reviewId='';
  refresh();render(false);
  if(action==='complete')showDialog('Final decision',applicationSummary(application(extras.id)));
  else if(reply.sent===false)showDialog('Follow-up needed','<p>The decision is saved. Check the client record and retry delivery.</p>'+btn('Close','close','primary'));
  else if(['sheet-check','sync-copies'].includes(action)&&db.pendingCopies)toast('Check outstanding deliveries.');
  else toast(reply.sent?'Saved and sent.':'Changes saved.');
 }catch(error){
  if(modal.open)modal.close();
  showDialog('Check this update',`<p>${esc(error.message)}</p><div class="buttonrow">${btn('Refresh','reload','primary')}${btn('Go back','close','link')}</div>`);
 }finally{busy=false;document.body.classList.remove('saving')}
}
function productAction(d){
 if(!admin||view!=='settings')return;
 if(d.act==='product-new')return openProduct();
 const p=db.products.find(p=>p.id===d.id);if(!p)return;
 if(d.act==='product-edit')return openProduct(p);
 if(d.act==='product-remove'){
  removing=p.id;
  return showDialog('Remove product?',`<p>Hide ${esc(p.name)} from booking? Existing requests stay in your queue.</p><div class="buttonrow">${btn('Remove product','product-confirm','primary',reviewAttrs(p))}${btn('Cancel','close','link')}</div>`);
 }
 if(d.act==='product-restore'||(d.act==='product-confirm'&&removing===p.id&&modal.open))
 return sendAdmin('product',{command:{action:p.active?'archive':'restore',id:p.id,revision:p.revision}});
}
function saveProduct(d){
 if(!admin||!modal.open||!productDraft)return;
 const p=db.products.find(x=>x.id===productDraft);
 return sendAdmin('product',{command:{id:p?.id||crypto.randomUUID().replaceAll('-',''),revision:p?.revision||0,action:p?'edit':'create',name:d.name,interval:d.interval,flow:d.flow,amount:Math.round(Number(d.price)*100)}});
}
function acceptancePrice(r){
 const hasCredit=itemsWhere(x=>x.email===r.email&&x.auditCompletedAt&&x.payment?.status==='paid'&&!x.cancelled).length&&!itemsWhere(x=>x.email===r.email&&x.product?.id==='advisory'&&(x.payment||x.creditAuditId)).length;
 return r.product.id==='advisory'&&r.product.amount===250000&&hasCredit?'$2,000 for month one after the audit credit, then $2,500 per month':rate(r.product);
}
function advisorAction(d){
 const pair=application(d.id);
 if(!admin||!canReview()||!pair)return;
 const r=pair.item;
 if(d.act==='adv-review')return showDialog('Advisory application',applicationSummary(pair));
 if(d.act==='adv-deny'){
  confirmDeny=r.id;
  return showDialog('Deny application?',`<p>${esc(r.name)} will receive a decision email.</p><div class="buttonrow">${advAction('Confirm denial','deny-confirm',r)}${btn('Cancel','close','link')}</div>`);
 }
 if(d.act==='adv-deny-confirm'&&confirmDeny===r.id&&modal.open)return sendAdmin('deny',{id:r.id});
 if(d.act==='adv-accept'&&r.phase==='interviewed')return showDialog('Accept client?',`<p>Send ${esc(r.name)} a portal link to pay ${acceptancePrice(r)}?${r.product.interval==='month'?' Billing renews monthly once they subscribe.':''}</p><div class="buttonrow">${advAction('Send portal link','accept-confirm',r)}${btn('Cancel','close','link')}</div>`);
 if(d.act==='adv-accept-confirm'&&modal.open)return sendAdmin('accept',{id:r.id});
 const action={'adv-invite':'invite','adv-complete':'complete','adv-message':'retry'}[d.act];
 if(action)return sendAdmin(action,{id:r.id});
}
async function submitReview(){
 if(admin||busy||keyNow()!=='review'||!selectedProduct())return;
 const p=selectedProduct(),data=answers();
 const missing=journey[view].find(k=>questions[k]&&k!=='site'&&!data[k]);
 if(missing){jumpTo(missing);return render()}
 if(view==='audit'&&!time){jumpTo('calendar');return render()}
 busy=true;document.body.classList.add('saving');
 try{
   const result=await api({action:'submit',attribution:window.bfdSource,data,product:p.id,revision:p.revision,time,review:reviewMode});
   if(reviewMode&&!result.review)throw Error('Sign in again to review the form.');
   step[view]++;a={};q={};render();
 }catch(error){
   if(view==='audit'){
     try{const latest=await api();db.times=latest.times||[];time=null;refresh();jumpTo('calendar');render()}catch{}
   }
   showDialog('Request not submitted','<p>'+esc(error.message)+'</p>'+btn('Go back','close','primary'));
 }finally{busy=false;document.body.classList.remove('saving')}
}
function guestPage(){
 main.innerHTML=`<div class="guest-area">${interviewPage({item:{phase:'invited',product:initial.product}})}</div>`;
}
async function guestAction(d){
 if(d.act==='adv-return')return location.assign(home);
 if(d.act==='adv-date'){slotDay=d.date;slotChoice=0}
 if(d.act==='adv-time')slotChoice=Number(d.start);
 if(d.act==='adv-book'&&slotChoice&&!busy){
  busy=true;
  try{
   const result=await api({action:'schedule',...invitation,time:slotChoice});
   history.replaceState(null,'',bookURL);
   return landing('Interview booked',esc(dateTime(slotChoice,tz))+(result.sent?'. Your invitation is on its way.':'. We’ll follow up with meeting details.'),'https://app.neilcreative.com/workspace','Open portal');
  }catch(e){toast(e.message);return}
  finally{busy=false}
 }
 render(false);
}


function chooseProduct(id){
 const p=choices().find(x=>x.id===id);if(!p||isAdmin())return;
 if(offer(p.flow)?.id!==p.id){
  step[p.flow]=0;editMode[p.flow]=false;
  if(p.flow==='audit'){a={};time=null;chosen=null;requestId=''}else {q={};applicationId=''}
 }
 chosenProducts[p.flow]=p.id;
 if(view===p.flow)render();else switchView(p.flow);
}

let db={people:[],settings:{...S.defaults(),length:initial.length||60,window:initial.window||42},...initial},draft=copy(db.settings);
let view='requests',clientView='audit',month,chosen,time=null,clock24=false;
let step={audit:0,advisory:0},a={},q={},search='',stage='',type='',due=false;
let slots=[],dates={},requestId='',reviewId='',editing='',changed=false;
let toastTimer;
function toast(msg){
  clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').classList.add('show');
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000);
}
// A request has a preferred time. Only approval creates a booked interval.
const auditLabels={authorized:'Approved for payment',pending:'Pending approval',approved:'Booked',declined:'Declined',withdrawn:'Withdrawn',cancelled:'Cancelled'};
const categories={audit:'Audits',client:'Client sessions',interview:'Interviews'};
let kind=Object.hasOwn(categories,params.get('hours'))?params.get('hours'):'audit';
function rules(){
 return db.schedules?.[kind]||(kind==='interview'?{...db.settings,length:30}:db.settings);
}
function schedulePicker(){
 return '<div class="nc-pick" role="group" aria-label="Availability type">'+Object.entries(categories).map(([key,name])=>btn(name,'availability-kind','nc-option','data-kind="'+key+'" aria-pressed="'+(key===kind)+'"')).join('')+'</div>';
}
draft=copy(rules());
function requestOf(requestId){
  if(!requestId)return null;
  for(const person of db.people){
    const item=person.items.find(r=>r.type==='audit'&&r.id===requestId&&r.requestedStart);
    if(item)return {person,item};
  }
  return null;
}
function collectBookings(){
  return (db.clientMeetings||[]).filter(r=>r.status==='approved').concat(db.people.flatMap(p=>p.items).flatMap(r=>{
    if(r.type==='audit'&&r.status==='approved'&&r.start&&r.end&&!r.cancelled)return [r];
    if(r.type==='advisory'&&r.interview)return [r.interview];
    return [];
  }));
}
function auditRequest({person,item:r}){
    const who=esc(r.name||person.name),when=esc(dateTime(r.requestedStart,S.zone));
    const open=r.length===db.settings.length&&slots.includes(r.requestedStart);
    const attrs=`data-id="${esc(r.id)}"`;
    return `<article class="audit-row" aria-label="Request from ${who}">
      <div class="audit-who"><b>${who}</b>${r.sample?'<span class="sample-tag">Sample</span>':''}
        ${btn('Review details'+ico('next'),'review-audit','review-link',attrs)}</div>
      <div class="audit-time"><strong>${when}</strong><small>${caption(r.product||originals[0])} · ${r.length} min</small>
      ${open?'':'<small class="error">This time is unavailable</small>'}</div>
      <div class="audit-choices">${btn('Decline','queue-decline','secondary',attrs)}
        ${btn(ico('check')+'Approve','queue-approve','primary',attrs+(open?'':' disabled'))}</div>
    </article>`;
}
function queueAction(id,act){
  if(view!=='requests'||modal.open)return;
  const match=requestOf(id);
  if(!match||match.item.status!=='pending')return;
  const {item:r,person}=match;
  reviewId=id;
  if(act==='queue-decline')return decisionPrompt(id,'declined');
  refresh();
  if(r.length!==db.settings.length||!slots.includes(r.requestedStart))return showRequest(id);
  showDialog('Approve booking?',`<p>Reserve ${esc(dateTime(r.requestedStart,S.zone))} for ${esc(r.name||person.name)}’s ${caption(r.product||originals[0])}? This sends a calendar invitation and a portal link.</p>
    <div class="buttonrow">${btn('Approve & send pay link','approve-audit','primary',`data-id="${esc(id)}"`)}${btn('Go back','close','link')}</div>`);
}


function showRequest(id){
  if(!canReview())return;
  const found=requestOf(id);
  if(!found||found.item.status!=='pending')return;
  const {person,item:r}=found;
  refresh();
  const open=r.length===db.settings.length&&slots.includes(r.requestedStart);
  const body=`<div class="request-review">
    <div class="review-who"><b>${esc(r.name||person.name)}</b><span>${esc(r.email||person.email)}</span></div>
    <div class="requested-slot">${ico('calendar')}<div><b>${esc(dateTime(r.requestedStart,S.zone))}</b><small>${r.length} min · ${caption(r.product||originals[0])}</small></div></div>
    ${open?'':'<p class="unavailable" role="alert">This time or session length is no longer available. Update your hours or decline the request so the client can choose another time.</p>'}
    ${summary([...intakeRows(r),['Goal',r.goal]])}
    <div class="decision-bar">${btn('Decline','decline-prompt','secondary',`data-id="${esc(id)}"`)}
      ${btn(ico('check')+'Approve & send pay link','approve-audit','primary',`data-id="${esc(id)}" ${open?'':'disabled'}`)}</div></div>`;
  reviewId=id;
  showDialog('Review request',body);
}
function decisionPrompt(id,kind){
  const found=requestOf(id);
  if(!found)return;
  const {person,item:r}=found;
  const owner=view==='audit'&&id===requestId&&keyNow()==='done';
  const admin=canReview();
  const fromQueue=!modal.open;
  const when=esc(dateTime(r.requestedStart,admin?S.zone:r.timezone||tz));
  if(kind==='declined'&&admin&&reviewId===id&&r.status==='pending'){
    showDialog('Decline this request?',`<p>${esc(r.name||person.name)}’s request for ${when} will be marked declined. They’ll receive a decision email. No session will be booked.</p>
      <div class="buttonrow">${btn('Decline request','decline-audit','primary',`data-id="${esc(id)}"`)}${btn('Go back',fromQueue?'close':'review-audit','link',`data-id="${esc(id)}"`)}</div>`);
  }else if(kind==='withdrawn'&&owner&&r.status==='pending'){
    showDialog('Withdraw your request?',`<p>This removes your request for ${when} from Christian’s queue.</p><div class="buttonrow">${btn('Withdraw request','withdraw-ok','primary',`data-id="${esc(id)}"`)}${btn('Keep request','close','link')}</div>`);
  }else if(kind==='cancelled'&&(admin||owner)&&r.status==='approved'){
    showDialog('Cancel this booking?',`<p>The session on ${when} will be cancelled.</p><div class="buttonrow">${btn('Cancel booking','cancel-ok','primary',`data-id="${esc(id)}"`)}${btn('Keep booking','close','link')}</div>`);
  }
}
function refresh(){
  slots=admin?S.available(db.settings,REVIEW.grid,REVIEW.now,collectBookings()):db.times||[];
  dates={};
  for(const t of slots)(dates[S.dateKey(t,tz)]??=[]).push(t);
  if(!slots.includes(time))time=null;
  if(time)chosen=S.dateKey(time,tz);
  if(!dates[chosen])chosen=Object.keys(dates)[0]||'';
  month=(chosen||today).slice(0,7);
}
const timeText=(t,z=tz,h24=clock24)=>fmt(t,{hour:h24?'2-digit':'numeric',minute:'2-digit',hourCycle:h24?'h23':'h12'},z);
function zoneName(t,z=tz){
  return new Intl.DateTimeFormat('en-US',{timeZone:z,timeZoneName:'short'}).formatToParts(t).find(p=>p.type==='timeZoneName').value;
}
const dateTime=(t,z=tz)=>dayLabel(S.dateKey(t,z))+' · '+timeText(t,z)+' '+zoneName(t,z);
const shortZone=z=>({'America/New_York':'Eastern Time','America/Los_Angeles':'Pacific Time','America/Chicago':'Central Time','America/Denver':'Mountain Time','UTC':'UTC'}[z]||z.split('/').pop().replaceAll('_',' '));
// The admin navigation is separate from the two public intake flows.
Object.assign(paths,{
  inbox:'<path d="M4.4 5.2A2 2 0 0 1 6.3 4h11.4a2 2 0 0 1 1.9 1.2L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/><path d="M2 12h5.5l1.6 3h5.8l1.6-3H22"/>',
  gear:'<path d="m9.5 3 .6-1h3.8l.6 2.4 2.1 1.2 2.3-.7 1.9 3.3-1.7 1.7v4.2l1.7 1.7-1.9 3.3-2.3-.7-2.1 1.2-.6 2.4h-3.8l-.6-2.4-2.1-1.2-2.3.7-1.9-3.3 1.7-1.7V9.9L3.2 8.2l1.9-3.3 2.3.7 2.1-1.2z"/><circle cx="12" cy="12" r="3.4"/>'
});
const appTabs=[['clients','people','Clients'],['calendar','calendar','Calendar'],['requests','inbox','Requests'],['settings','gear','Settings']];
const isAdmin=()=>appTabs.some(([key])=>key===view);
const canReview=()=>['requests','clients','calendar'].includes(view);
Object.assign(paths,{
  wallet:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M4 7V5a2 2 0 0 1 2-2h11v3m4 5h-5a2 2 0 0 0 0 4h5"/>',
  card:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 9h20M6 15h4"/>'
});

const advLabel={applied:'New application',invited:'Interview invited',scheduled:'Interview booked',interviewed:'Final decision',payment:'Awaiting payment',paid:'Paid',accepted:'Accepted',screenedOut:'Interview denied',declined:'Not accepted'};
const advShort={applied:'Applied',invited:'Invited',scheduled:'Interview',interviewed:'Decision',payment:'Awaiting payment',paid:'Paid',accepted:'Accepted',screenedOut:'Denied',declined:'Denied'};
const interviewMinutes=30;
let applicationId='',linkRoute='',slotDay='',slotChoice=0,payMethod='',confirmDeny='';
const applicationItems=()=>itemsWhere(r=>r.type==='advisory'&&r.id&&Object.hasOwn(advLabel,r.phase));
function application(id){
  return applicationItems().find(({item:r})=>r.id===id);
}
const privateQueue=()=> (db.clientMeetings||[]).filter(r=>r.status==='pending'||r.delivery==='pending');
const decisionsDue=()=>db.pipeline.requests;
const applicantName=({person:p,item:r})=>r.name||p.name;
const applicantEmail=({person:p,item:r})=>r.email||p.email;
const applicantFirst=({person:p,item:r})=>r.firstName||p.firstName||p.name.split(' ')[0];
const reviewAttrs=r=>`data-id="${esc(r.id)}"`;
function advAction(label,act,r,css='primary'){
  return btn(label,'adv-'+act,css,reviewAttrs(r));
}
function advisoryControls(r){
  if(r.delivery==='pending')return advAction('Retry delivery','message',r,'secondary');
  const deny=advAction('Deny','deny',r,'secondary');
  switch(r.phase){
    case 'applied':return deny+advAction('Invite to interview','invite',r);
    case 'invited':return advAction(ico('email')+'Resend invitation','message',r,'secondary');
    case 'scheduled':return r.interview.end<=Date.now()?advAction(ico('check')+'Interview complete','complete',r):'';
    case 'interviewed':return deny+advAction('Accept & send pay link','accept',r);
    case 'payment':return advAction('Resend pay link','message',r,'secondary');
    default:return '';
  }
}
function advisoryLine(r){
  if(r.credit&&r.phase==='payment')return 'Awaiting payment · $2,000 first month, then $2,500 monthly';
  if(r.phase==='scheduled')return dateTime(r.interview.start,S.zone)+' · '+r.interview.length+' min';
  if(r.phase==='paid')return 'Paid · '+rate(r.product);
  if(r.phase==='payment')return (r.delivery==='pending'?'Check delivery':'Awaiting payment')+' · '+rate(r.product);
  if(r.phase==='accepted')return 'Accepted · Next steps by email';
  if(r.phase==='invited')return 'Waiting for a time selection';
  if(r.phase==='interviewed')return 'Interview complete · '+rate(r.product);
  return [r.company||r.industry,r.role].filter(Boolean).join(' · ')||'Executive Advisory';
}
function advisoryCard(pair){
  const {item:r}=pair,controls=advisoryControls(r);
  return `<article class="adv-row" data-phase="${r.phase}">
    <div class="adv-meta"><span class="adv-pill">${advLabel[r.phase]}</span>${r.sample?'<small>Sample</small>':''}
    ${advAction('Review'+ico('next'),'review',r,'review-link')}</div>
    <div class="adv-who"><b>${esc(applicantName(pair))}</b><small>${esc(r.product.name)+' · '+esc(advisoryLine(r))}</small></div>
    ${controls?`<div class="adv-controls">${controls}</div>`:''}</article>`;
}
function applicationSummary(pair){
  const {item:r}=pair;
  return `<div class="request-review adv-review">
    <div class="review-who"><b>${esc(applicantName(pair))}</b><span>${esc(applicantEmail(pair))}</span></div>
    <div class="requested-slot">${ico('file')}<div><b>${advLabel[r.phase]}</b><small>${esc(r.product.name)+' · '+esc(advisoryLine(r))}</small></div></div>
    ${r.applicationId?btn('View application','intake-review','review-link',reviewAttrs({id:r.applicationId})):''}
    ${summary([['Interview',r.interview&&dateTime(r.interview.start,S.zone)],['Business',r.company],...intakeRows(r),['Decision',r.goal]])}
    ${advisoryControls(r)?`<div class="adv-controls decision-bar">${advisoryControls(r)}</div>`:''}
  </div>`;
}
function availableInterviews(){return initial.times||[]}
function interviewPage(pair){
  const {item:r}=pair;
  const starts=availableInterviews(),groups={};
  for(const t of starts)(groups[S.dateKey(t,tz)]??=[]).push(t);
  const days=Object.keys(groups);
  if(!days.length)return receipt('No open times','Please check back for new interview times.',btn('Exit','adv-return'));
  if(!groups[slotDay])slotDay=days[0];
  if(!groups[slotDay].includes(slotChoice))slotChoice=0;
  const index=days.indexOf(slotDay),base=Math.floor(index/5)*5;
  const arrow=(name,n,disabled)=>btn(ico(name),'adv-date','icon',`data-date="${days[n]||''}" aria-label="${name==='next'?'Later dates':'Earlier dates'}" ${disabled?'disabled':''}`);
  const dates=days.slice(base,base+5).map(k=>btn(`<small>${dayLabel(k).split(',')[0]}</small><b>${Number(k.slice(-2))}</b>`,'adv-date','interview-day',`data-date="${k}" aria-label="${dayLabel(k,true)}" aria-pressed="${slotDay===k}"`)).join('');
  return `<section class="guest-card interview">
    <span class="adv-kicker">${esc(r.product.name)} · 30 min</span>${title('Choose an interview time')}
    <p>Meet Christian on Google Meet. This interview is free.</p>
    <div class="date-pager">${arrow('prev',base-5,base===0)}<b>${dayLabel(slotDay,true)}</b>${arrow('next',base+5,base+5>=days.length)}</div>
    <div class="interview-dates">${dates}</div>
    <small>Times shown in ${esc(shortZone(tz))} · ${zoneName(groups[slotDay][0],tz)}</small>
    <div class="interview-times">${groups[slotDay].map(t=>btn(timeText(t,tz),'adv-time','time-option',`data-start="${t}" aria-pressed="${t===slotChoice}"`)).join('')}</div>
    ${btn(slotChoice?'Confirm '+timeText(slotChoice,tz):'Confirm interview','adv-book','primary',slotChoice?'':'disabled')}${btn('Exit','adv-return','link')}
    </section>`;
}
function appNavigation(){
 return '<nav class="ncnav" aria-label="Admin">'+officeNav(view==='settings'?'home':view,decisionsDue())+'</nav>';
}
function chrome(){
  const admin=isAdmin(),services=choices();
  const tabs=admin||!services.length?'':`<nav class="tabs" aria-label="Services">${services.map(p=>`<button data-product="${esc(p.id)}" data-view="${p.flow}" aria-pressed="${p.id===selectedProduct()?.id}">${ico(p.flow==='audit'?'calendar':'file')}${esc(p.name)}</button>`).join('')}</nav>`;
  $('#navigation').innerHTML=`<div class="nav${admin?' admin-nav':''}"><div class="brand">Brand <i>for</i> Demand</div>
    ${tabs}<a class="switch" href="${reviewMode?home+'/admin':home}">${ico('x')}${admin?'Exit admin':reviewMode?'Back to admin':'Exit'}</a></div>`;
  if(reviewMode)$('#navigation').innerHTML+='<div style="background:#202018;color:#fff;text-align:center;padding:8px 12px;font-size:13px;line-height:1.35"><strong style="color:#e6ff54">Advisor preview</strong> · No emails, charges or saved requests</div>';
  if(admin){
   const section=Object.keys(sections).find(k=>sections[k]===view);
   if(section)history.replaceState(null,'','/admin/'+section+(['calendar','settings'].includes(view)?'?hours='+kind:''));
   $('#navigation').innerHTML='<div class="nav"><a href="/admin">Neil Creative</a><nc-theme></nc-theme><a href="/admin/settings">Settings</a></div>';
  }
  $('#foot').innerHTML=admin?appNavigation():'<span>Neil Creative</span><span>Approval required</span>';
}
function pendingLink(){
  const count=decisionsDue();
  return `<button type="button" class="approval-link" data-view="requests">${ico('inbox')}Needs review <b>${count}</b>${ico('next')}</button>`;
}
function itemsWhere(test){
  return db.people.flatMap(p=>p.items.filter(test).map(r=>({person:p,item:r})));
}
function copyAlert(){
  return db.pendingCopies?`<article class="box products"><div class="product-head"><h3>Submission delivery</h3>${btn('Retry next','sync-copies','secondary')}</div><small>${db.pendingCopies} saved submission(s) still need an email, spreadsheet or waitlist copy. Refresh before retrying.</small></article>`:'';
}
function submissionSettings(){
  const link=db.sheetURL?`<a class="link" href="${esc(db.sheetURL)}" target="_blank" rel="noopener noreferrer">Open Google Sheet</a>`:'';
  const setup=!db.canCreate?'<a class="link" href="/api/bfd?login=connect">Connect Google Sheets</a>':!db.sheetURL?btn('Create submissions sheet','sheet-create','secondary'):'';
  return `<article class="box products"><div class="product-head"><h3>Form submissions</h3></div>
    <p>Waitlist signups, audit requests and advisory applications go to the same sheet. Full responses also go to christian@neilcreative.com.</p>
    <p>Google Sheets · ${db.sheetReady?'Connected':db.sheetURL?'Check access and column headers':'Setup needed'}</p>
    <div class="buttonrow">${setup}${link}${db.sheetReady&&!db.tested&&!db.pendingCopies?btn('Check delivery','sheet-check','secondary'):''}</div>
    ${db.tested?'<small>Test row and email sent</small>':''}
  </article>`;
}
function privateRequests(){
 const queue=privateQueue();
 if(!queue.length)return '';
 return '<article class="box products"><h3>Client sessions</h3>'+queue.map(r=>{
   const attrs='data-id="'+esc(r.id)+'"';
   const available=r.length===db.schedules?.client.length&&S.available(db.schedules.client,REVIEW.grid,REVIEW.now,collectBookings()).includes(r.requestedStart);
   const retry=r.delivery==='pending';
   return '<div class="session-row"><b>'+esc(r.name)+'</b><small>'+esc(r.email)+'</small><p>'+esc(dateTime(r.requestedStart,S.zone))+' · '+r.length+' min</p>'+
   (!retry&&!available?'<p>Time no longer available. Decline and arrange another time.</p>':'')+
   '<div class="buttonrow">'+(retry?btn('Retry delivery','private-retrySession','secondary',attrs):
   btn('Approve','private-confirmSession','primary',attrs+(available?'':' disabled'))+btn('Decline','private-declineSession','link',attrs))+'</div></div>'
 }).join('')+'</article>';
}
function needsCompletion(r){
 return r.product?.id==='audit'&&r.status==='approved'&&r.payment?.status==='paid'&&r.end<=Date.now()&&!r.cancelled&&!r.sample&&!r.auditCompletedAt;
}
const decisions={audit:'Approve $500 audit',advisory:'Invite to free interview',recommendAudit:'Recommend audit',recommendAdvisory:'Recommend advisory',held:'Keep on waitlist',declined:'Decline',complete:'Mark audit complete',retry:'Retry delivery'};
const stagesLabel={draft:'Not submitted',pending:'Under review',held:'Waitlisted',recommendAudit:'Audit recommended',recommendAdvisory:'Advisory recommended',declined:'Declined',audit:'Audit approved',advisory:'Interview invited'};
function intakeButton(r,key){
 return btn(decisions[key],'intake-pick',['audit','advisory','complete'].includes(key)?'primary':'secondary',reviewAttrs(r)+' data-choice="'+key+'"');
}
function pipelineCards(){
 const groups=db.pipeline;
 const records=new Map(itemsWhere(r=>r.id).map(pair=>[pair.item.id,pair]));
 const get=key=>groups[key].map(id=>records.get(id)).filter(Boolean);
 const details=(key,label,rows,draw)=>rows.length?`<details class="adv-closed" data-fold="${key}"><summary>${label} (${rows.length})</summary>${rows.map(draw).join('')}</details>`:'';
 const original=r=>{
   const parent=records.get(r.applicationId)?.item;
   return parent?.application?btn('View application','intake-review','review-link',reviewAttrs(parent)):'';
 };
 function applicationRow(pair){
   const {item:r}=pair,a=r.application;
   if(!a)return advisoryCard(pair);
   const label=(r.followupAuditId&&a.preference===window.BFDQuestions.choices[1]?'Upgrade request · ':'')+(a.state==='draft'&&a.revision?'In progress':stagesLabel[a.state]);
   return `<article class="adv-row"><div class="adv-meta">${badge(label)}${btn(a.state==='draft'?'Details':'Review','intake-review','review-link',reviewAttrs(r))}</div>
    <div class="adv-who"><b>${esc(applicantName(pair))}</b><small>${esc([r.company,a.preference].filter(Boolean).join(' · '))}</small></div></article>`;
 }
 function auditRow(pair){
   const {item:r,person}=pair;
   if(r.status==='pending'&&!r.cancelled&&!r.deniedAt)return auditRequest(pair);
   const complete=needsCompletion(r),paid=r.payment?.status==='paid';
   const status=r.cancelled?'Cancelled':r.deniedAt?'Declined':r.auditCompletedAt?'Completed':
     !['authorized','approved'].includes(r.status)?auditLabels[r.status]:
     !paid?'Awaiting payment':complete?'Confirm completion':r.start?'Scheduled':'Paid · awaiting scheduling';
   const info=[r.company,r.start?dateTime(r.start,S.zone):''].filter(Boolean).join(' · ');
   const actions=(r.delivery==='pending'?intakeButton(r,'retry'):'')+(complete?intakeButton(r,'complete'):'')+
     (r.auditCompletedAt&&paid&&!r.cancelled&&!r.deniedAt?btn(r.report||r.reportDraft?'Edit results':'Add results','intake-report','secondary',reviewAttrs(r)):'');
   return `<article class="adv-row"><div class="adv-meta">${badge(status)}${original(r)||btn('Details','contact','review-link',`data-client="${esc(person.id)}" data-entry="${esc(r.id)}"`)}</div>
    <div class="adv-who"><b>${esc(applicantName(pair))}</b><small>${esc(info)}</small></div>
    ${r.auditCompletedAt?'<small>'+(r.reportDraft?(r.report?'Unpublished changes':'Draft'):r.report?'Results published':'Results pending')+'</small>':''}
    ${actions?'<div class="adv-controls">'+actions+'</div>':''}</article>`;
 }
 function card(key,name,icon,empty,draw,extra=''){
   const rows=get(key);
   return `<section class="box application-list" data-stage="${key}" aria-label="${key==='leads'?'Leads · not submitted':name}">
     <div class="inbox-heading"><span>${ico(icon)}</span><h3>${name}</h3><b>${rows.length}</b></div>
     ${rows.length?rows.slice(0,4).map(draw).join('')+details(key+'-more','Show more',rows.slice(4),draw):'<p class="no-items">'+empty+'</p>'}
     ${extra}</section>`;
 }
 return '<div class="pipeline-grid">'+
   card('leads','Leads','people','No unfinished applications.',applicationRow)+
   card('applications','Applications','file','No applications awaiting review.',applicationRow,
     details('reviewed','Waitlisted, recommended or declined',get('reviewed'),applicationRow))+
   card('audits','Brand Audits','calendar','No audits in progress.',auditRow,
     details('reports','Completed audits & results',get('results'),auditRow)+details('past-audits','Past requests',get('pastAudits'),auditRow))+
   card('advisory','Executive Advisory','card','No interviews or enrollments in progress.',advisoryCard,
     details('past-advisory','Past applications',get('pastAdvisory'),advisoryCard))+'</div>';
}
function reviewIntake(r){
 const a=r.application;
 const applicant=a.state==='pending'&&db.people.find(person=>person.items.some(item=>item.id===r.id));
 const preview=applicant?'<a class="link" href="/workspace?preview='+encodeURIComponent(applicant.id)+'">View as applicant</a>':'';
 const choices=['pending','held','recommendAudit','recommendAdvisory'].includes(a.state)?['audit','advisory','recommendAudit','recommendAdvisory','held','declined']:[];
 if(a.state==='audit'&&itemsWhere(x=>x.id===a.childId&&x.auditCompletedAt).length)choices.push('advisory');
 if(r.delivery==='pending'&&!a.childId)choices.unshift('retry');
 const rows=a.data?window.BFDQuestions.rows(a.data):[['Name',r.name],['Email',r.email],['Mobile number',r.phone],['Interest',a.preference]];
 showDialog(r.followupAuditId&&a.preference===window.BFDQuestions.choices[1]?'Upgrade request':'Application', '<div class="request-review adv-review"><p>'+esc(stagesLabel[a.state])+' · '+esc(dateTime(a.at,S.zone))+'</p>'+
  (a.data?'<a class="link" href="/admin#companies/'+esc(a.companyId)+'">Company profile</a>':'<p>Contact details supplied at signup. No application submitted.</p>')+
  (preview?'<p>'+preview+'</p>':'')+summary(rows)+'<div class="adv-controls" style="flex-wrap:wrap">'+choices.map(k=>intakeButton(r,k)).join('')+'</div></div>');
}
function requestsPage(){
  return `<section class="admin client-admin requests-screen">
    <div class="adminhead"><div>${title('Pipeline')}<p class="pipeline-state">${db.published?'Applications open':'Waitlist on'}</p></div>${btn('Refresh','reload','app-preview')}</div>
    <div class="pipeline-links">
     <a href="/admin/contacts">All contacts</a><a href="/admin#companies">Companies</a>
    </div>
    ${copyAlert()}
    ${privateQueue().length?'<a class="session-alert" href="/admin/calendar">Client sessions to review ('+privateQueue().length+') →</a>':''}
    ${pipelineCards()}
    <details class="adv-closed previews" data-fold="preview"><summary>Preview dashboard</summary>
     <p><a class="link" href="/brand-for-demand/onboarding?review=1">Preview application</a></p>
     <p><a class="link" href="/workspace?review=application">Under review</a></p>
     <p><a class="link" href="/workspace?review=application&amp;stage=approved">Brand Audit approved</a></p>
     <p><a class="link" href="/workspace?review=application&amp;stage=enroll">Executive Advisory approved</a></p>
     <p><a class="link" href="/workspace?review=application&amp;stage=approved&amp;step=paid">After payment</a></p>
     <p><a class="link" href="/workspace?review=application&amp;stage=approved&amp;step=completed">Completed audit</a></p>
    </details>
  </section>`;
}

// The advisor calendar always uses the host zone, independently of the guest's selection.
let agendaDay='';
const byTime=(a,b)=>a.item.requestedStart-b.item.requestedStart;
function scheduleEntries(){
  const booked=itemsWhere(r=>r.type==='audit'&&r.requestedStart&&['approved','pending'].includes(r.status)&&!r.cancelled);
  const calls=applicationItems().filter(({item:r})=>r.interview?.start>=REVIEW.now).map(({person,item:r})=>({person,item:{...r.interview,requestedStart:r.interview.start,status:'approved',type:'interview',id:r.id,name:r.name}}));
  return booked.concat(calls,(db.clientMeetings||[]).filter(m=>m.status!=='declined').map(item=>({item}))).sort(byTime);
}
function firstAgendaDate(){
  const next=scheduleEntries()[0]?.item.requestedStart||slots[0]||REVIEW.now;
  return S.dateKey(next,S.zone);
}
function agendaEntry({person:p,item:r}){
  if(r.type==='session')return '<a class="agenda-entry" href="/admin/pipeline"><span class="person-info"><b>'+esc(r.name)+'</b><small>Client session · '+esc(timeText(r.requestedStart,S.zone))+' · '+r.length+' min</small></span>'+badge(r.status==='pending'?'Pending':'Booked')+'</a>';
  if(r.type==='interview')return `<button type="button" class="agenda-entry" data-act="adv-review" data-id="${esc(r.id)}"><span class="person-info"><b>${esc(r.name||p.name)}</b><small>${timeText(r.start,S.zone)} · ${r.length} min</small></span>${badge('Interview')}${ico('next')}</button>`;
  const pending=r.status==='pending';
  const attrs=pending?`data-act="review-audit" data-id="${esc(r.id)}"`:`data-client="${esc(p.id)}" data-entry="${esc(r.id)}"`;
  return `<button type="button" class="agenda-entry" ${attrs}>
    <span class="person-info"><b>${esc(r.name||p.name)}</b><small>${timeText(r.requestedStart,S.zone)} · ${r.length} min</small></span>
    ${badge(pending?'Pending':'Booked')}${ico('next')}</button>`;
}
function calendarPage(){
  const available=S.available(rules(),REVIEW.grid,REVIEW.now,collectBookings());
  if(!agendaDay)agendaDay=firstAgendaDate();
  const ym=agendaDay.slice(0,7),first=ym+'-01',end=shift(ym,1)+'-01';
  const entries=scheduleEntries();
  const flags=new Map(),mark=(date,status)=>{if(!flags.has(date))flags.set(date,new Set());flags.get(date).add(status)};
  for(const t of available)mark(S.dateKey(t,S.zone),'open');
  for(const {item:r} of entries)mark(S.dateKey(r.requestedStart,S.zone),r.status);
  const lower=today.slice(0,7),upper=lastDay.slice(0,7);
  const arrow=(key,icon,off)=>btn(ico(icon),'agenda-'+key,'icon',`aria-label="${key==='prev'?'Previous':'Next'} month" ${off?'disabled':''}`);
  let days=week.map(w=>`<span class="weekday">${w.slice(0,2)}</span>`).join('')+'<span></span>'.repeat(new Date(first+'T12:00Z').getUTCDay());
  for(let date=first;date<end;date=S.addDays(date,1)){
    const states=flags.get(date),selected=date===agendaDay,off=date<today||date>lastDay;
    const marks=['approved','pending','open'].filter(st=>states?.has(st));
    const label=marks.map(st=>({approved:'booked',pending:'pending',open:'open times'}[st])).join(', ');
    days+=`<button type="button" class="agenda-day" data-agenda="${date}" aria-pressed="${selected}" ${date===today?'aria-current="date"':''} ${off?'disabled':''} aria-label="${dayLabel(date,true)}${label?', '+label:''}"><b>${Number(date.slice(-2))}</b><span class="day-marks">${marks.map(st=>`<i class="day-dot ${st}"></i>`).join('')}</span></button>`;
  }
  const selected=entries.filter(({item:r})=>S.dateKey(r.requestedStart,S.zone)===agendaDay);
  const openings=available.filter(t=>S.dateKey(t,S.zone)===agendaDay);
  const next=entries.find(({item:r})=>r.status==='approved'&&S.dateKey(r.start,S.zone)!==agendaDay);
  const legend=[['approved','Booked'],['pending','Pending'],['open','Open']].map(([st,label])=>`<span><i class="day-dot ${st}"></i>${label}</span>`).join('');
  return `<section class="admin agenda-screen">
    <div class="adminhead"><div>${title('Calendar')}<p>All bookings · Eastern time</p></div>
      <button type="button" data-view="settings" class="secondary settings-shortcut">${ico('admin')}Edit hours</button></div>
    ${privateRequests()}
    <small class="nc-caption">Show openings for</small>${schedulePicker()}
    <div class="agenda-layout">
      <article class="box planner"><div class="planner-head">
        ${arrow('prev','prev',ym<=lower)}<h3 aria-live="polite">${monthLabel(ym)}</h3>${arrow('next','next',ym>=upper)}</div>
        <div class="planner-grid">${days}</div><div class="day-key">${legend}</div>
      </article>
      <div class="day-stack">
        <article class="box agenda-details"><div class="agenda-heading"><h3 aria-live="polite">${dayLabel(agendaDay,true)}</h3>${btn('Today','agenda-today','link')}</div>
          ${selected.map(agendaEntry).join('')||'<p class="no-items">No sessions or requests for this day.</p>'}
          <div class="open-starts"><b>Open times · ${categories[kind]}</b>${openings.length?`<div>${openings.map(t=>`<span>${timeText(t,S.zone)}</span>`).join('')}</div>`:'<p>No openings for this day.</p>'}</div>
        </article>
        ${next?`<button type="button" class="next-booking" data-agenda="${S.dateKey(next.item.start,S.zone)}">${ico('calendar')}<span class="person-info"><small>${S.dateKey(next.item.start,S.zone)>agendaDay?'Upcoming booking':'View booking'}</small><b>${esc(next.item.name||next.person.name)} · ${dayLabel(S.dateKey(next.item.start,S.zone))}</b></span>${ico('next')}</button>`:''}
        <small class="calendar-snapshot">Google Calendar · ${db.connected?'Connected':'Reconnect in Settings'}</small>
      </div>
    </div>
  </section>`;
}
function changeAgenda(d){
  let target=d.agenda;
  if(d.act==='agenda-today')target=today;
  if(['agenda-next','agenda-prev'].includes(d.act)){
    const ym=shift(agendaDay.slice(0,7),d.act==='agenda-next'?1:-1);
    target=ym+'-01';
    if(target<today&&ym===today.slice(0,7))target=today;
  }
  if(!target||target<today||target>lastDay||!/^\d{4}-\d\d-\d\d$/.test(target))return;
  agendaDay=target;main.innerHTML=calendarPage();
  main.querySelector(`[data-agenda="${target}"]`)?.focus({preventScroll:true});
}
const adminPages={clients:crm,calendar:calendarPage,requests:requestsPage,settings:availability};


function side(){
  const audit=view==='audit';
  return `<aside class="host">
    
    <div class="hostcopy">
      <div class="by">With Christian Neil Jones</div>
      <h1>${esc(selectedProduct()?.name||service[view])}</h1>
      <div class="meta">${audit?`${ico('clock')} ${db.settings.length} min <span></span>${ico('video')} Google Meet`:`${ico('file')} Short application <span></span>${ico('clock')} 2 min`}</div>
      <p>${audit?'We’ll look at what your brand promises, what customers get and what to fix first.':'Tell me where you need clarity. We’ll see if ongoing advisory makes sense for you.'}</p>
      <div class="rate"><b>${money(selectedProduct())}</b> ${selectedProduct().interval==='month'?'per month':'one time'}</div>
    </div></aside>`;
}
function render(scroll=true){
  if(view==='guest')return guestPage(scroll);
  if(!isAdmin()&&!selectedProduct()&&keyNow()!=='done'&&choices().length)view=clientView=choices()[0].flow;
  chrome();
  if(!isAdmin()&&!selectedProduct()&&keyNow()!=='done'){
    main.innerHTML=receipt('No services available','Please check back later.','<a href="/brand-for-demand">Go back</a>');return;
  }
  if(isAdmin())main.innerHTML=adminPages[view]();
  else if(keyNow()==='calendar')main.innerHTML=`<div class="card">${side()}<section id="content" class="content">${calendar()}</section></div>`;
  else main.innerHTML=`<section id="content" class="question-app" aria-label="${esc(selectedProduct()?.name||service[view])}">${clientScreen()}</section>`;
  if(view==='settings')updateDraft(false);
  if(!isAdmin()&&keyNow()!=='calendar'){
    $('#foot').innerHTML=`<div class="signature"><div><b>Neil Creative</b><span>${caption(selectedProduct())}</span></div></div><button class="preview-note" data-act="exit">Exit</button>`;
  }
  if(scroll){window.scrollTo(0,0);main.querySelector('h2')?.focus({preventScroll:true})}
}
function switchView(next){
  if((!admin&&appTabs.some(([k])=>k===next))||(admin&&['audit','advisory'].includes(next)))return;
  if(view===next||!['audit','advisory',...appTabs.map(([key])=>key)].includes(next))return;
  if(!isAdmin()&&appTabs.some(([key])=>key===next))resetFilters();
  if(next==='audit'&&keyNow('audit')!=='done'){refresh();if(!time){step.audit=0;editMode.audit=false}}
  view=next;
  if(!isAdmin())clientView=next;
  render();
}
const title=t=>`<h2 tabindex="-1">${t}</h2>`;
const btn=(txt,action,cls='primary',attrs='')=>`<button type="button" class="${cls}" data-act="${action}" ${attrs}>${txt}</button>`;
const selectOpts=(values,selected)=>values.map(opt=>{const [value,label]=Array.isArray(opt)?opt:[opt,opt];return `<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(label)}</option>`}).join('');
function zonePicker(){
  const popular=[S.zone,'America/Chicago','America/Denver','America/Los_Angeles','Europe/London','Asia/Tokyo','Australia/Sydney','UTC'];
  const zones=Array.from(new Set([tz,...popular,...(Intl.supportedValuesOf?.('timeZone')||[])]));
  return `<label class="tz">${ico('globe')}<span>${esc(shortZone(tz))} (${esc(zoneName(time||dates[chosen]?.[0]||REVIEW.now))})</span>${ico('down')}<select aria-label="Time zone" id="zone">${selectOpts(zones.map(z=>[z,z.replaceAll('_',' ')]),tz)}</select></label>`;
}
function shift(ym,n){const d=new Date(ym+'-01T12:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7)}
function calendar(){
  const start=new Date(month+'-01T12:00Z'),offset=start.getUTCDay();
  const days=new Date(Date.parse(shift(month,1)+'-01T12:00Z')-S.day).getUTCDate();
  const first=S.dateKey(REVIEW.now,tz).slice(0,7),last=S.dateKey(REVIEW.now+S.day*db.settings.window,tz).slice(0,7);
  const monthButton=(k,disable)=>btn(ico(k),k,'icon',`aria-label="${k==='prev'?'Previous':'Next'} month" ${disable?'disabled':''}`);
  let html=week.map(w=>`<span class="weekday">${w.slice(0,2)}</span>`).join('')+'<span></span>'.repeat(offset);
  for(let d=1;d<=days;d++){
    const key=month+'-'+String(d).padStart(2,'0');
    html+=`<button class="day" data-day="${key}" aria-label="${dayLabel(key,true)}" aria-pressed="${key===chosen}" ${dates[key]?'':'disabled'}><span>${d}</span></button>`;
  }
  const times=dates[chosen]||[];
  return `<div class="calendar">
    ${editMode.audit?btn(ico('prev')+'Cancel change','back','previous cancel-change'):tracker()}
    <div class="calendar-title">${title('Choose a date & time')}<div class="format" aria-label="Clock format">${[12,24].map(h=>`<button data-clock="${h}" aria-pressed="${(h===24)===clock24}">${h}h</button>`).join('')}</div></div>
    <p class="approval-note">${ico('clock')}<span>Christian reviews each request before confirming your time.</span></p>
    <div class="schedule">
      <section class="month"><div class="row monthhead"><h3 aria-live="polite">${monthLabel(month)}</h3><div>${monthButton('prev',month<=first)}${monthButton('next',month>=last)}</div></div>
        <div class="grid7">${html}</div>
      </section>
      <section class="times"><div class="row slothead"><h3 aria-live="polite">${chosen?dayLabel(chosen):'Available times'}</h3><div class="mobile-zone">${zonePicker()}</div></div>
        <div class="timelist">${times.map(t=>`<button data-time="${t}" aria-pressed="${time===t}">${timeText(t)}${time===t?ico('check'):''}</button>`).join('')||`<p class="muted">${slots.length?'No openings this month. Try another month.':'There are no open times right now. Please check back soon.'}</p>`}</div>
      </section>
    </div>
    <div class="bar"><div class="desktop-zone">${zonePicker().replace('id="zone"','id="zone-desktop"')}</div>
      ${btn(editMode.audit?'Save time':'Continue','details','primary',time?'':'disabled')}</div></div>`
}
function field(key,label,data,placeholder='',kind='text',extra=''){
  const v=esc(data[key]),ph=esc(placeholder);
  return `<label class="field"><span>${label}</span>${kind==='area'?`<textarea name="${key}" placeholder="${ph}" rows="3" maxlength="${key==='notes'?4000:600}" ${extra}>${v}</textarea>`:`<input type="${kind}" name="${key}" value="${v}" placeholder="${ph}" maxlength="${kind==='email'?254:key==='zip'?5:180}" ${extra}>`}</label>`;
}
const fullName=({firstName,lastName})=>[firstName,lastName].filter(Boolean).join(' ');
function nameFields(person){
  if(person.firstName!==undefined||person.lastName!==undefined)return person;
  // Keep legacy display names intact. A split on the first space is editable in the CRM.
  const [firstName,...rest]=(person.name||'').trim().split(/\s+/);
  return {...person,firstName,lastName:rest.join(' ')};
}
function contact(person){
  const d=nameFields(person);
  return `<div class="pair">${field('firstName','First name',d,'First name','text','required autocomplete="given-name"') }${field('lastName','Last name',d,'Last name','text','required autocomplete="family-name"')}</div>${field('email','Email address',d,'you@company.com','email','required autocomplete="email" pattern=".+@.+[.].{2,}"')}`;
}
const submit=text=>`<button class="primary" type="submit">${text}</button>`;
const summaryRow=(k,v)=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
const summary=rows=>`<dl>${rows.filter(r=>r[1]).map(r=>summaryRow(...r)).join('')}</dl>`;
function auditInfo(){
  return `<div class="summarytime">${ico('calendar')}<div><b>${dayLabel(S.dateKey(time,tz),true)}</b><br>${timeText(time)} – ${timeText(time+db.settings.length*S.minute)} ${zoneName(time)}</div>${btn('Change','change','link')}</div>`;
}
function receipt(heading,message,actions){
  return `<div class="receipt"><div class="done">${ico('check')}</div>${title(heading)}<p>${message}</p>${actions}</div>`;
}
// Build a private lookup once, preserving ZIPs with leading zeroes.
let zipLookup;
const stateCodes='AA AE AK AL AP AR AS AZ CA CO CT DC DE FL FM GA GU HI IA ID IL IN KS KY LA MA MD ME MH MI MN MO MP MS MT NC ND NE NH NJ NM NV NY OH OK OR PA PR PW RI SC SD TN TX UT VA VI VT WA WI WV WY'.split(' ');
function postal(zip){
  if(!/^\d{5}$/.test(zip))return;
  if(!zipLookup){
    zipLookup=new Map();
    for(const chunk of US_ZIP.split('|')){
      const [label,codes]=chunk.split(':');
      const place={state:label.slice(0,2),city:label.slice(2)};
      for(let i=0;i<codes.length;i+=5)zipLookup.set(codes.slice(i,i+5),place);
    }
  }
  return zipLookup.get(zip);
}
function cityFields(data,edit=false){
  if(!/^\d{5}$/.test(data.zip||''))return '';
  const match=postal(data.zip);
  const city=data.city??match?.city??'',state=data.state??match?.state??'';
  if(!edit&&city&&state)return `<div class="place"><span>${ico('check')}${esc(city)}, ${esc(state)}</span>${btn('Edit','edit-place','link')}</div><input type="hidden" name="city" value="${esc(city)}"><input type="hidden" name="state" value="${esc(state)}">`;
  return `<div class="manual-place">${!match?'<small>We couldn’t match this ZIP. Enter your city and state below.</small>':''}
    <div class="place-fields">${field('city','City',{city},'City','text','required autocomplete="address-level2"')}${dropdown('state','State','Select',stateCodes,{state})}</div></div>`;
}
function updatePlace(el,dest){
  const zip=el.value.replace(/[^0-9]/g,'').slice(0,5);
  el.value=zip;
  if(dest.zip===zip)return;
  const match=postal(zip);
  dest.zip=zip;dest.city=match?.city||'';dest.state=match?.state||'';
  $('#place').innerHTML=cityFields(dest);
}
function placeLabel(data){
  return [[data.city,data.state].filter(Boolean).join(', '),data.zip].filter(Boolean).join(' ')||data.location;
}

const focusAreas=[
  'Brand identity and positioning','Products, services and pricing','Customer acquisition',
  'Marketing and visibility','Sales and conversion','Operations and systems',
  'Leadership and team development','Growth and expansion','Overall business direction'
];
const industries=[
  'Accounting & tax','Agriculture','Architecture & design','Arts & entertainment','Automotive',
  'Beauty & personal care','Business consulting','Coaching & training','Construction & trades',
  'E-commerce','Education','Energy & utilities','Events','Fashion & apparel','Finance & banking',
  'Fitness & wellness','Food & beverage','Government','Healthcare','Home services',
  'Hospitality & travel','Insurance','Legal services','Manufacturing','Marketing & advertising',
  'Media & publishing','Nonprofit','Photography & video','Professional services','Real estate',
  'Retail','Sports & recreation','Staffing & recruiting','Technology & software',
  'Transportation & logistics','Wholesale & distribution','Other'
];
const synonyms={'Real estate':'brokerage property realtor','Technology & software':'ai tech saas it fintech','Healthcare':'health care medical dental medicine','Marketing & advertising':'branding public relations agency','Food & beverage':'restaurant cafe catering','Fitness & wellness':'gym yoga pilates','Finance & banking':'financial services investing','Legal services':'law attorney lawyer','Construction & trades':'builder contractor','Beauty & personal care':'salon spa hair','Coaching & training':'executive coach','Hospitality & travel':'hotel tourism','E-commerce':'ecommerce online store','Nonprofit':'non-profit charity'};
const brackets=['Pre-revenue','Under $50K','$50K–$99K','$100K–$249K','$250K–$499K','$500K–$999K','$1M–$4.9M','$5M+','Prefer not to say'];
const years=['Pre-launch','Under 1 year','1–2 years','3–5 years','6–10 years','11–20 years','21+ years'];
function dropdown(key,label,placeholder,options,data){
  return `<label class="field"><span>${label}</span><select name="${key}" required>${selectOpts([['',placeholder],...options],data[key]||'')}</select></label>`;
}
function industryResults(query=''){
  const filter=query.toLowerCase().trim();
  const selected=(view==='audit'?a:q).industry;
  const list=industries.filter(o=>(o+' '+(synonyms[o]||'')).toLowerCase().includes(filter));
  const empty=!list.length;
  if(empty)list.push('Other');
  return (empty?'<p class="industry-empty" role="status">No match. Try another term or choose Other.</p>':'')+list.map(o=>btn(esc(o)+(selected===o?ico('check'):''),'pick-industry','industry-row',`data-industry="${esc(o)}" aria-pressed="${selected===o}"`)).join('');
}
function intakeRows(data){
  if(data.application?.data)return window.BFDQuestions.rows(data.application.data);
  if(data.applicationId){
   const answers=itemsWhere(x=>x.id===data.applicationId)[0]?.item.application?.data;
   if(answers)return window.BFDQuestions.rows(answers);
  }
  return [['Priority',data.priority],['Industry',data.industry],['Location',placeLabel(data)],['Offering',data.offering],['Website',data.site],['Annual revenue',data.revenue],['In operation',data.years],['Role',data.role],['Start',data.when],['Budget',data.budget]];
}
// A question is a screen. The last three questions collect contact details.
Object.assign(paths,{
  mark:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  tag:'<path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="8" cy="9" r="1.3"/>',
  adduser:'<circle cx="9" cy="8" r="4"/><path d="M2 20c0-8 14-8 14 0m3-13v6m-3-3h6"/>',
  announce:'<path d="M3 9h4l13-5v16L7 15H3zM7 9v6l2 6h3l-2-5"/>',
  chart:'<path d="M4 20v-5m5 5v-9m6 9V7m5 13V3"/>',
  layers:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  expand:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6M4 4l6 6m4 4 6 6M4 20l6-6m4-4 6-6"/>',
  compass:'<circle cx="12" cy="12" r="9.5"/><path d="m16.5 7.5-3 6-6 3 3-6z"/>',
  box:'<path d="M3 7 12 2.5 21 7v10l-9 4.5L3 17zM3 7l9 4.5L21 7m-9 4.5v10M7.5 4.8l9 4.5"/>',
  case:'<rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 12q10 4 20 0m-10 1v3"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  person:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
  email:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  pencil:'<path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zm10-10 4 4"/>',
  building:'<path d="M2 21h20M5 21V4h10v17m0-12h5v12M8 8h3m-3 4h3m-3 4h3"/>'
});
const questions={
  priority:{label:'Priority',title:'What do you need the most <em>clarity</em> on right now?',hint:'Choose your biggest priority.',options:focusAreas,icons:['mark','tag','adduser','announce','chart','layers','people','expand','compass']},
  industry:{label:'Industry',title:'What <em>industry</em> are you in?',hint:'Choose the closest match.'},
  zip:{label:'Location',title:'What’s your business <em>ZIP code</em>?',hint:'We’ll fill in your city and state.',icon:'pin',placeholder:'5-digit ZIP code',attrs:'inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" title="Enter a five-digit US ZIP code."'},
  offering:{label:'Offering',title:'What do you <em>sell</em>?',options:['Products','Services','Both'],icons:['box','case','layers']},
  site:{label:'Website or social profile',title:'Where can I find you <em>online</em>?',hint:'Share your website or social profile. You can skip this question.',icon:'globe',placeholder:'yourbrand.com or @yourbrand',attrs:'autocomplete="url" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="180"'},
  revenue:{label:'Annual revenue',title:'What’s your annual <em>revenue</em>?',hint:'An estimate in US dollars is fine.',options:brackets},
  years:{label:'Years in operation',title:'How long have you been <em>in business</em>?',options:years},
  role:{label:'Role',title:'What’s your <em>role</em>?',options:['Founder / CEO','Executive','Team lead','Other']},
  when:{label:'Start date',title:'When would you like to <em>start</em>?',options:['Within 30 days','In 1–3 months','Just exploring']},
  budget:{label:'Budget',title:'Is <em>$2,500 a month</em> within your budget?',hint:'There’s no charge to apply.',options:['Yes, I’m ready','I need approval','Not right now']},
  firstName:{label:'First name',title:'What’s your <em>first name</em>?',icon:'person',placeholder:'First name',attrs:'autocomplete="given-name" autocapitalize="words" spellcheck="false" maxlength="100"'},
  lastName:{label:'Last name',title:'What’s your <em>last name</em>?',icon:'person',placeholder:'Last name',attrs:'autocomplete="family-name" autocapitalize="words" spellcheck="false" maxlength="100"' },
  email:{label:'Email address',title:'What’s your <em>email address</em>?',hint:'Use the address where you’d like to hear from me.',icon:'email',placeholder:'you@company.com',attrs:'autocomplete="email" spellcheck="false" autocapitalize="none" maxlength="254" pattern=".+@.+[.].{2,}"'}
};
const core=['priority','industry','zip','offering','site','revenue','years'];
const journey={audit:['calendar',...core,'firstName','lastName','email','review','done'],advisory:[...core,'role','when','budget','firstName','lastName','email','review','done']};
const editMode={audit:false,advisory:false};
const keyNow=(which=view)=>journey[which]?.[step[which]];
const answers=()=>view==='audit'?a:q;
function jumpTo(key){step[view]=journey[view].indexOf(key)}
function nextScreen(){
  if(editMode[view])jumpTo('review');
  else step[view]++;
  editMode[view]=false;
  render();
}
function previous(){
  if(editMode[view]){Object.assign(answers(),editMode[view].values);if(view==='audit'){time=editMode.audit.time;refresh()}editMode[view]=false;jumpTo(view==='audit'&&!time?'calendar':'review')}
  else step[view]=Math.max(0,step[view]-1);
  render();
}
function startEdit(key){
  if(keyNow()!=='review'||!journey[view].includes(key))return;
  if(key==='calendar')refresh()
  editMode[view]={values:copy(answers()),time};jumpTo(key);render();
}
function tracker(){
  const total=journey[view].length-2;
  const n=Math.min(step[view]+1,total);
  return `<div class="trail">
    ${step[view]||editMode[view]?btn(ico('prev')+(editMode[view]?'Cancel':'Back'),'back','previous'):''}
    <div class="rail" role="progressbar" aria-label="Form progress" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${total}"><i style="width:${n/total*100}%"></i></div>
    <span class="counter">${n} <span>of ${total}</span></span>
  </div>`;
}
function displayOptions(key,spec,data){
  const hasIcons=!!spec.icons;
  return `<div class="options ${hasIcons?'illustrated':''} ${spec.options.length>5?'many':'few'}" role="group" aria-labelledby="question-title">${spec.options.map((value,i)=>{
    const hotkey=String.fromCharCode(65+i),chosen=data[key]===value;
    return `<button type="button" class="answer" data-answer="${i}" data-key="${key}" aria-pressed="${chosen}" aria-keyshortcuts="${hotkey}">
      ${hasIcons?`<span class="glyph">${ico(spec.icons[i])}</span>`:''}
      <span class="answer-label">${esc(value)}</span>
      <kbd aria-hidden="true">${chosen?ico('check'):hotkey}</kbd></button>`;
  }).join('')}</div>`;
}
function typeAnswer(key,spec,data){
  const edit=!!editMode[view];
  if(key==='industry')return `<div class="industry-answer">
    <input type="hidden" name="industry" value="${esc(data.industry)}">
    ${btn(ico('building')+`<span>${esc(data.industry||'Select industry')}</span>`+ico('down'),'find-industry','industry-trigger','aria-haspopup="dialog" aria-controls="modal"')}
    ${data.industry?`<div class="advance">${submit(edit?'Save answer':'Continue')}</div>`:''}
  </div>`;
  return `<div class="entry"><div class="write-line">${ico(spec.icon)}<input type="${key==='email'?'email':'text'}" name="${key}" value="${esc(data[key])}" placeholder="${spec.placeholder}" aria-labelledby="question-title" ${key==='site'?'':'required'} ${spec.attrs}></div>
    ${key==='zip'?`<div id="place" role="status" aria-live="polite">${cityFields(data)}</div>`:''}
    <div class="advance">${submit(edit?'Save answer':key==='email'?'Review answers':'Continue')}
    ${key==='site'?btn('Skip','skip','skip'):'<small class="keyhint">or press <kbd>Enter</kbd></small>'}</div></div>`;
}
function intake(){
  const key=keyNow(),spec=questions[key],data=answers();
  const hint=spec.hint||'';
  return `<form id="intake" class="question-panel" data-question="${key}" data-options="${spec.options?.length||0}" aria-labelledby="question-title">
    ${tracker()}
    <div class="question-body">
      <div class="question-copy"><h2 tabindex="-1" id="question-title">${key==='budget'?'Is <em>'+rate(selectedProduct())+'</em> within your budget?':spec.title}</h2>
      ${hint?`<p>${hint}${spec.options?'<span class="keyhint"> You can also press a letter.</span>':''}</p>`:''}</div>
      ${spec.options?displayOptions(key,spec,data):typeAnswer(key,spec,data)}
    </div>
  </form>`;
}
function review(){
  const audit=view==='audit',data=answers();
  const rows=journey[view].filter(k=>questions[k]).map(k=>{
    const value=k==='zip'?placeLabel(data):data[k];
    return `<button type="button" class="review-line" data-revise="${k}" aria-label="Edit ${esc(questions[k].label)}. ${esc(value||'Skipped')}"><span>${esc(questions[k].label)}</span><b>${esc(value||'Skipped')}</b>${ico('pencil')}</button>`;
  }).join('');
  return `<form id="final-review" class="question-panel final-review">
    ${tracker()}
    <div class="question-body"><h2 tabindex="-1">${audit?'Review your <em>request</em>':'Review your <em>application</em>'}</h2>
    ${audit?auditInfo():''}
    <div class="review-list">${rows}</div>
    ${!audit&&offer('audit')&&data.budget==='Not right now'?`<p class="muted">You can still apply or start with ${btn(caption(offer('audit')),'alternative','link')}.</p>`:''}
    <div class="final-actions">${audit?'<small>'+caption(selectedProduct())+' · Your time is confirmed only after Christian approves it. No payment now.</small>':'<small>'+caption(selectedProduct())+' · No payment to apply.'+(selectedProduct().interval==='month'?' After the interview and approval, you can start a subscription that renews monthly until canceled.':'')+'</small>'}${submit(reviewMode?'Test submission':audit?'Submit request':'Submit application')}</div></div>
  </form>`;
}
function clientScreen(){
  const key=keyNow();
  if(key==='calendar')return calendar();
  if(key==='review')return review();
  if(key!=='done')return intake();
  if(reviewMode)return receipt('Test complete','Your answers passed validation. Nothing was saved, sent or booked.','<a class="primary adv-link" href="/brand-for-demand/admin">Back to admin</a>');
  return receipt(view==='advisory'?'Application received':'Request received',view==='advisory'?'Sign in with your application email to track your request. We’ll email you when it’s reviewed.':'Your time is pending approval. Sign in with your booking email to track your request.','<a class="primary adv-link" href="https://app.neilcreative.com/workspace">Open my portal</a>');
}
function selectAnswer(key,index){
  const value=questions[key]?.options?.[index];
  if(key!==keyNow()||!value)return;
  answers()[key]=value;
  nextScreen();
}
function chooseIndustry(value){
  if(keyNow()!=='industry'||!industries.includes(value))return;
  answers().industry=value;
  nextScreen();
}
function submitOne(data){
  const key=keyNow(),spec=questions[key];
  if(!spec||spec.options)return;
  if(key==='industry')return chooseIndustry(data.industry);
  if(key!=='site'&&!data[key])return toast('Please complete this field.');
  const dest=answers();
  if(key==='zip'){
    if(!/^\d{5}$/.test(data.zip)||!data.city||!stateCodes.includes(data.state))return toast('Check your ZIP code, city and state.');
    dest.city=data.city;dest.state=data.state;
  }
  dest[key]=data[key]||'';
  nextScreen();
}
document.addEventListener('keydown',event=>{
  if(modal.open&&keyNow()==='industry'&&!event.isComposing&&modal.querySelector('#industry-query')){
    const rows=Array.from(modal.querySelectorAll('.industry-row'));
    const n=rows.indexOf(event.target);
    if(event.key==='Enter'&&event.target.id==='industry-query'&&rows.length===1&&rows[0].dataset.industry!=='Other'){
      event.preventDefault();rows[0].click();return;
    }
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();
      if(event.key==='ArrowDown')rows[Math.min(n+1,rows.length-1)]?.focus();
      else if(n>0)rows[n-1].focus();
      else $('#industry-query').focus();
    }
    return;
  }
  if(view==='guest'||isAdmin()||modal.open||event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.isComposing||event.repeat)return;
  if(event.target.matches('input,textarea,select,[contenteditable]'))return;
  const key=keyNow(),spec=questions[key];
  if(!spec&&key!=='review')return;
  if(event.key==='ArrowLeft'&&(step[view]>0||editMode[view])){event.preventDefault();previous();return}
  if(!spec?.options||!/^[a-i]$/i.test(event.key))return;
  const i=event.key.toUpperCase().charCodeAt(0)-65;
  if(spec.options[i]){event.preventDefault();selectAnswer(key,i)}
});


function setting(key,name,values){
  return `<label class="field"><span>${name}</span><select data-setting="${key}">${selectOpts(values,draft[key])}</select></label>`
}
function clockOptions(value,end){
  return selectOpts(Array.from({length:96},(_,i)=>{
    let n=(i+(end?1:0))*15;
    return [n,n===1440?'Midnight':fmt(n*S.minute,{hour:'numeric',minute:'2-digit',hour12:true})];
  }),value);
}
function hourPair(key,p,i){
  return `<div class="interval"><select data-hours="${key}" data-i="${i}" data-edge="0" aria-label="Start time for ${key.length===1?week[key]:key}">${clockOptions(p[0],false)}</select><span>–</span><select data-hours="${key}" data-i="${i}" data-edge="1" aria-label="End time for ${key.length===1?week[key]:key}">${clockOptions(p[1],true)}</select>
    ${btn(ico('x'),'remove-interval','icon',`data-key="${key}" data-i="${i}" aria-label="Remove time range"`)}</div>`;
}
const ranges=k=>k.length===1?draft.week[k]:draft.dates[k];
function hours(key){
  const list=ranges(key),isDay=key.length===1;
  return `<div class="hours">
    <div class="row"><label class="toggle"><input type="checkbox" data-toggle="${key}" ${list.length?'checked':''}><i></i>${isDay?week[key]:dayLabel(key)}</label>
      <div class="tools">${list.length?btn(ico('plus'),'add-interval','icon',`data-key="${key}" aria-label="Add hours"`):'<small>Unavailable</small>'}${isDay?(list.length?btn(ico('copy'),'copy','icon',`data-key="${key}" aria-label="Copy ${week[key]} hours"`):''):btn(ico('x'),'remove-date','icon',`data-key="${key}" aria-label="Remove date override"`)}</div></div>
    ${list.length?`<div class="pairs">${list.map((p,i)=>hourPair(key,p,i)).join('')}</div>`:''}
    <small class="error" data-error="${key}" hidden>Choose an end after the start. Time ranges can’t overlap.</small>
  </div>`;
}
function availability(){
  const mins=n=>[n,n+' min'];
  return `<section class="admin settings-screen"><div class="adminhead"><div>${title('Availability')}<p>Eastern time · Separate hours for each service</p></div>
      ${btn('Refresh','reload','app-preview')}</div>
    ${schedulePicker()}
    <p class="nc-info">${kind==='audit'?'Approved applicants pay before choosing an audit time.':kind==='client'?'Enable session requests in a client’s profile. You approve each time. No checkout is required.':'Invited applicants choose a free 30-minute interview.'} All calendars block confirmed appointments.</p>
    <div class="layout">
      <article class="box rules"><h3>${categories[kind]}</h3>
        <div class="connection">${ico('calendar')}<div><b>Google Calendar</b><span>christian@neilcreative.com</span><small>${db.connected&&db.gmail?'Connected':'<a href="/api/bfd?login=connect">Reconnect Google</a>'}</small></div></div>
        <div class="pair">
          ${setting('length','Session length',(kind==='interview'?[30]:[30,45,60,75,90,120]).map(mins))}
          ${setting('buffer','Buffer after',[0,15,30,45,60].map(mins))}
          ${setting('notice','Minimum notice',[0,1,2,4,8,12,24,48,72].map(n=>[n,n===0?'None':n===1?'1 hour':n+' hours']))}
          ${setting('window','Book ahead',[7,14,21,30,42].map(n=>[n,n+' days']))}
        </div>
        <p class="muted" id="count" aria-live="polite"></p>
      </article>
      <article class="box weekly"><h3>Weekly hours</h3><p>Set recurring hours or add a break with the plus button.</p>
        ${[1,2,3,4,5,6,0].map(k=>hours(String(k))).join('')}
      </article>
      <article class="box overrides"><h3>Specific dates</h3><p>Block a day or replace your usual hours.</p>
        <form id="dateform" class="newdate"><input type="date" name="date" aria-label="Specific date" required min="${today}" max="${lastDay}" value="${S.addDays(today,1)}"><button class="secondary">Add date</button></form>
        ${Object.keys(draft.dates).sort().map(hours).join('')}
      </article>
    </div>
    <article class="box products"><div class="product-head"><h3>${db.published?'Bookings open':'Waitlist on'}</h3>${btn(db.published?'On':'Off','publish','publish-toggle','role="switch" aria-label="Public bookings" aria-checked="'+!!db.published+'" '+(db.published||db.connected&&db.gmail&&db.payments&&db.sheetReady&&choices().length?'':'disabled'))}</div>
    <p>Google Calendar · ${db.connected?'Connected':'Reconnect'}<br>Gmail · ${db.gmail?'Sending authorized':'Reconnect'}<br>Stripe · ${db.payments?'Prices verified':'Check connection'}</p>
    <a class="link" href="/brand-for-demand/onboarding?review=1">Preview application</a></article>
    ${copyAlert()}${submissionSettings()}
    <article class="box products"><a class="link" href="/admin#plans">Manage products &amp; plans</a></article>
    <div class="crmfoot"><small>Neil Creative</small>${btn('Sign out','logout','link')}</div>
    <div class="adminbottom">${btn('Discard edits','discard','link',changed?'':'disabled')}${btn('Save '+categories[kind].toLowerCase(),'save','primary',changed?'':'disabled')}</div>
  </section>`;
}
function validateDraft(){
  let first=null;
  for(const el of main.querySelectorAll('[data-error]')){
    const list=ranges(el.dataset.error);
    el.hidden=!list.some(([a,b],i)=>a>=b||list.some(([x,y],j)=>j!==i&&a<y&&x<b));
    if(!el.hidden&&!first)first=el;
  }
  return first;
}
function ordered(){
  const cfg=copy(draft);
  for(const intervals of [...cfg.week,...Object.values(cfg.dates)])intervals.sort((a,b)=>a[0]-b[0]);
  return cfg;
}
function updateDraft(redraw=true){
  changed=JSON.stringify(draft)!==JSON.stringify(rules());
  if(redraw)main.innerHTML=availability();
  const cfg=ordered();
  const invalid=validateDraft()||!S.valid(cfg);
  main.querySelectorAll('[data-act="save"],[data-act="discard"]').forEach(b=>b.disabled=!changed);
  if($('#count'))$('#count').textContent=invalid?'Check the highlighted hours.':S.available(cfg,REVIEW.grid,REVIEW.now,collectBookings()).length+' open times in the next '+cfg.window+' days after calendar conflicts.';
}
function saveHours(){
  const bad=validateDraft(),cfg=ordered();
  if(bad||!S.valid(cfg)){bad?.scrollIntoView({block:'center'});return toast('Please fix the highlighted hours.')}
  return sendAdmin('hours',{kind,settings:cfg});
}
function showDialog(heading,body){
  modal.innerHTML=`<div class="dialoghead"><h2 id="dialog-title">${heading}</h2>${btn(ico('x'),'close','icon','aria-label="Close"')}</div>${body}`;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function manage(action,d){
  const k=d.key;
  if(action==='save')return saveHours();
  if(action==='discard'){draft=copy(rules());return updateDraft()}
  if(action==='remove-date')delete draft.dates[k];
  else if(action==='remove-interval')ranges(k).splice(+d.i,1);
  else if(action==='add-interval'){
    const list=ranges(k);
    if(list.length>=8)return toast('You can set up to eight intervals per day.');
    // Offer another interval after existing hours, or split a long day for lunch.
    const [a,b]=list.at(-1);
    if(b-a>=240){
      const midpoint=a+Math.floor((b-a)/30)*15;
      list.at(-1)[1]=midpoint;
      list.push([midpoint+30,b]);
    }else if(b<=1350)list.push([b+30,Math.min(b+150,1440)]);
    else if(list[0][0]>=90)list.unshift([Math.max(0,list[0][0]-150),list[0][0]-30]);
    else return toast('Shorten an interval first to make room.');
  }else if(action==='copy'){
    return showDialog('Copy hours',`<form id="copyform" class="flow"><p>Use ${week[k]}’s hours on these days.</p><input type="hidden" name="source" value="${k}">
      ${[1,2,3,4,5,6,0].filter(i=>i!==+k).map(i=>`<label class="check"><input type="checkbox" name="days" value="${i}" ${i>0&&i<6?'checked':''}>${week[i]}</label>`).join('')}${submit('Apply hours')}</form>`);
  }else return;
  updateDraft();
}
const dueNow=p=>p.follow&&p.follow<=today&&p.stage!=='Closed';
const initials=s=>s.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('').toUpperCase();
const badge=s=>`<span class="badge ${s.replaceAll(' ','-')}">${s}</span>`;
function clientItem(p){
  const list=p.items.filter(r=>!type||r.type===type);
  if(!list.length)return;
  const filter={Pending:'pending',Booked:'approved',Declined:'declined',Withdrawn:'withdrawn',Cancelled:'cancelled'}[stage];
  if(filter)return list.find(r=>r.type==='audit'&&r.status===filter);
  if(stage&&p.stage!==stage)return;
  return list.find(i=>i.status==='pending')||list.find(i=>i.status==='approved')||list[0];
}
function matches(p){
  if(!clientItem(p)||(due&&!dueNow(p)))return false;
  return !search||[p.name,p.email,p.notes,...p.items.map(i=>[i.name,i.email,i.product?.name,i.company,i.goal,i.site,i.priority,i.industry,i.offering,placeLabel(i)].join(' '))].join(' ').toLowerCase().includes(search.toLowerCase().trim());
}
function directoryPeople(){
  const deleted=new Set(db.deletedClientRefs||[]);
  return db.people.filter(p=>!deleted.has(p.email||p.id));
}
function queue(){
  const people=directoryPeople();
  const result=people.filter(matches).sort((a,b)=>Number(!!dueNow(b))-Number(!!dueNow(a))||b.items[0].created-a.items[0].created);
  const rows=result.map(p=>{
    const item=clientItem(p);
    const state=stages.includes(stage)?p.stage:item.status==='pending'?'Pending':(advShort[item.phase]||auditLabels[item.status]||p.stage);
    return `<button class="client" data-client="${p.id}">
      <span class="person"><span class="avatar">${esc(initials(p.name))}</span><span><b>${esc(p.name)}</b><small>${esc(p.email)}</small></span></span>
      <span class="service">${esc(item.product?.name||service[item.type])}<small>${item.requestedStart?dateTime(item.requestedStart,S.zone):esc(item.company||item.site||'')}</small></span>
      ${badge(state)}<span class="follow ${dueNow(p)?'overdue':''}">${p.follow&&p.stage!=='Closed'?(p.follow===today?'Today':dayLabel(p.follow)):'—'}</span>${ico('next')}</button>`;
  }).join('');
  const clear=search||type||stage?`<div class="clear-line"><span>${result.length} of ${people.length} clients</span>${btn('Clear filters','clear','link')}</div>`:'';
  return `${clear}<div class="listhead"><span>Client (${result.length})</span><span>Service</span><span>Status</span><span>Follow-up</span></div>${rows||`<div class="empty">${due&&!search&&!stage&&!type?'No follow-ups due.':'No clients match these filters.'}</div>`}`;
}
function crm(){
  const people=directoryPeople(),count=people.filter(dueNow).length;
  return `<section class="admin client-admin">
    ${decisionsDue()?pendingLink():''}
    <div class="adminhead"><div>${title('Contacts')}</div>${btn(ico('plus')+'Add client','new')}</div>
    <article class="box crm">
    <div class="client-scope" role="group" aria-label="Client list">
      ${btn('All contacts · '+people.length,'clear','scope',`aria-pressed="${!due}"`)}
      ${btn('Follow-ups · '+count,'due','scope',`aria-pressed="${due}"`)}
    </div>
    <div class="filters"><label>${ico('search')}<input type="search" id="search" aria-label="Search clients" value="${esc(search)}" placeholder="Search clients"></label>
    <select id="type" aria-label="Service">${selectOpts([['','All services'],...Object.entries(service)],type)}</select>
    <select id="stage" aria-label="Status">${selectOpts([['','All statuses'],['Pending','Pending approval'],'Booked','Declined','Withdrawn','Cancelled',...stages],stage)}</select>
    </div>
    <div id="queue">${queue()}</div></article>
    <div class="crmfoot"><a class="link" href="/brand-for-demand/onboarding?review=1">Preview application</a> · <a class="link" href="/admin#companies">Companies</a></div>
  </section>`;
}
function clientDialog(key='',entry=''){
  editing=key;
  const p=db.people.find(p=>p.id===key)||{items:[],stage:'New'};
  const openItem=(entry&&p.items.find(r=>r.id===entry))||p.items[0];
  const history=p.items.map(r=>`<details ${r===openItem?'open':''}><summary>${esc(r.product?.name||service[r.type])} · ${r.phase?advLabel[r.phase]+' · ':r.status?auditLabels[r.status]+' · ':''}${fmt(r.created,{month:'short',day:'numeric'},S.zone)}</summary>
    ${summary([[r.status==='approved'?'Session':'Requested',r.requestedStart?dateTime(r.requestedStart,S.zone)+' · '+r.length+' min':''],['Business',r.company],...intakeRows(r),[r.question||(r.type==='audit'?'Goal':'Decision'),r.goal]])}
    ${r.status==='approved'&&r.payment?'<p>Paid · '+rate(r.product)+'</p>':r.type==='audit'&&r.delivery==='pending'?btn('Retry delivery','retry','secondary',reviewAttrs(r)):r.status==='approved'?'<p>Awaiting payment · '+rate(r.product)+'</p>'+(r.start>Date.now()?btn('Resend pay link','retry','secondary',reviewAttrs(r)):''):''}
    ${r.phase?advAction('Review application','review',r,'secondary'):''}
    ${r.status==='pending'?btn('Review request','review-audit','secondary',`data-id="${r.id}"`):''}
  </details>`).join('');
  showDialog(key?'Client details':'Add client',`<form class="flow" id="client">
    ${contact(p)}
    ${key?history:`<label class="field">Service<select name="service">${selectOpts(choices().map(p=>[p.id,p.name]),'audit')}</select></label>`}
    <div class="pair"><label class="field">Follow-up status<select name="stage">${selectOpts(stages,p.stage)}</select></label>${field('follow','Next follow-up',p,'','date')}</div>
    ${field('notes','Private notes',p,'Add context or next steps…','area')}
    ${submit(key?'Save changes':'Add client')}</form>
    ${key?'<a class="link" href="/admin#clients/'+encodeURIComponent(key)+'">Manage client profile</a>':''}`);
}

function navigateCalendar(selected){
  $('#content').innerHTML=calendar();
  if(selected)main.querySelector(selected)?.focus({preventScroll:true});
}
function capture(form){
  return Object.fromEntries(Array.from(new FormData(form),([k,v])=>[k,v.trim()]));
}
function checkForm(form){
  for(const input of form.querySelectorAll('input[required],textarea[required]')){
    if(!input.value.trim()){input.setCustomValidity('Please complete this field.');input.reportValidity();return false}
  }
  return true;
}
function resetFilters(){search='';type='';stage='';due=false}
document.addEventListener('input',e=>{
  const el=e.target;
  el.setCustomValidity?.('');
  if(el.id==='search'){search=el.value;$('#queue').innerHTML=queue();return}
  if(el.id==='industry-query'){$('#industry-list').innerHTML=industryResults(el.value);$('#industry-list').scrollTop=0;return}
  if(el.form?.id==='intake'&&el.name){
    const dest=view==='audit'?a:q;
    if(el.name==='zip')return updatePlace(el,dest);
    dest[el.name]=el.value;

  }
});
document.addEventListener('change',e=>{
  const el=e.target,d=el.dataset;
  if(el.form?.id==='intake'&&el.name){
    const dest=view==='audit'?a:q;
    if(el.name==='zip')return updatePlace(el,dest);
    dest[el.name]=el.value;
  }
  if(el.id==='zone'||el.id==='zone-desktop'){
    tz=el.value;refresh();navigateCalendar('#'+el.id);
  }else if(d.setting){
    draft[d.setting]=Number(el.value);updateDraft(false);
  }else if(d.toggle){
    const target=ranges(d.toggle);
    target.splice(0,target.length,...(el.checked?[[540,1020]]:[]));updateDraft();
  }else if(d.hours){
    ranges(d.hours)[d.i][d.edge]=Number(el.value);updateDraft(false);
  }else if(['type','stage'].includes(el.id)){
    if(el.id==='type')type=el.value;else stage=el.value;
    $('#queue').innerHTML=queue();
  }
});
document.addEventListener('submit',e=>{
  e.preventDefault();if(busy)return;const f=e.target;if(!checkForm(f))return;
  const data=capture(f);
  if(f.id==='audit-report'&&admin&&modal.open){
    const mode=e.submitter?.value==='publish'?'publish':'draft';
    return sendAdmin('auditReport',{id:f.dataset.id,mode,text:data.results});
  }
  if(f.id==='product-form')return saveProduct(data);
  if(f.id==='dateform'){
    if(data.date in draft.dates)return toast('This date is already listed.');
    draft.dates[data.date]=[];updateDraft();
    main.querySelector(`[data-toggle="${data.date}"]`)?.scrollIntoView({block:'center'});return;
  }
  if(f.id==='copyform'){
    const days=new FormData(f).getAll('days');
    if(!days.length)return toastInDialog('Choose at least one day.');
    for(const k of days)draft.week[k]=copy(draft.week[data.source]);
    modal.close();return updateDraft();
  }
  if(f.id==='client')return sendAdmin('client',{data,id:editing});
  if(f.id==='intake')return submitOne(data);
  if(f.id==='final-review')return submitReview();
});
function toastInDialog(message){
  let p=modal.querySelector('[role="alert"]');if(!p){p=document.createElement('p');p.className='error';p.setAttribute('role','alert');modal.querySelector('form').append(p)}
  p.textContent=message;p.scrollIntoView({block:'nearest'});
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button,a[data-act]');if(!b||b.disabled)return;
  const d=b.dataset,act=d.act;
  if(busy)return;
  if(admin&&act?.startsWith('intake-')&&canReview()){
   const r=itemsWhere(x=>x.id===d.id)[0]?.item;
   if(!r)return;
   if(act==='intake-report'&&r.auditCompletedAt){
    return showDialog('Audit results','<form id="audit-report" class="flow" '+reviewAttrs(r)+'><b>'+esc(r.name)+'</b><p>'+esc(r.email)+' · '+esc(dateTime(r.start,S.zone))+'</p><label>Results<textarea name="results" rows="10" maxlength="10000" required>'+esc(r.reportDraft??r.report?.text??'')+'</textarea></label><p>Only published results appear in this client’s dashboard and files. Saving a draft leaves any published version visible.</p><button class="secondary" type="submit" value="draft">Save draft</button><button type="submit" class="primary" value="publish">Publish to client</button></form>'+(r.report?btn('Unpublish results','intake-hide','link',reviewAttrs(r)):''));
   }
   if(act==='intake-hide'&&r.report&&modal.open)return sendAdmin('auditReport',{id:r.id,mode:'hide'});
   if(act==='intake-review'&&r.application)return reviewIntake(r);
   if(!Object.hasOwn(decisions,d.choice))return;
   if(act==='intake-pick'){
    const msg=d.choice==='complete'?'Confirm the audit took place. This unlocks the first-month credit if approved for advisory.':'This will update the portal and email '+esc(r.email)+'. No payment will be taken.';
    return showDialog(decisions[d.choice]+'?', '<p>'+esc(r.name)+'</p><p>'+msg+'</p>'+btn('Confirm','intake-confirm','primary',reviewAttrs(r)+' data-choice="'+d.choice+'"')+btn('Cancel','close','link'));
   }
   if(act==='intake-confirm'&&modal.open)return sendAdmin(d.choice==='complete'?'auditComplete':d.choice==='retry'?'retry':'decide',{id:r.id,decision:d.choice});
  }
  if(admin&&act==='availability-kind'&&Object.hasOwn(categories,d.kind)){
   if(kind===d.kind)return;
   if(changed)return toast('Save or discard your current changes before switching.');
   kind=d.kind;draft=copy(rules());agendaDay='';render(false);return
  }
  if(admin&&act?.startsWith('private-')){
   const action=act.slice(8),r=privateQueue().find(x=>x.id===d.id);
   if(!r||!['confirmSession','declineSession','retrySession'].includes(action))return;
   const message=action==='confirmSession'?'Create a Google Meet invitation and email this client? No payment will be requested.':action==='declineSession'?'Email the client that this time is unavailable?':'Retry sending the calendar invitation or decision?';
   return showDialog('Client session','<p>'+esc(r.name)+' · '+esc(dateTime(r.requestedStart,S.zone))+'</p><p>'+message+'</p>'+btn('Confirm','session-ok','primary','data-command="'+action+'" data-id="'+esc(r.id)+'"')+btn('Cancel','close','link'))
  }
  if(admin&&act==='session-ok'&&modal.open&&['confirmSession','declineSession','retrySession'].includes(d.command))return sendAdmin(d.command,{id:d.id});
  if(act==='exit')return location.assign(reviewMode?home+'/admin':home);
  if(act==='reload')return location.reload();
  if(act==='publish'&&admin){
    if(db.published)return sendAdmin('publish',{active:false});
    if(changed)return toast('Save your hours before opening bookings.');
    return showDialog('Open public bookings?',`<p>This replaces the waitlist for active services. Visitors can submit real requests. You’ll still approve each booking and payment link.</p><div class="buttonrow">${btn('Open to the public','publish-confirm','primary')}${btn('Keep waitlist','close','link')}</div>`);
  }
  if(act==='publish-confirm'&&admin&&view==='settings'&&modal.open)return sendAdmin('publish',{active:true});
  if(act==='logout')return sendAdmin('logout');
  if(act==='sheet-check'&&admin)return showDialog('Check delivery?',`<p>This sends one labeled test to your sheet and christian@neilcreative.com. It doesn’t create a client or booking.</p><div class="buttonrow">${btn('Send test','check-confirm','primary')}${btn('Cancel','close','link')}</div>`);
  if(act==='check-confirm'&&admin&&modal.open)return sendAdmin('sheet-check');
  if(act==='sheet-create'||act==='sync-copies')return sendAdmin(act);
  if(act==='retry')return sendAdmin('retry',{id:d.id});
  if(view==='guest')return guestAction(d);
  if(act?.startsWith('adv-'))return advisorAction(d);
  if(act?.startsWith('product-'))return productAction(d);
  if(d.product)return chooseProduct(d.product);
  if(d.view){
    if(d.view===view){window.scrollTo(0,0);return}
    if(view==='settings'&&changed){
      showDialog('Save your changes?',`<p>Save the changes to this schedule?</p><div class="buttonrow">${btn('Save & continue','save-go','primary',`data-next="${d.view}"`)}${btn('Discard edits','discard-go','link',`data-next="${d.view}"`)}</div>`);return;
    }
    return switchView(d.view);
  }
  if(d.client&&canReview())return clientDialog(d.client,d.entry);
  if(view==='calendar'&&(d.agenda||act?.startsWith('agenda-')))return changeAgenda(d);
  if(d.answer!==undefined){
    if(e.detail>1)return;
    return selectAnswer(d.key,Number(d.answer));
  }
  if(d.revise)return startEdit(d.revise);
  if(d.day){
    if(chosen!==d.day)time=null;chosen=d.day;navigateCalendar(`[data-day="${chosen}"]`);
    if($('.timelist').getBoundingClientRect().bottom>window.innerHeight-75)$('.times').scrollIntoView({block:'center'});
    return;
  }
  if(d.time){
    time=Number(d.time);navigateCalendar(`[data-time="${d.time}"]`);
    if($('.bar').getBoundingClientRect().bottom>window.innerHeight)$('.bar').scrollIntoView({block:'end'});
    return;
  }
  if(d.clock){clock24=d.clock==='24';return navigateCalendar(`[data-clock="${d.clock}"]`)}
  if(!act)return;
  if(act==='close'){productDraft=removing='';reviewId='';confirmDeny='';return modal.close()}
  if(act==='find-industry'){
    showDialog('Select industry',`<div class="industry-picker">
      <div class="industry-filter">${ico('search')}<input type="search" id="industry-query" aria-label="Search industries" aria-controls="industry-list" placeholder="Search industries" autocapitalize="off" autocomplete="off" spellcheck="false"></div>
      <div id="industry-list" role="group" aria-label="Industries">${industryResults()}</div>
    </div>`);
    const current=modal.querySelector('.industry-row[aria-pressed="true"]');
    if(answers().industry&&current)current.scrollIntoView({block:'nearest'});
    if(window.matchMedia?.('(pointer:fine)').matches)$('#industry-query').focus({preventScroll:true});
    return;
  }
  if(act==='pick-industry'&&modal.open&&keyNow()==='industry'&&industries.includes(d.industry)){
    modal.close();return chooseIndustry(d.industry);
  }
  if(act==='edit-place'){
    $('#place').innerHTML=cityFields(view==='audit'?a:q,true);
    $('#place input[name="city"]').focus();return;
  }
  if(act==='save-go'||act==='discard-go'){
    modal.close();
    if(act==='save-go')return sendAdmin('hours',{kind,settings:ordered()},d.next);
    else{draft=copy(rules());changed=false}
    return switchView(d.next);
  }
  if(act==='next'||act==='prev'){
    month=shift(month,act==='next'?1:-1);
    chosen=Object.keys(dates).find(k=>k.startsWith(month))||'';time=null;
    return navigateCalendar(`[data-act="${act}"]:not(:disabled), [data-day="${chosen}"]`);
  }
  if(act==='queue-approve'||act==='queue-decline')return queueAction(d.id,act);
  if(act==='review-audit')return showRequest(d.id);
  if(act==='approve-audit')return sendAdmin('approve',{id:d.id});
  if(act==='decline-prompt')return decisionPrompt(d.id,'declined');
  if(act==='decline-audit')return sendAdmin('deny',{id:d.id});
  if(view==='settings')return manage(act,d);
  if(act==='new'&&view==='clients')return clientDialog();
  if((act==='due'||act==='clear')&&view==='clients'){
    if(act==='clear')resetFilters();else due=!due;
    const next=due?'due':'clear';
    main.innerHTML=crm();
    main.querySelector(`[data-act="${next}"]`)?.focus({preventScroll:true});
    return;
  }
  if(act==='details'&&time)return nextScreen();
  if(act==='back')return previous();
  if(act==='change')return startEdit('calendar');
  if(act==='skip'&&keyNow()==='site'){answers().site='';return nextScreen()}
  if(act==='alternative'){
    for(const k of [...core,'city','state','firstName','lastName','email'])if(!a[k]&&q[k])a[k]=q[k];
    return switchView('audit');
  }
  render();
});

const requestedPerson=admin&&location.pathname==='/admin/contacts'?params.get('person'):null;
if(admin)view=sections[location.pathname.split('/').pop()]||'requests';
else if(invite)view='guest';
else{
 const p=choices().find(x=>x.id===params.get('service'))||choices()[0];
 view=p?.flow||'audit';if(p)chosenProducts[view]=p.id;
}
refresh();render(false);
if(requestedPerson&&view==='clients'&&directoryPeople().some(p=>p.id===requestedPerson)){
 clientDialog(requestedPerson);
}
// Poll only while Pipeline is visible. Do not interrupt a review or use a
// response that predates an approval. Calendar end times can change the queue
// even if no one writes to the database.
if(admin&&window.setInterval){
 let checking=false;
 const paused=()=>document.hidden||busy||changed||modal.open||view!=='requests';
 async function syncPipeline(){
  if(checking||paused())return;
  checking=true;
  const current=db;
  try{
   const due=db.pipeline.nextChange&&db.pipeline.nextChange<=Date.now();
   const update=await api(null,due?null:db.version);
   if(current!==db||paused())return;
   if(update.login)return location.reload();
   if(update.unchanged&&!due)return;
   const folds=[...main.querySelectorAll('details[open]')].map(x=>x.dataset.fold);
   const y=main.scrollTop;
   db=update;REVIEW.grid=db.grid;REVIEW.now=db.now;
   refresh();render(false);
   for(const el of main.querySelectorAll('details'))el.open=folds.includes(el.dataset.fold);
   main.scrollTop=y;
  }catch{if(!paused())toast('Unable to refresh Pipeline. Retrying shortly.')}
  finally{checking=false}
 }
 window.setInterval(syncPipeline,30000);
 document.addEventListener('visibilitychange',syncPipeline);
}
window.addEventListener('beforeunload',e=>{if(admin&&changed){e.preventDefault();e.returnValue=''}});
window.addEventListener('pageshow',e=>{if(e.persisted&&admin)location.reload()});
})().catch(()=>{document.querySelector('#main').innerHTML='<div class="guest-card">Please refresh to reconnect. <a href="/brand-for-demand">Return to Neil Creative</a></div>'});
