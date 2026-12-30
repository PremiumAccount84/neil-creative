'use strict';
const core=require('./core.cjs');
const {guard,contact,newId,owner}=core;
const schema=require('../../brand-for-demand/onboarding/questions.js');
const submissions=require('./submissions.cjs');
const crm=require('./companies.cjs');
const services=['audit','advisory','apply'];

// Register interest only. Never change an existing application from a public request.
async function register(b,ip){
 const who=contact(b),index=schema.choices.indexOf(b.support);
 guard(index>=0&&schema.validMobile(b.mobile),'Check your service and mobile number.');
 if(who.email===owner)return;
 const store=await core.storage(),{db}=store;
 if(db.people.some(p=>p.email===who.email&&p.items.some(x=>x.email===who.email&&x.application)))return;
 const r=submissions.waitlist(db,{ref:'sub_'+newId().slice(0,8),service:services[index],data:{...who,message:b.support}},ip);
 guard(r,'Please try again.',409);
 r.signup=true;
 r.question='Service preference';
 r.phone=b.mobile.trim();
 r.application={state:'draft',at:r.created,preference:b.support,revision:0,step:'company',draft:{...who,mobile:r.phone,support:b.support}};
 crm.capture(r,{attribution:b});
 await submissions.capture(store,r);
}

async function draft(store,r,b){
 const a=r.application;
 guard(a?.state==='draft','This application has already been submitted.',409);
 const upgrade=!!r.followupAuditId&&a.preference===schema.choices[1];
 if(upgrade){
  const audit=store.db.people.find(p=>p.email===r.email&&p.items.includes(r))?.items.find(x=>x.id===r.followupAuditId&&x.email===r.email);
  guard(audit&&require('./stripe.cjs').completed(audit),'Check your audit status in the dashboard.',409);
 }
 if(b.action==='readDraft'){
  const review=upgrade&&(a.advisoryEdit||!a.editing||a.step==='support');
  return {data:a.draft,upgrade,followup:!!r.followupAuditId,step:review?'review':a.step,revision:a.revision,editing:!review&&!!a.editing,advisoryEdit:!upgrade&&!!a.advisoryEdit};
 }
 guard(b.revision===a.revision,'Your draft has changed. Reload to see the latest version.',409);
 const input=b.data;
 guard(input&&typeof input==='object'&&JSON.stringify(input).length<=16000);
 const fields=schema.fields(input);
 const data={email:r.email};
 if(upgrade&&input.requestNote!=null){
  guard(typeof input.requestNote==='string'&&input.requestNote.length<=500);
  data.requestNote=input.requestNote;
 }
 for(const key of ['firstName','lastName','city','state','linkedin','social','goalOther','obstacleOther','volumeMetric','volumePeriod',...fields.map(q=>q.key)]){
  if(key==='email'||key==='name'||!Object.hasOwn(input,key))continue;
  const v=input[key];
  const field=fields.find(q=>q.key===key);
  // Keep earlier text answers in a resumed draft until the applicant selects categories.
  const legacy=key==='offering'&&typeof v==='string'&&v===a.draft.offering;
  if(field?.type==='multi'&&!legacy){
   guard(Array.isArray(v)&&v.length<=3&&new Set(v).size===v.length&&v.every(x=>field.limit.includes(x)));
  }else guard(typeof v==='string'&&v.length<=500);
  data[key]=v;
 }
 guard(schema.choices.includes(data.support)&&typeof data.mobile==='string'&&data.mobile.length<=24);
 if(r.followupAuditId)guard(data.support===a.preference,'Return to your dashboard to choose another service.',409);
 if(b.action==='saveDraft'){
  guard(b.step==='review'||fields.some(q=>q.key===b.step&&q.key!=='email'));
  Object.assign(a,{draft:data,step:b.step,editing:b.editing===true,advisoryEdit:b.advisoryEdit===true,revision:a.revision+1,at:Date.now(),preference:data.support});
  await store.commit();
  return {revision:a.revision};
 }
 guard(b.action==='apply');
 let answers;
 try{answers=schema.validate(data,{upgrade})}catch{guard(false,'Check your answers and try again.')}
 const who=contact(answers),now=Date.now(),{db}=store;
 const company=crm.ensureCompany(db,answers.company);
 const submission={id:newId(),at:now,data:answers,service:answers.support,question:r.question,initialAnswer:r.goal,attribution:r.attribution};
 (company.onboardings??=[]).unshift(submission);
 const person=db.people.find(p=>p.email===r.email&&p.items.includes(r));
 guard(person);
 // Keep the original waitlist copy and submission ID for delivery retries.
 const entry={...answers,...who,offering:answers.offering.join(', '),phone:answers.mobile,company:company.name,profileAt:now,
  id:submission.id,created:now,type:'application',product:{name:answers.support},leadId:r.id,attribution:r.attribution,
  application:{companyId:company.id,preference:answers.support,state:'pending',at:now,data:answers}};
 if(r.followupAuditId){
  entry.followupAuditId=r.followupAuditId;
  person.items.splice(person.items.indexOf(r),1);
 }else delete r.application;
 person.items.unshift(entry);
 if(person.stage==='Waitlist'||person.stage==='New')person.stage='In review';
 await submissions.capture(store,entry);
 return {submitted:true};
}

function decide(db,r,decision){
 const a=r.application,now=Date.now();
 const person=db.people.find(p=>p.email===r.email&&p.items.includes(r));
 guard(person&&a?.data&&r.type==='application','Review a submitted application.',409);
 const upgrade=a.state==='audit'&&decision==='advisory'&&person.items.some(x=>x.id===a.childId&&x.auditCompletedAt&&x.payment?.status==='paid'&&!x.cancelled);
 if(decision==='advisory'){
  guard(!person.items.some(x=>x.type==='advisory'&&!x.cancelled&&!x.deniedAt&&!['declined','screenedOut'].includes(x.phase)&&!x.sample&&x.id),'This client already has an advisory request or plan.',409);
  if(upgrade)guard(!person.items.some(x=>x.followupAuditId===a.childId&&['draft','pending','held'].includes(x.application?.state)),'Review the follow-up application instead.',409);
 }
 guard(upgrade||['pending','held','recommendAudit','recommendAdvisory'].includes(a.state),'Already reviewed.',409);
 guard(['held','declined','recommendAudit','recommendAdvisory','audit','advisory'].includes(decision));
 a.state=decision;a.decidedAt=now;
 if(!['advisory','audit'].includes(decision)){
  if(person.stage==='In review'||person.stage==='Waitlist')person.stage=decision==='held'?'Waitlist':decision==='declined'?'Closed':'In review';
  return r;
 }
 const p=db.products.find(p=>p.id===decision&&p.active);
 guard(p&&p.flow===decision&&p.amount===(decision==='audit'?50000:250000)&&p.interval===(decision==='audit'?'once':'month'),'Check the active product and price before approval.',409);
 const child={...a.data,...contact(r),id:newId(),created:now,applicationId:r.id,product:{...p},type:decision,phone:r.phone};
 if(decision==='audit')Object.assign(child,{status:'authorized',approvedAt:now,approvedBy:owner});
 else Object.assign(child,{phase:'invited',invite:newId()+newId(),invitedAt:now});
 a.childId=child.id;person.items.unshift(child);
 if(person.stage==='Waitlist')person.stage='In review';
 return child;
}
module.exports={register,draft,decide};
