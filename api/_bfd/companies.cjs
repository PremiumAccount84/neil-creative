'use strict';
const {guard,digest,newId}=require('./core.cjs');
const stages=['Interest','Assessment','Paid project','Advisory','On hold','Closed'];
const sources=['Referral','Social media','Search','Event','Email','Campaign','Website','Other','Direct / unknown','Unknown'];
const fit=['Unreviewed','High fit','Potential fit','Low fit'];
const figures=['revenue','costs','team','customers','network','investments','loans','grants'];
const evidence=['Not reviewed','Estimate','Reported','Verified'];
const demand=['Not reviewed','Assumption','Interviews','Referrals','Test sales','Paying customers','Repeat sales'];
const capacity=['Not reviewed','Room to grow','Near capacity','At capacity'];
const key=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
const clean=(s,max=120)=>{guard(typeof s==='string'&&s.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s),'Check the input length and format.');return s.trim()};
const oneOf=(value,allowed)=>{guard(allowed.includes(value),'Choose a valid option.');return value};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(Date.now());

// Only keep attribution labels. Never persist a full referrer, URL or query string.
function capture(r,b){
 const value=k=>typeof b.attribution?.[k]==='string'?b.attribution[k].replace(/[^\p{L}\p{N} ._+-]/gu,'').trim().slice(0,80):'';
 const source=value('source'),campaign=value('campaign'),medium=value('medium'),content=value('content');
 const hint=(medium+' '+source).toLowerCase();
 const channel=/event|workshop|conference|webinar/.test(hint)?'Event':
  /instagram|facebook|linkedin|tiktok|youtube|twitter|social|\bx\.com\b/.test(hint)?'Social media':
  /email|newsletter/.test(hint)?'Email':/referral|partner/.test(hint)?'Referral':
  /search|google|bing|duckduckgo/.test(hint)?'Search':campaign?'Campaign':source?'Website':'Direct / unknown';
 r.attribution={channel,source,medium,campaign,content};
}
function engagement(p,person){
 const events=person?.items||[];
 const first=events.filter(r=>r.attribution).sort((a,b)=>a.created-b.created)[0];
 p.firstTouch=first?{...first.attribution,at:first.created}:null;
 const intake=events.find(r=>r.revenue||r.industry);
 if(intake)p.intake={industry:intake.industry,revenue:intake.revenue,years:intake.years,at:intake.created};
 p.autoStage=p.services.some(s=>s.sub&&/advisory/i.test(s.name)&&['active','trialing','Subscription recorded'].includes(s.status))?'Advisory':
  p.services.some(s=>!['incomplete','unpaid'].includes(s.status))||p.paidHistory?'Paid project':p.stage==='Closed'?'Closed':
  events.some(r=>r.id&&['audit','advisory'].includes(r.type)&&!r.deniedAt&&!r.cancelled&&!['declined','withdrawn','cancelled'].includes(r.status))?'Assessment':'Interest';
}
function ensureCompany(db,name){
 const normalized=key(name);
 const companies=db.companies??=[];
 let c=companies.find(x=>[x.name,...(x.aliases||[])].some(n=>key(n)===normalized));
 if(!c){
  c={id:digest('company:'+normalized).slice(0,32),name,history:[],reviews:[]};
  companies.push(c);
 }
 return c;
}
function directory(db,clients){
 const companies=(db.companies||[]).map(c=>({...c}));
 const byName=new Map();
 for(const c of companies)for(const n of [c.name,...(c.aliases||[])])byName.set(key(n),c);
 const people=new Map(db.people.map(p=>[p.id,p]));
 for(const p of clients){
  engagement(p,people.get(p.local));
  if(!p.company?.trim())continue;
  const name=p.company.trim(),normalized=key(name);
  let c=byName.get(normalized);
  if(!c){
   c={id:digest('company:'+normalized).slice(0,32),name,history:[],reviews:[]};
   companies.push(c);byName.set(normalized,c);
  }
  p.companyId=c.id;p.company=c.name;
 }
 return {companies,stages,sources,fit,evidence,demand,capacity,today:today()};
}
function save(db,b,view){
 const current=view.companies.find(c=>c.id===b.ref);
 guard(current||(!b.ref&&b.action==='company'),'Refresh this company.',409);
 const c=current||{id:newId(),history:[],reviews:[]};
 if(b.action==='company'){
  const name=clean(b.name);
  guard(name,'Enter a company name.');
  guard(!view.companies.some(x=>x.id!==c.id&&[x.name,...(x.aliases||[])].some(n=>key(n)===key(name))),'That company exists. Open its profile instead.',409);
  if(c.name&&key(c.name)!==key(name))c.aliases=[...new Set([...(c.aliases||[]),c.name])];
  const stage=oneOf(b.stage,['',...stages]),source=oneOf(b.source,['',...sources]);
  if(stage!==(c.stage||''))c.history.unshift({at:Date.now(),stage});
  Object.assign(c,{name,stage,source,detail:clean(b.detail),industry:clean(b.industry),site:clean(b.site,250),notes:clean(b.notes,2000)});
 }else{
  const date=clean(b.date,10);
  guard(/^\d{4}-\d\d-\d\d$/.test(date)&&date>='1900-01-01'&&date<=today()&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date,'Choose a valid review date through today.');
  const metrics={};
  for(const k of figures){
   const v=b[k]??'';
   guard(typeof v==='string'&&(v===''||/^\d{1,13}$/.test(v)),'Use whole numbers or leave fields blank.');
   metrics[k]=v===''?null:Number(v);
  }
  const context={evidence:oneOf(b.evidence||evidence[0],evidence),demand:oneOf(b.demand||demand[0],demand),capacity:oneOf(b.capacity||capacity[0],capacity),industry:clean(b.industry||c.industry||''),acquisition:clean(b.acquisition||''),buyer:clean(b.buyer||'',180),alternatives:clean(b.alternatives||'',240),constraint:clean(b.constraint||'',180)};
  guard(Array.isArray(b.checks)&&b.checks.length===9&&b.checks.every(v=>['yes','no','unknown'].includes(v)));
  const review={id:newId(),date,at:Date.now(),...metrics,...context,checks:b.checks,fit:oneOf(b.fit,fit),notes:clean(b.notes,2000)};
  guard(Object.values(metrics).some(v=>v!==null)||context.demand!==demand[0]||context.capacity!==capacity[0]||context.acquisition||context.buyer||context.alternatives||context.constraint||review.checks.some(v=>v!=='unknown')||review.fit!=='Unreviewed'||review.notes,'Enter at least one observation.');
  if(context.industry&&(!c.reviews.length||date>=c.reviews[0].date))c.industry=context.industry;
  c.reviews.unshift(review);
  c.reviews.sort((a,b)=>b.date.localeCompare(a.date)||b.at-a.at);
 }
 db.companies=[c,...(db.companies||[]).filter(x=>x.id!==c.id)];
 return c.id;
}
module.exports={capture,directory,save,ensureCompany};
