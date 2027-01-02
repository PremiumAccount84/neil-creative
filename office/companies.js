'use strict';
// Company records and reviews are available only through the owner session.
const pillars=[
 ['Define & communicate',['The team can explain the vision and what the business does.','The ideal customer and their problem are clear.','The team knows why customers choose them over alternatives.']],
 ['Execute consistently',['Sales and marketing use the same core message.','The delivery process has documented SOPs.','The team checks that delivery matches the brand promise.']],
 ['Position & acquire',['The company has a distinct position in its market.','The team activates its customer and referral networks.','The team tracks which channels bring in paying customers.']]
];
const metrics={revenue:'Revenue',costs:'Direct costs',team:'Team size',customers:'Active customers',network:'Network size',investments:'Investment raised',loans:'Loans received',grants:'Grants received'};
const formatMetric=(k,v)=>['team','customers','network'].includes(k)?v.toLocaleString('en-US'):money(v*100);
const margin=r=>r.revenue>0&&r.costs!=null?((1-r.costs/r.revenue)*100).toFixed(1)+'%':'';
const options=values=>Object.fromEntries(values.map(s=>[s,s]));
const sourceLine=t=>[...new Set([t?.source,t?.medium,t?.campaign,t?.content].filter(Boolean))].join(' · ');
const companyLink=c=>'<a href="#companies/'+esc(c.id)+'">'+esc(c.name)+'</a>';
const companyInput=name=>input('company','Company',name,'maxlength="120" list="names" placeholder="Choose or enter a company"')+'<datalist id="names">'+db.companies.map(c=>'<option value="'+esc(c.name)+'"></option>').join('')+'</datalist>';
const countYes=a=>a.filter(x=>x==='yes').length;
const score=r=>!r?'No review':r.checks.includes('unknown')?countYes(r.checks)+' in place · '+r.checks.filter(x=>x==='unknown').length+' unchecked':countYes(r.checks)+'/9 in place';
const day=d=>date(d+'T12:00:00');
function profileLink(label,value){
 if(!value)return '';
 const text=esc(value);
 return pair(label,/^https?:\/\//i.test(value)?'<a href="'+text+'" target="_blank" rel="noopener noreferrer">'+text+'</a>':text);
}
function companyData(c){
 const people=db.clients.filter(p=>!p.deleted&&p.companyId===c.id);
 const first=people.map(p=>p.firstTouch).filter(Boolean).sort((a,b)=>a.at-b.at)[0];
 const autoStage=['Advisory','Paid project','Assessment','Interest','Closed'].find(s=>people.some(p=>p.autoStage===s))||'Interest';
 const review=c.reviews[0];
 const recent=c.onboardings?.[0]?.data;
 const intake=recent||people.map(p=>p.intake).filter(Boolean).sort((a,b)=>b.at-a.at)[0];
 return {...c,people,first,autoStage,site:c.site||recent?.site,linkedin:recent?.linkedin,social:recent?.social,phase:c.stage||autoStage,channel:c.source||c.onboardings?.at(-1)?.data.source||first?.channel||'Unknown',review,fit:review?.fit||'Unreviewed',intake};
}
let phaseFilter='',sourceFilter='',fitFilter='';
const switcher=companies=>'<div class="switcher"><a href="#clients" '+(!companies?'aria-current="page"':'')+'>People</a><a href="#companies" '+(companies?'aria-current="page"':'')+'>Companies</a></div>';
function companiesPage(){
 const list=db.companies.map(companyData).sort((a,b)=>a.name.localeCompare(b.name));
 const orphan=db.clients.filter(p=>!p.deleted&&!p.companyId);
 const picker=(id,title,values,selected)=>'<select id="'+id+'" aria-label="'+title+'"><option value="">'+title+'</option>'+values.map(v=>'<option '+(v===selected?'selected':'')+' value="'+esc(v)+'">'+esc(v)+'</option>').join('')+'</select>';
 main.innerHTML='<div class="split"><h1>Companies</h1>'+btn(icon('plus')+'Add company','company','','btn primary')+'</div>'+switcher(true)+
 '<div class="metrics">'+[['Companies',list.length],['High fit',list.filter(c=>c.fit==='High fit').length],['Reviewed',list.filter(c=>c.review).length]].map(([label,n])=>'<div class="metric"><small>'+label+'</small><strong>'+n+'</strong></div>').join('')+'</div>'+
 '<div class="crm-filters"><input type="search" id="find" aria-label="Search companies" placeholder="Company, contact or campaign" value="'+esc(query)+'">'+picker('phase','All stages',db.stages,phaseFilter)+picker('channel','All sources',db.sources,sourceFilter)+picker('fit','All fit ratings',db.fit,fitFilter)+'</div>'+
 '<div class="split"><small id="resultCount"  role="status"></small>'+btn('Reset','resetCRM','','quiet')+'</div><section class="panel companyRows" id="companies"></section>'+
 (orphan.length?'<section class="panel"><details><summary>Contacts without a company · '+orphan.length+'</summary><p>Open a contact and choose Edit to link a company.</p>'+orphan.map(personRow).join('')+'</details></section>':'');
 function update(){
  query=$('#find').value;phaseFilter=$('#phase').value;sourceFilter=$('#channel').value;fitFilter=$('#fit').value;
  const results=list.filter(c=>(!phaseFilter||phaseFilter===c.phase)&&(!sourceFilter||sourceFilter===c.channel)&&(!fitFilter||fitFilter===c.fit)&&
   [c.name,c.industry,c.detail,c.site,c.linkedin,c.social,c.intake?.industry,...(c.onboardings||[]).flatMap(({data:d})=>[d.company,d.firstName,d.lastName,d.email,d.city,d.state,d.zip,d.source]),sourceLine(c.first),...c.people.flatMap(p=>[p.name,p.email])].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  $('#resultCount').textContent=results.length+' of '+list.length+' companies · '+results.filter(c=>c.fit==='High fit').length+' high fit';
  $('#companies').innerHTML=results.map(c=>'<a class="row person-row" href="#companies/'+c.id+'"><span class="avatar" aria-hidden="true">'+initials(c)+'</span><span class="grow"><b>'+esc(c.name)+'</b><small>'+esc(c.phase+' · '+c.channel)+'</small></span><span class="last">'+tag(c.fit,c.fit==='High fit'?'good':'')+'<small>'+(c.review?score(c.review):c.onboardings?.length?'Profile received':'No review')+'</small></span>'+icon('right')+'</a>').join('')||empty(list.length?'No matches. Try resetting the filters.':'Add your first company or link one from a contact.');
 }
 $('#find').oninput=update;
 for(const el of document.querySelectorAll('.crm-filters select'))el.onchange=update;
 update();
}
function personRow(p){
 return btn('<span class="grow"><b>'+esc(p.name)+'</b><small>'+esc(p.email)+'</small></span>'+icon('right'),'client',p.ref,'row');
}
function revenuePanel(c){
 const reports=series(c,'revenue');
 const latest=reports[0],initial=reports.at(-1);
 const dollars=v=>money(v*100);
 let summary='';
 if(latest){
  summary='<div class="revenue">'+dollars(latest.revenue)+'</div><small>12 months ending '+day(latest.date)+' · '+esc(latest.evidence||'Not reviewed')+'</small>';
  if(margin(latest))summary+='<b>Gross margin · '+margin(latest)+'</b>';
  if(initial.date!==latest.date){
   const delta=latest.revenue-initial.revenue;
   const pct=initial.revenue?' ('+(delta>0?'+':'')+(delta*100/initial.revenue).toFixed(1)+'%)':'';
   summary+='<p>'+tag((delta>0?'+':'')+dollars(delta)+pct,delta>0?'good':'')+' since '+day(initial.date)+'</p><small>Baseline '+dollars(initial.revenue)+'</small>';
  }else summary+='<p>Baseline recorded. Add a later review to compare growth.</p>';
 }else summary='<p>Add the last 12 months of revenue in a review to set a baseline.</p>';
 if(c.intake?.revenue)summary+='<p>Intake estimate · '+esc(c.intake.revenue)+' · '+date(c.intake.at)+'</p>';
 return '<section class="panel"><h2>Company revenue</h2><div class="stack">'+summary+'</div></section>';
}
function series(c,k){
 // The newest entry for a date takes precedence, preserving previous entries for audit.
 const seen=new Set();
 return c.reviews.filter(r=>r[k]!=null&&!seen.has(r.date)&&seen.add(r.date));
}
function growthPanel(c){
 const rows=Object.keys(metrics).slice(1).map(k=>{
  const entries=series(c,k),now=entries[0],base=entries.at(-1);
  if(!now)return '';
  const change=now[k]-base[k],sign=change>0?'+':'';
  const delta=now===base?'Baseline':sign+formatMetric(k,change)+(base[k]>0?' ('+sign+(100*change/base[k]).toFixed(1)+'%)':'')+' since '+day(base.date);
  return '<div><dt>'+metrics[k]+' · '+day(now.date)+'</dt><dd>'+formatMetric(k,now[k])+'</dd><small>'+esc(delta)+'</small></div>';
 }).join('');
 return rows?'<section class="panel"><h2>Growth & funding</h2><dl class="stack">'+rows+'</dl></section>':'';
}
function detailsFor(r){
 const values=Object.entries(metrics).filter(([k])=>r[k]!=null).map(([k,label])=>pair(label,formatMetric(k,r[k]))).join('');
 return '<dl class="stack">'+(r.industry?pair('Industry',esc(r.industry)):'')+values+(margin(r)?pair('Gross margin',margin(r)):'')+
 pair('Figures',esc(r.evidence))+(r.buyer?pair('Paying customers',esc(r.buyer)):'')+(r.alternatives?pair('Positioning',esc(r.alternatives)):'')+(r.constraint?pair('Delivery constraint',esc(r.constraint)):'')+pair('Demand evidence',esc(r.demand))+pair('Delivery capacity',esc(r.capacity))+(r.acquisition?pair('Customer acquisition',esc(r.acquisition)):'')+'</dl>';
}
function comparison(c){
 const complete=c.reviews.filter(r=>!r.checks.includes('unknown'));
 if(complete.length<2||complete[0]!==c.review)return '';
 const start=complete.at(-1),diff=countYes(c.review.checks)-countYes(start.checks);
 return '<small>'+ (diff>0?'+':'')+diff+' since '+day(start.date)+' · Started at '+countYes(start.checks)+'/9</small>';
}
function onboardingPanel(c){
 if(!c.onboardings?.length)return '';
 const latest=c.onboardings[0].data;
 const detail=c.onboardings.map(x=>{
  const d=x.data,fields=window.BFDQuestions.rows(d).map(([label,v])=>pair(label,'<span class="memo">'+esc(v)+'</span>')).join('');
  return '<details><summary>'+esc(d.firstName+' '+d.lastName)+' · '+date(x.at,true)+'</summary><dl class="stack">'+
   pair('Service interest',esc(x.service))+(x.initialAnswer!==d.goal?pair(x.question,esc(x.initialAnswer)):'')+fields+'</dl></details>';
 }).join('');
 return '<section class="panel onboarding"><div class="split"><h2>Onboarding</h2>'+tag('Self-reported')+'</div>'+
 '<dl class="stack">'+pair('Team size',esc(latest.team))+pair(esc(window.BFDQuestions.volumeLabel(latest)),esc(latest.volume??latest.customers))+
 pair('12-month goal',esc(latest.goal))+pair('Biggest challenge',esc(latest.obstacle))+pair('Priority',esc(latest.priority))+
 '</dl><small>Open a submission to see all answers.</small>'+detail+'</section>';
}
function companyPage(item){
 const c=companyData(item),r=c.review;
 const marks={yes:'In place',no:'Gap',unknown:'Unchecked'};
 const history=c.reviews.map(x=>'<details><summary>'+day(x.date)+' · '+score(x)+'</summary><p>'+esc(x.fit)+'</p>'+detailsFor(x)+
 pillars.map(([title,items],i)=>'<h3>'+title+'</h3>'+items.map((q,j)=>'<p>'+tag(marks[x.checks[3*i+j]])+' '+q+'</p>').join('')).join('')+'<p class="memo">'+esc(x.notes)+'</p></details>').join('');
 main.innerHTML='<a class="quiet" href="#companies">‹ Companies</a><div class="split"><h1>'+esc(c.name)+'</h1>'+btn(icon('plus')+'New review','review',c.id,'btn primary')+'</div>'+
 '<div class="grid"><div><section class="panel"><div class="split"><h2>Relationship</h2>'+btn('Edit','company',c.id,'quiet')+'</div><dl class="stack">'+pair('Stage',esc(c.phase)+(c.stage?'':' · Automatic'))+pair('Lead source',esc(c.channel)+(c.detail?'<small>'+esc(c.detail)+'</small>':''))+
 (c.first?pair('First recorded source',esc(sourceLine(c.first)||c.first.channel)+'<small>'+date(c.first.at)+'</small>'):'')+
 (c.industry||c.intake?.industry?pair('Industry',esc(c.industry||c.intake.industry)):'')+
 (c.intake?.zip?pair('Location',esc(c.intake.city+', '+c.intake.state+' '+c.intake.zip)):'')+
 profileLink(c.linkedin===undefined?'Website or social profile':'Website URL',c.site)+
 profileLink('LinkedIn URL',c.linkedin)+profileLink('Social media URL',c.social)+(c.notes?pair('Private notes','<span class="memo">'+esc(c.notes)+'</span>'):'')+'</dl>'+
 (c.history.length?'<details><summary>Stage changes</summary>'+c.history.map(h=>'<p>'+date(h.at,true)+' · '+esc(h.stage||'Automatic')+'</p>').join('')+'</details>':'')+'</section>'+
 '<section class="panel"><div class="split"><h2>Contacts · '+c.people.length+'</h2>'+btn('Link contact','associate',c.id,'quiet')+'</div>'+c.people.map(personRow).join('')+btn('Add new contact','new',c.id,'quiet')+'</section></div>'+
 '<div>'+onboardingPanel(c)+'<section class="panel"><div class="split"><h2>Brand for Demand</h2>'+tag(c.fit,c.fit==='High fit'?'good':'')+'</div>'+
 (r?'<div class="stack"><b>'+score(r)+'</b><small>'+day(r.date)+'</small>'+comparison(c)+pillars.map(([title],i)=>{
 const a=r.checks.slice(i*3,i*3+3);
 return '<div class="split"><span>'+title+'</span><span class="marks" role="img" aria-label="'+countYes(a)+' of 3 in place">'+a.map(x=>'<i title="'+marks[x]+'" class="'+x+'"></i>').join('')+'</span></div>'
 }).join('')+'<small>Green = in place · Amber = gap · Gray = unchecked</small>'+ (r.demand!=='Not reviewed'?'<p>Demand · '+esc(r.demand)+'</p>':'')+(r.capacity!=='Not reviewed'?'<p>Delivery · '+esc(r.capacity)+'</p>':'')+(r.acquisition?'<p>Acquisition · '+esc(r.acquisition)+'</p>':'')+'<p class="memo">'+esc(r.notes)+'</p></div>':empty('Add a review to establish your starting point.'))+
 '</section>'+revenuePanel(c)+growthPanel(c)+(history?'<section class="panel"><h2>Review history</h2>'+history+'</section>':'')+'</div></div>';
}
function companyDialog(item){
 const c=item?companyData(item):{autoStage:'Interest'};
 dialog(item?'Edit company':'Add company',input('name','Company name',c.name,'required maxlength="120"')+
 select('stage','Relationship stage',{'':'Automatic · '+c.autoStage,...options(db.stages)},c.stage)+
 select('source','Lead source',{'':'Automatic · '+(c.onboardings?.at(-1)?.data.source||c.first?.channel||'Unknown'),...options(db.sources)},c.source)+
 input('detail','Referrer, event or campaign',c.detail,'maxlength="120"')+
 input('industry','Industry',c.industry||c.intake?.industry,'maxlength="120"')+input('site','Website',c.site||c.people?.find(p=>p.site)?.site,'maxlength="250"')+
 '<label>Private notes<textarea name="notes" maxlength="2000">'+esc(c.notes)+'</textarea></label>','Save company',async data=>{
 const result=await call('/api/office',{action:'company',ref:c.id||'',version:db.version,...data});
 if(!item)history.replaceState(null,'','#companies/'+result.companyId);
 return 'Company saved';
 });
}
function reviewDialog(c){
 const r=c.reviews[0],data=companyData(c);
 const fields=keys=>'<div class="reviewFields">'+keys.map(k=>{
  const prev=series(c,k)[0];
  return input(k,metrics[k],'','inputmode="numeric" pattern="[0-9]{1,13}" placeholder="'+(prev?'Last · '+formatMetric(k,prev[k]):'Optional')+'"');
 }).join('')+'</div>';
 dialog('New review','<p>'+esc(c.name)+'</p>'+input('date','As of',db.today,'type="date" required max="'+db.today+'"')+
 input('industry','Industry',c.industry||data.intake?.industry,'maxlength="120"')+
 '<details open><summary>Business snapshot</summary><p>What were your revenue and direct costs over the last 12 months?</p><small>Whole US dollars. Leave unknowns blank.</small>'+
 fields(['revenue','costs'])+select('evidence','Basis for figures',options(db.evidence))+
 '<small>Count people on the team, current paying customers and reachable contacts in your network.</small>'+fields(['team','customers','network'])+'</details>'+
 '<details><summary>Funding</summary><small>Cumulative US dollars received to date. Exclude pending or planned funding.</small>'+fields(['investments','loans','grants'])+'</details>'+
 '<details><summary>Demand & capacity</summary>'+
 input('buyer','Who pays for your product or service today?',r?.buyer,'maxlength="180"')+
 select('demand','What evidence shows people want what you sell?',options(db.demand),r?.demand)+
 input('acquisition','Where did those customers come from?',r?.acquisition||data.intake?.acquisition,'maxlength="120"')+
 input('alternatives','Who do customers compare you with, and why do they choose you?',r?.alternatives,'maxlength="240"')+
 select('capacity','Capacity to serve more customers',options(db.capacity),r?.capacity)+
 input('constraint','If demand doubled tomorrow, what would limit delivery?',r?.constraint,'maxlength="180"')+'</details>'+
 select('fit','Lead qualification',options(db.fit),r?.fit)+'<small>Consider the decision maker, business need, budget and timing separately from brand readiness.</small>'+
 (r?'<p>Review the previous answers and update what changed. Only enter fresh numbers.</p>':'')+
 pillars.map(([title,items],i)=>'<h3>'+title+'</h3>'+items.map((q,j)=>{
  const k=i*3+j;
  return '<fieldset><legend>'+q+'</legend><div class="checks">'+[['unknown','Unchecked'],['no','Gap'],['yes','In place']].map(([v,t])=>'<label><input type="radio" name="q'+k+'" value="'+v+'" '+((r?.checks[k]||'unknown')===v?'checked':'')+'><span>'+t+'</span></label>').join('')+'</div></fieldset>'
 }).join('')).join('')+'<label>Evidence and next step<textarea name="notes" rows="3" maxlength="2000" placeholder="What changed? What needs work?"></textarea></label>','Save review',async data=>{
 const checks=Array.from({length:9},(_,i)=>data['q'+i]);
 await call('/api/office',{...data,action:'review',ref:c.id,version:db.version,checks});
 return 'Review saved';
 });
}
function linkContact(c){
 const choices=db.clients.filter(p=>!p.deleted&&!p.companyId);
 if(!choices.length)return toast('No unassigned contacts. Add a contact or edit an existing one.');
 dialog('Link contact',select('ref','Contact',Object.fromEntries(choices.map(p=>[p.ref,p.name+' · '+p.email])))+'<p>Link to '+esc(c.name)+'. Portal access stays the same.</p>','Link contact',async data=>{
 const p=db.map.get(data.ref);
 await call('/api/office',{action:'contact',ref:p.ref,version:db.version,phone:p.phone||'',company:c.name});
 return 'Contact linked';
 });
}
