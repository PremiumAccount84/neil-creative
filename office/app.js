'use strict';
const $=s=>document.querySelector(s),main=$('main'),nav=$('nav'),modal=$('dialog');
const paths={clients:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 3 0 7M19 15q3 1 3 6',payments:'M3 5h18v14H3zM3 10h18M7 15h4',plans:'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',more:'M4 6h16M4 12h16M4 18h16',refresh:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',exit:'M11 4H4v16h7M9 12h12m-5-5 5 5-5 5',back:'M20 12H4m7-7-7 7 7 7',close:'M5 5l14 14M19 5 5 19',plus:'M5 12h14M12 5v14',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',right:'M9 6l6 6-6 6'};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
const esc=x=>String(x??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const btn=(t,a,i='',cls='btn')=>'<button type="button" class="'+cls+'" data-act="'+a+'" data-key="'+esc(i)+'">'+t+'</button>';
const tool=(t,a)=>'<button class="icon" title="'+t+'" aria-label="'+t+'" data-act="'+a+'">'+icon(a)+'</button>';
const link=(url,t)=>'<a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+t+'</a>';
const money=(n,c='usd')=>n==null?'Custom':new Intl.NumberFormat('en-US',{style:'currency',currency:c,minimumFractionDigits:n%100?2:0}).format(n/100);
const fee=x=>money(x.amount,x.currency)+(x.interval&&x.interval!=='once'?' / '+x.interval:'');
const date=(n,detail=false)=>n?new Date(n).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',...(detail?{hour:'numeric',minute:'2-digit'}:{})}):'';
const tag=(t,c='')=>'<span class="pill '+c+'">'+esc(t)+'</span>';
const empty=t=>'<div class="empty">'+esc(t)+'</div>';
const pair=(t,v)=>'<div><dt>'+esc(t)+'</dt><dd>'+v+'</dd></div>';
const route=()=>location.hash.slice(1).split('/');
const navigate=(page)=>{if(location.hash==='#'+page)render();else location.hash=page};
const pages={companies:'Companies',home:'Home',clients:'Clients',payments:'Payments',plans:'Products',more:'More'};
let db,person,saveTask,working=false,toastId,loading=false,filter='',query='';
function toast(t){const n=$('#toast');clearTimeout(toastId);n.textContent=t;n.hidden=false;toastId=setTimeout(()=>n.hidden=true,4500)}
async function call(url,body){
 const res=await fetch(url,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await res.json();
 if(res.status===401){signIn();throw Error('Please sign in again.')}
 if(!res.ok)throw Error(data.error||'Could not save changes. Refresh and try again.');
 return data
}
function signIn(){
 db=person=null;modal.close();nav.hidden=true;$('#actions').innerHTML='';
 main.innerHTML='<section class="intro"><div class="kicker">'+icon('lock')+' Owner access</div><h1>Neil Creative Admin</h1><p>Sign in with your Neil Creative Google account. When the booking dashboard opens, return to this tab.</p><a id="login" target="_blank" rel="noopener noreferrer" href="/api/bfd?login=owner" class="btn primary">Continue with Google</a></section>';
 $('#login').onclick=()=>{
   if(!$('#continue'))$('#login').insertAdjacentHTML('afterend','<button id="continue" class="btn" data-act="refresh">I’ve signed in</button>')
 }
}
async function load(){
 if(loading)return;
 loading=true;
 try{
  const result=await call('/api/office');
  db=result;db.map=new Map(db.clients.map(p=>[p.ref,p]));
  db.clients.sort((a,b)=>Number(!!b.portal)-Number(!!a.portal)||(b.activity[0]?.at||0)-(a.activity[0]?.at||0)||a.name.localeCompare(b.name));
  render(false)
 }catch(e){if(!$('#login')){db=null;nav.hidden=true;main.innerHTML='<section class="intro"><h2>Couldn’t load records</h2><p>'+esc(e.message)+'</p>'+btn('Try again','refresh')+'</section>'}}
 finally{loading=false}
}
function render(scroll=true){
 if(!db)return;
 modal.close();person=null;
 const [tab,key]=route(),view=Object.hasOwn(pages,tab)?tab:'home';
 nav.hidden=false;
 nav.innerHTML=officeNav(view==='companies'?'clients':view==='plans'?'payments':view==='more'?'home':view,db.requests);
 $('#actions').innerHTML='<small class="desktop">Updated '+esc(date(db.at,true))+'</small>'+tool('Refresh records','refresh')+tool('Sign out','exit');
 const p=key&&db.clients.find(q=>key===clientKey(q)||key===q.local);
 if(view==='companies'){
  const company=db.companies.find(c=>c.id===key);
  if(company)companyPage(company);else companiesPage();
 }
 else if(view==='clients'&&p)profile(p);
 else if(view==='home')overview();
 else if(view==='more')more();
 else listScreen(view);
 if(view==='payments')main.querySelector('.split').insertAdjacentHTML('afterend','<div class="links"><a class="btn" href="#plans">Products & plans</a></div>');
 if(db.issues.length){
  const notice='<details class="notice warn sync-issue"'+(view==='more'?' open':'')+'><summary>Some records may be missing</summary><p>'+esc(db.issues.join(' '))+'</p><div class="links">'+btn('Retry','refresh')+link('https://dashboard.stripe.com/payments','Open Stripe ↗')+'</div></details>';
  const field=main.querySelector?.('.field');
  if(field)field.insertAdjacentHTML('beforebegin',notice);
  else main.insertAdjacentHTML('beforeend',notice);
 }
 if(scroll){window.scrollTo(0,0);main.focus({preventScroll:true})}
}
const clientKey=p=>p.portal?.key||p.local||p.customers?.[0]||p.orders[0]?.id||db.ledger.find(x=>x.ref===p.ref)?.id||p.services[0]?.sub||p.due[0]?.id||'contact-'+db.clients.indexOf(p);
const detailPath=p=>'clients/'+clientKey(p);
// Both counters and rows use the same eligibility rules, including the Eastern business date.
const needsFollow=p=>!!p.follow&&p.follow<=db.today&&p.stage!=='Closed'&&!p.deleted;
const peopleFilters={
 'Everyone':()=>true,
 'Follow-ups due':needsFollow,
 'Payment due':p=>p.due.length>0,
 'All clients':p=>!p.prospectOnly,
 'Client portals':p=>!!(p.portal||p.workspace),
 'Active plans':p=>p.services.some(s=>s.sub),
 'Prospects':p=>p.prospectOnly||!(p.portal||p.stage==='Active'||p.services.length||p.due.length),
 'Deleted':p=>p.deleted
};
const quickContacts=[['Everyone','All'],['Follow-ups due','Follow-ups'],['Payment due','Payment due']];
function contactCounts(people){
 return '<div class="metrics pulse" role="group" aria-label="Quick filters">'+
  quickContacts.map(([key,label])=>
   '<button class="metric" type="button" data-act="filter" data-key="'+key+'" aria-pressed="'+(filter===key)+'"><strong>'+
    people.filter(peopleFilters[key]).length+'</strong><small>'+label+'</small></button>').join('')+'</div>';
}
function personStatus(p){
 if(p.deleted)return tag('Deleted');
 if(p.due.length)return tag('Payment due','warn');
 if(needsFollow(p))return p.follow===db.today?tag('Follow up','warn'):tag('Overdue','attention');
 if(p.stage==='Closed')return tag('Closed');
 const plans=p.services.filter(s=>s.sub);
 if(plans.some(s=>/^(past due|unpaid|payment issue|incomplete)$/i.test(s.status)))return tag('Check billing','warn');
 if(plans.some(s=>s.ending||s.status==='Ending'))return tag('Ending','warn');
 if(plans.some(s=>/^(active|enrolled|trialing)$/i.test(s.status)))return tag('Active plan','good');
 if(plans.length)return tag('Plan');
 if(p.portal||p.stage==='Active')return tag('Active','good');
 if(p.services.length||p.paidHistory)return tag('Paid','good');
 return tag(p.stage||(p.prospectOnly?'Prospect':'Contact'),p.stage==='New'?'fresh':'');
}
function personListRow(p,swipe=true){
 const detail=(!swipe&&p.due.length?p.due.map(x=>fee(x)).join(' · '):'')||p.company||p.email||p.portal?.title||p.activity[0]?.text||'';
 const follow=p.follow&&p.stage!=='Closed'&&!p.deleted?
   '<small class="follow-date'+(needsFollow(p)?' attention':'')+'">'+
   (p.due.length?'Follow up · ':'')+(p.follow===db.today?'Today':new Date(p.follow+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}))+'</small>':'';
 const row='<button type="button" class="row person-row" data-act="client" data-key="'+esc(p.ref)+'">'+
   '<span class="avatar" aria-hidden="true">'+initials(p)+'</span>'+
   '<span class="grow"><b>'+esc(p.name)+'</b><small>'+esc(detail)+'</small></span>'+
   '<span class="last">'+personStatus(p)+follow+'</span>'+icon('right')+'</button>';
 return !swipe||p.deleted||p.deleteBlock!==''?row:'<div class="client-swipe">'+row+btn('Delete','deleteClient',p.ref,'swipe-delete')+'</div>';
}
function listScreen(view){
 const clients=view==='clients',products=view==='plans';
 const title=clients?'Contacts':products?'Products & plans':'Transactions';
 const action=clients?btn(icon('plus')+'Add client','new','','btn primary'):products?btn(icon('plus')+'Add product','product','','btn primary'):link('https://dashboard.stripe.com/payments','Stripe ↗');
 const options=clients?Object.keys(peopleFilters):products?['All products','Monthly','One-time','Archived']:['All payments','Paid','Pending','Failed','Refunded'];
 if(!options.includes(filter))filter=options[0];
 const active=clients?db.clients.filter(p=>!p.deleted):[];
 const counts=clients?contactCounts(active):'';
 const select='<select aria-label="Filter">'+options.map(x=>'<option '+(filter===x?'selected':'')+'>'+x+'</option>').join('')+'</select>';
 const quick=quickContacts.map(([key])=>key);
 const picker=clients?'<label class="filter-picker"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 8h6m4 0h8M3 16h10m4 0h4"/><circle cx="11" cy="8" r="2"/><circle cx="15" cy="16" r="2"/></svg>'+select+'</label>':select;
 const description=products?'Manage booking offers. Existing subscriptions keep their agreed pricing.':'Payment history from Stripe and verified service orders.';
 main.innerHTML='<div class="split"><h1>'+title+'</h1>'+action+'</div>'+(clients?switcher(false):'<p class="sub">'+description+'</p>')+
 '<div class="field'+(clients?' contact-search':'')+'"><input type="search" aria-label="Search" placeholder="Search '+(clients?'people':products?'products':'transactions')+'" value="'+esc(query)+'">'+picker+'</div>'+counts+(clients?'<div id="currentFilter" role="status">'+(quick.includes(filter)?'':esc(filter))+'</div>':'')+'<section class="panel'+(clients?' people-list':'')+'" id="rows"></section>';
 $('input[type=search]').oninput=e=>{query=e.target.value;rows(view)};
 $('.field select').onchange=e=>{
  filter=e.target.value;
  if(clients)$('#currentFilter').textContent=quick.includes(filter)?'':filter;
  if(clients)main.querySelectorAll('.pulse button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.key===filter)));
  rows(view)
 };
 rows(view)
}
const initials=p=>esc(p.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase());
function rows(view){
 const match=(...v)=>v.join(' ').toLowerCase().includes(query.trim().toLowerCase());
 let out='';
 if(view==='clients'){
  const people=db.clients.filter(p=>!!p.deleted===(filter==='Deleted')&&peopleFilters[filter](p)&&
   match(p.name,p.email,p.company,p.autoStage,p.firstTouch?.channel,sourceLine(p.firstTouch),p.portal?.title,p.portal?.area,p.phone,...p.services.map(x=>x.name)));
  people.sort((a,b)=>Number(needsFollow(b))-Number(needsFollow(a))||
   (needsFollow(a)&&a.follow.localeCompare(b.follow))||a.name.localeCompare(b.name));
  out=people.map(p=>personListRow(p)).join('');
 }else if(view==='payments'){
  out=db.ledger.filter(t=>match(db.map.get(t.ref)?.name,db.map.get(t.ref)?.email,t.label,t.id,t.status,money(t.amount,t.currency))&&(filter==='All payments'||filter===t.status||filter==='Refunded'&&t.refund)).map(t=>tx(t,true)).join('')
 }else{
  for(const p of db.products){
   if(!match(p.name)||filter==='Monthly'&&(p.interval!=='month'||!p.active)||filter==='One-time'&&(p.interval!=='once'||!p.active)||filter==='Archived'&&p.active)continue;
   out+='<div class="pad"><div class="split"><div><h3>'+esc(p.name)+'</h3><small>'+esc(fee(p))+' · '+(p.flow==='audit'?'Booking':'Application')+'</small></div>'+tag(p.active?'Available':'Archived',p.active?'good':'')+'</div><div class="links">'+(p.active?'<a class="btn" href="/brand-for-demand/book?'+(db.published?'':'review=1&amp;')+'service='+encodeURIComponent(p.id)+'">'+(db.published?'Open form':'Preview form')+'</a>'+btn('Copy link','copyOffer',p.id)+btn('Edit','product',p.id)+btn('Archive','archive',p.id,'quiet'):btn('Restore','restore',p.id))+'</div></div>'
  }
  if(filter==='All products'&&!query)out+='<div class="pad"><h3>Custom service plans</h3><p>Monthly pricing follows the client’s selected scope. Open an order to see its services and rates.</p><div class="links">'+link('/thumbprint/manage','Service orders')+link('https://dashboard.stripe.com/products','Stripe catalog ↗')+'</div></div>'
 }
 $('#rows').innerHTML=out||empty(query?'No matches. Try another search.':view==='payments'&&db.issues.length?'No matching payments in the available records.':'No records in this view.')
}
function tx(t,showName=false){
 const title=showName?db.map.get(t.ref)?.name:t.label;
 return '<button class="row" data-act="transaction" data-key="'+esc(t.id)+'"><span class="grow"><b>'+esc(title)+'</b><small>'+date(t.at)+(showName?' · '+esc(t.label):'')+'</small></span><span class="last"><b>'+money(t.amount,t.currency)+'</b><small>'+tag(t.status,t.status==='Paid'?'good':t.status==='Failed'?'bad':'warn')+'</small></span></button>'
}
function profile(p){
 person=p;
 const removal=p.deleted?btn('Restore client','restoreClient',p.ref):
  p.deleteBlock===''?btn('Delete client','deleteClient',p.ref,'client-remove'):
  '<button type="button" disabled class="client-remove">Delete client</button>';
 const protection=!p.deleted&&p.deleteBlock?'<small class="client-protection">'+esc(p.deleteBlock)+(p.stage==='Active'&&!p.portal?' <a href="/admin/contacts">Contacts</a>':'')+'</small>':'';
 const portal=p.portal?'<section class="panel"><div class="split"><h2>Client portal</h2>'+tag('Owner access','good')+'</div><div class="stack"><div><b>'+esc(p.portal.title)+'</b><small>'+esc(p.portal.area)+'</small></div><small>'+esc(location.host+p.portal.url)+'</small><div class="links"><a class="btn primary" target="_blank" rel="noopener noreferrer" href="'+esc(p.portal.url)+'?preview=1">View as Client</a>'+(p.portal.key==='thumbprint'?'<a class="btn" target="_blank" rel="noopener noreferrer" href="/thumbprint/portal?preview=1">Membership</a>':'')+btn('Copy link','copyPortal')+'</div></div></section>':'';
 const sessionToggle=p.email?'<section class="panel"><div class="pad"><div class="split"><h2>Client sessions</h2><button role="switch" aria-label="Allow session requests" aria-checked="'+!!p.canSchedule+'" class="publish-toggle" data-act="sessionAccess">'+(p.canSchedule?'On':'Off')+'</button></div><small>Allow '+esc(p.email)+' to request time in their portal. You approve each session.</small><a class="quiet" href="/admin/settings?hours=client">Set availability</a></div></section>':'';
 const workspace=p.workspace?'<section class="panel"><h2>Brand for Demand</h2><div class="pad"><a class="btn" href="/workspace?preview='+esc(p.local)+'">View as Client</a> <a class="btn" href="/admin/pipeline">Pipeline</a></div></section>':'';
 const phase=p.phase?'<section class="panel"><div class="pad"><h2>Phase III</h2>'+(p.phase.unavailable?'<p>Billing unavailable. Refresh before recording a payment.</p>':'<p>'+money(p.phase.amount)+' · '+(p.phase.paid?'Paid via '+esc(p.phase.paid):'Payment required')+'</p>'+(p.phase.paid?'':p.phase.open?'<p>Stripe checkout in progress. Check again when it expires.</p>':btn('Mark as paid via Zelle','zelle','','btn primary')))+'</div></section>':''
 const contact='<section class="panel"><div class="split"><h2>Contact</h2>'+btn('Edit','contact','','quiet')+'</div><dl class="stack">'+pair('Email',p.email?'<a href="mailto:'+esc(encodeURIComponent(p.email).replace('%40','@'))+'">'+esc(p.email)+'</a>':'Unavailable')+pair('Phone',p.phone?'<a href="tel:'+esc(p.phone.replace(/[^+0-9]/g,''))+'">'+esc(p.phone)+'</a>':'—')+pair('Company',p.companyId?companyLink({id:p.companyId,name:p.company}):'Unassigned')+pair('Lead source',esc([p.firstTouch?.channel,sourceLine(p.firstTouch)].filter(Boolean).join(' · ')||'Unknown'))+(p.site?pair('Website',esc(p.site)):'')+(p.stage?pair('Contact status',esc(p.stage)):'')+(p.follow&&p.stage!=='Closed'?pair('Follow-up',esc(day(p.follow))):'')+(p.notes?pair('Notes',esc(p.notes)):'')+'</dl></section>';
 const due=p.due.map((d,k)=>'<div class="pad"><div class="split"><b>'+esc(d.label)+'</b>'+tag(esc(fee(d)),'warn')+'</div><small>'+esc(d.email||'Missing billing email')+(d.due?' · Due '+date(d.due):'')+'</small>'+(d.last?'<small>Last reminder attempt '+date(d.last,true)+'</small>':'')+'<div class="links">'+(d.disabled?'<small>Awaiting automatic collection or an invoice link.</small>':!d.email?'<small>Contact the billing owner to confirm the email.</small>':d.last&&Date.now()-d.last<86400000?'<small>Reminders are limited to once every 24 hours.</small>':btn('Send payment reminder','reminder',k,'btn primary'))+(d.type==='invoice'?link('https://dashboard.stripe.com/invoices/'+encodeURIComponent(d.id),'Invoice ↗'):'')+'</div></div>').join('');
 const cancelButton=s=>p.subscriptions?.some(plan=>plan.id===s.sub)&&p.services.find(item=>item.sub===s.sub)===s?
  btn('Cancel subscription','cancelSubscription',s.sub,'client-remove'):'';
 const plans=p.services.map(s=>'<div class="pad"><h3>'+esc(s.name)+'</h3><p>'+esc(fee(s))+' · '+esc(s.status)+'</p>'+(s.until?'<small>'+(s.ending?'Ends ':'Current period ends ')+date(s.until)+'</small>':'')+(s.sub?'<div class="links">'+cancelButton(s)+link('https://dashboard.stripe.com/subscriptions/'+encodeURIComponent(s.sub),'Stripe ↗')+'</div>':'')+'</div>').join('');
 const orders=p.orders.map(o=>'<details><summary>Service order · '+date(o.at)+' · '+(o.paid?'Paid':'Pending')+'</summary>'+o.lines.map(l=>'<div class="row"><span class="grow"><b>'+esc(l.name)+'</b><small>'+esc(l.work)+'</small></span><b>'+money(l.amount)+'</b></div>').join('')+'<p>Months 1–6 · '+money(o.monthly)+'/mo<br>Month 7 onward · '+money(o.standard)+'/mo<br>One-time setup · '+money(o.setup)+'</p>'+link('/thumbprint/manage?order='+encodeURIComponent(o.id),'Review order')+'</details>').join('');
 main.innerHTML='<div class="split">'+btn(icon('back')+'Contacts','back','','quiet')+removal+'</div>'+protection+'<div class="split"><h1>'+esc(p.name)+'</h1>'+(p.local&&!p.deleted&&p.follow?'<a class="btn" href="/admin/contacts?person='+encodeURIComponent(p.local)+'">Follow-up</a>':'')+(p.customers?.length?link('https://dashboard.stripe.com/customers/'+encodeURIComponent(p.customers[0]),'Stripe ↗'):'')+'</div><div class="grid"><div>'+portal+workspace+sessionToggle+(p.deliverables||[]).map(d=>'<section class="panel"><div class="pad"><b>'+esc(d.name)+'</b><small>'+date(d.at)+'</small>'+btn(d.resource?'Edit resource link':'Add resource link','resource',d.id)+'</div></section>').join('')+phase+contact+'<section class="panel"><h2>Recent activity</h2><ol class="timeline">'+(p.activity.length?p.activity.slice(0,12).map(x=>'<li>'+esc(x.text)+'<small>'+date(x.at,true)+'</small></li>').join(''):'<li>No activity recorded yet.</li>')+'</ol></section></div><div><section class="panel"><h2>Payments due</h2>'+(due||empty(db.issues.length?'No verified balance available.':'No open payments.'))+'</section><section class="panel"><h2>Plans & services</h2>'+(plans||orders?plans+orders:empty('No services recorded.'))+'</section><section class="panel"><h2>Transaction history</h2>'+(db.ledger.filter(t=>t.ref===p.ref).map(t=>tx(t)).join('')||empty('No transactions recorded.'))+'</section></div></div>'
}
function overview(){
 const sums=db.ledger.filter(t=>t.currency==='usd'&&t.status==='Paid'&&t.at>=Date.now()-30*86400000).reduce((total,t)=>total+t.amount,0);
 const pending=db.clients.filter(p=>!p.deleted&&p.due.length);
 const follow=db.clients.filter(needsFollow).sort((a,b)=>a.follow.localeCompare(b.follow));
 const attention=[...new Set([...follow,...pending])];
 const row=(url,title,caption)=>'<a class="ncrow" href="'+esc(url)+'"><span>'+esc(title)+(caption?'<small>'+esc(caption)+'</small>':'')+'</span>'+'<span aria-hidden="true">›</span>'+'</a>';
 main.innerHTML='<div class="split"><h1>Overview</h1><a class="btn" href="/admin/settings">Settings</a></div>'+
 '<div class="hubcards"><a href="/admin/pipeline"><strong>'+(db.requests||0)+'</strong><span>Needs review</span></a>'+
 '<a href="#clients" data-quick="Follow-ups due"><strong>'+follow.length+'</strong><span>Follow-ups due</span></a>'+
 '<a href="#payments"><strong class="'+(money(sums).length>7?'long-total':'')+'">'+money(sums)+'</strong><span>'+(db.issues.length?'Partial · 30 days':'Paid · 30 days')+'</span></a>'+
 '<a href="#clients" data-quick="Payment due"><strong>'+pending.length+'</strong><span>Payments due</span></a></div>'+
 '<div class="hubgrid"><div><section class="panel"><h2>Up next</h2>'+((db.upcoming||[]).map(r=>row('/admin/calendar',r.name,r.label+' · '+date(r.at,true))).join('')||row('/admin/calendar','No upcoming bookings','View calendar'))+'</section>'+
 (attention.length?'<section class="panel"><h2>Needs attention</h2>'+attention.slice(0,4).map(p=>personListRow(p,false)).join('')+'</section>':'')+'</div>'+
 '<section class="panel"><h2>Manage</h2>'+row('#companies','Companies')+row('/admin/settings','Booking availability',db.published?'Bookings open':'Waitlist on')+row('#plans','Products & plans')+row('/admin/contacts','Leads & follow-ups')+row('/thumbprint/manage','Service orders')+row('#more','Connections & tools')+'</section></div>';
}
function more(){
 main.innerHTML='<h1>More</h1><section class="panel"><div class="pad"><h2>Bookings & requests</h2><p>Manage your calendar, approvals and account connections.</p><div class="links">'+'<a class="btn" href="/admin/pipeline">Pipeline</a><a class="btn" href="/admin/settings">Settings</a>'+link('/thumbprint/manage','Service orders ↗')+'</div></div><div class="pad"><h2>Stripe</h2><p>Review all charges and invoices or update an existing subscription.</p><div class="links">'+link('https://dashboard.stripe.com/payments','Payments ↗')+link('https://dashboard.stripe.com/invoices','Invoices ↗')+link('https://dashboard.stripe.com/subscriptions','Subscriptions ↗')+'</div></div><div class="pad"><h2>Account</h2><p>Last updated '+date(db.at,true)+'.</p><div class="links">'+btn('Refresh','refresh')+btn('Sign out','exit')+'</div></div></section>'
}
const input=(key,label,value='',attrs='')=>'<label>'+label+'<input name="'+key+'" value="'+esc(value)+'" '+attrs+'></label>';
const select=(key,label,options,value)=>'<label>'+label+'<select name="'+key+'">'+Object.entries(options).map(([id,name])=>'<option value="'+esc(id)+'" '+(id===value?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>';
function dialog(title,body,submit,save){
 saveTask=save;
 modal.innerHTML='<div class="split"><h2 id="dialogTitle">'+title+'</h2>'+tool('Close','close')+'</div><form>'+body+'<div class="error" role="alert"></div>'+(submit?'<button class="btn primary" type="submit">'+submit+'</button>':'')+'</form>';
 modal.showModal();modal.scrollTop=0;
 modal.querySelector('form').onsubmit=async e=>{
  e.preventDefault();if(working||!saveTask)return;
  const b=modal.querySelector('[type=submit]'),values=Object.fromEntries(new FormData(e.target));
  working=true;b.disabled=true;modal.querySelector('.error').textContent='';
  try{const msg=await saveTask(values);modal.close();await load();toast(msg||'Saved')}
  catch(err){modal.querySelector('.error').textContent=err.message}
  finally{working=false;b.disabled=false}
 }
}
const booking=(action,fields)=>call('/api/bfd',{action,version:db.version,...fields});
const office=(action,fields)=>call('/api/office',{action,ref:person.ref,version:db.version,...fields});
function confirmChange(title,body,label,save,destructive=true){
 dialog(title,body,label,save);
 const submit=modal.querySelector('[type=submit]');
 if(destructive)submit.classList.add('destructive');
 submit.insertAdjacentHTML('beforebegin',btn('Cancel','close','','btn cancel-change'));
 modal.querySelector('.cancel-change').focus();
}
function act(a,k){
 if(working)return;
 if(a==='refresh'){if(db)toast('Refreshing records…');return load()}
 if(a==='close')return modal.close();
 if(a==='exit')return booking('logout',{}).then(()=>{query=filter='';location.hash='';signIn()}).catch(e=>toast(e.message));
 if(a==='resetCRM'){query=phaseFilter=sourceFilter=fitFilter='';return companiesPage()}
 if(['company','review','associate'].includes(a)){
  const c=db.companies.find(x=>x.id===k);
  if(a==='company')return companyDialog(c);
  if(c)return a==='associate'?linkContact(c):reviewDialog(c);
  return;
 }
 if(a==='back')return navigate('clients');
 if(a==='filter'){
  filter=k;query='';render(false);
  main.querySelector('.pulse [aria-pressed=true]')?.focus({preventScroll:true});
  return;
 }
 if(a==='client'){modal.close();return navigate(detailPath(db.map.get(k)))}
 if(a==='deleteClient'||a==='restoreClient'){
  const target=db.map.get(k);
  if(!target||loading||!!target.deleted!==(a==='restoreClient'))return;
  if(!target.deleted&&target.deleteBlock!=='')return;
  const restore=target.deleted,version=db.version;
  const message=restore?'Restore this profile to Neil Creative?':'Delete this client from Neil Creative? You can restore them from Deleted. Stripe and billing history stay unchanged.';
  return confirmChange(restore?'Restore client?':'Are you sure?', '<p><b>'+esc(target.name)+'</b><br>'+esc(target.email)+'</p><p>'+message+'</p>',restore?'Restore':'Delete',async()=>{
   await call('/api/office',{action:a,ref:k,name:target.name,version,confirm:true});
   if(person===target)history.replaceState(null,'','#clients');
   if(restore)filter=target.prospectOnly?'Prospects':'All clients';
   return restore?'Client restored':'Client moved to Deleted';
  },!restore);
 }
 if(a==='sessionAccess'){
  const enable=!person.canSchedule
  return dialog(enable?'Allow session requests?':'Turn off new requests?','<p>'+esc(person.email)+'</p><p>'+(enable?'This client can sign in and request a time. You’ll review it before a calendar invitation is sent.':'Confirmed sessions will stay on your calendar.')+'</p>',enable?'Allow requests':'Turn off',async()=>{await office('sessionAccess',{enable});return 'Session access updated'})
 }
 if(a==='resource'){
  const d=person.deliverables.find(row=>row.id===k);
  return dialog('Client resources','<p>'+esc(d.name)+' · '+esc(person.email)+'</p>'+input('url','Resource or folder URL',d.resource,'type="url" maxlength="1799"')+'<p>Use an HTTPS link shared with this client. Clear it to remove access from the portal.</p>','Save link',async data=>{await office('resource',{url:data.url.trim(),person:person.local,request:k});return 'Resources updated'})
 }
 if(a==='copyPortal'&&person?.portal){
  const url=location.origin+person.portal.url;
  const fallback=()=>dialog('Client portal link','<input aria-label="Portal link" readonly value="'+esc(url)+'">');
  if(!navigator.clipboard)return fallback();
  return navigator.clipboard.writeText(url).then(()=>toast('Portal link copied')).catch(fallback)
 }
 if(a==='copyOffer'){
  const url='https://neilcreative.com/brand-for-demand/book?service='+encodeURIComponent(k);
  if(navigator.clipboard)return navigator.clipboard.writeText(url).then(()=>toast(db.published?'Link copied':'Link copied · bookings are paused')).catch(()=>dialog('Enrollment link','<input readonly value="'+esc(url)+'">'));
  return dialog('Enrollment link','<p>'+(db.published?'New visitors can use this form.':'This form opens when bookings are enabled.')+'</p><input aria-label="Enrollment link" readonly value="'+esc(url)+'">')
 }
 if(a==='new'){
  const choices=Object.fromEntries(db.products.filter(p=>p.active).map(p=>[p.id,p.name]));
  if(!Object.keys(choices).length)return toast('Create or restore a product first.');
  return dialog('Add client',input('firstName','First name','','required maxlength="100"')+input('lastName','Last name','','required maxlength="100"')+input('email','Email','','required type="email" maxlength="254"')+companyInput(db.companies.find(c=>c.id===k)?.name)+select('service','Service of interest',choices)+select('stage','Contact status',{'New':'New','In review':'In review','Follow up':'Follow up','Active':'Active','Waitlist':'Waitlist','Closed':'Closed'})+'<label>Notes<textarea name="notes" maxlength="4000"></textarea></label><p>This creates a contact only. No invoice or email will be sent.</p>','Save client',async data=>{if(db.map.get(data.email.trim().toLowerCase())?.deleted)throw Error('Restore this client from Clients → Deleted.');await booking('client',{data});query=filter='';return 'Client added'})
 }
 if(a==='contact')return dialog('Edit contact',input('phone','Phone',person.phone,'type="tel" maxlength="50"')+companyInput(person.company)+'<p>These details stay in Neil Creative. Billing emails follow the original payment record.</p>','Save contact',async data=>{await office('contact',data);return 'Contact updated'});
 if(a==='zelle'&&person.portal?.key==='allison'&&person.phase?.amount&&!person.phase.paid){
  const phase=person.phase
  return dialog('Confirm Zelle payment','<p>'+esc(person.name)+' · Phase III</p><h3>'+money(phase.amount)+'</h3>'+input('date','Date received',phase.today,'type="date" required max="'+phase.today+'"')+'<p>This records a one-time payment and clears the Phase III invoice. No charge or subscription will be created.</p><label><input type="checkbox" name="confirm" value="yes" required style="width:20px;height:20px;vertical-align:middle"> I verified the full payment in my bank account.</label>','Mark as paid',async v=>{await office('zelle',{amount:phase.amount,date:v.date,confirm:v.confirm});return 'Zelle payment recorded'})
 }
 if(a==='reminder'){
  const d=person.due[Number(k)];
  return dialog('Send payment reminder?', '<dl class="stack">'+pair('To',esc(d.email))+pair('Payment',esc(d.label))+pair('Amount',esc(fee(d)))+'</dl><p>Neil Creative will email a secure payment link. This won’t charge the client.</p>'+(d.auto?'<p>Stripe may also retry this automatic payment.</p>':''),'Send reminder',async()=>{await office('remind',{type:d.type,id:d.id,email:d.email,amount:d.amount,currency:d.currency,confirm:true});return 'Payment reminder sent'})
 }
 if(a==='cancelSubscription'){
  const p=person,plan=p?.subscriptions?.find(s=>s.id===k),version=db.version;
  if(!plan||loading)return;
  const items=p.services.filter(s=>s.sub===k).map(s=>esc(s.name)+' · '+esc(fee(s))).join('<br>');
  return confirmChange('Cancel subscription?', '<p><b>'+esc(p.name)+'</b><br>'+esc(p.email)+'</p><p>'+items+'</p><small>'+esc(k)+'</small><p>This ends the entire subscription immediately. No refund or prorated credit will be issued. Other subscriptions stay in place.</p>','Cancel subscription now',async()=>{
   await call('/api/office',{action:a,version,ref:p.ref,name:p.name,id:k,status:plan.status,ending:plan.ending,confirm:true});
   return 'Subscription canceled';
  });
 }
 if(a==='refundCharge'){
  const t=db.ledger.find(x=>x.id===k),p=t&&db.map.get(t.ref),version=db.version;
  if(!p||!t.refundable||loading)return;
  const amount=money(t.refundable,t.currency);
  return confirmChange('Refund '+amount+'?', '<p><b>'+esc(p.name)+'</b><br>'+esc(p.email)+'</p><p>'+esc(t.label)+' · '+date(t.at,true)+'</p><small>'+esc(t.id)+'</small><p>The full remaining '+amount+' will go back to the original payment method. This won’t cancel any subscription.</p>','Refund '+amount,async()=>{
   const result=await call('/api/office',{action:a,ref:t.ref,name:p.name,version,id:k,amount:t.refundable,currency:t.currency,at:t.at,confirm:true});
   return result.status==='succeeded'?amount+' refunded':result.status==='pending'?'Refund pending':'Refund needs attention in Stripe';
  });
 }
 if(a==='transaction'){
  const t=db.ledger.find(x=>x.id===k),p=db.map.get(t.ref);
  const page=k.startsWith('in_')?'invoices':k.startsWith('ch_')||k.startsWith('pi_')?'payments':'';
  return dialog('Transaction details','<dl class="stack">'+pair('Client',esc(p.name))+pair('Description',esc(t.label))+pair('Date',date(t.at,true))+pair('Status',esc(t.status))+pair('Amount',money(t.amount,t.currency))+(t.refund?pair('Refund',money(t.refund,t.currency)):'')+pair('Reference',esc(t.id))+'</dl><div class="links">'+(t.refundable?btn('Refund '+money(t.refundable,t.currency),'refundCharge',t.id,'client-remove'):'')+btn('View client','client',p.ref)+(page?link('https://dashboard.stripe.com/'+page+'/'+encodeURIComponent(k),'Open in Stripe ↗'):'')+'</div>')
 }
 const p=db.products.find(x=>x.id===k);
 if(a==='product'){
  const id=p?.id||crypto.randomUUID().replaceAll('-','');
  return dialog(p?'Edit product':'New product',input('name','Name',p?.name,'required maxlength="60" pattern=".*[^ ].*"')+input('price','Price in USD',p?p.amount/100:'','type="number" inputmode="decimal" required min="0.50" max="999999.99" step="0.01"')+select('interval','Billing',{once:'One-time',month:'Monthly'},p?.interval)+select('flow','Approval process',{audit:'Approve a booking',advisory:'Interview and approve'},p?.flow)+'<p>This updates the live booking catalog for new requests. Existing payments and plans stay unchanged.</p>',p?'Save changes':'Create product',async d=>{await booking('product',{command:{action:p?'edit':'create',id,revision:p?.revision||0,name:d.name.trim(),flow:d.flow,interval:d.interval,amount:Math.round(Number(d.price)*100)}});query=filter='';return 'Product saved'})
 }
 if(a==='archive'||a==='restore')return dialog(a==='archive'?'Archive product?':'Restore product?','<p>'+esc(p.name)+(a==='archive'?' will be hidden from new bookings. Existing clients keep their current terms.':' will be available for new bookings.')+'</p>',a==='archive'?'Archive product':'Restore product',async()=>{await booking('product',{command:{id:p.id,revision:p.revision,action:a}});return 'Catalog updated'})
}
document.addEventListener('click',e=>{
 const quick=e.target.closest('[data-quick]');
 if(quick&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
  e.preventDefault();quickFilter=quick.dataset.quick;navigate('clients');return;
 }
 const b=e.target.closest('[data-act]');
 const swipe=b?.closest('.client-swipe');
 const closeOnly=swipe&&swipe.scrollLeft>4&&b.dataset.act==='client';
 for(const row of document.querySelectorAll('.client-swipe'))if(row.scrollLeft)row.scrollLeft=0;
 if(b&&!closeOnly)act(b.dataset.act,b.dataset.key);
});
modal.addEventListener('cancel',e=>{if(working)e.preventDefault()});
let quickFilter='';
window.addEventListener('hashchange',e=>{
 if(new URL(e.oldURL).hash.split('/')[0]!==location.hash.split('/')[0])filter=query='';
 if(quickFilter&&location.hash==='#clients')filter=quickFilter;
 quickFilter='';render()
});
window.addEventListener('focus',()=>{if($('#continue')&&!db)load()});
window.addEventListener('pageshow',e=>{if(e.persisted)load()});
load();
