'use strict';
const {guard,digest,items,contact,newId}=require('./core.cjs');
const schema=require('../../brand-for-demand/onboarding/questions.js');
const submissions=require('./submissions.cjs');
const crm=require('./companies.cjs');

async function onboard(store,b,ip){
 const {db}=store;
 guard(b.data&&typeof b.data==='object'&&typeof b.ref==='string'&&/^sub_[a-z0-9]{8}$/.test(b.ref));
 let data;
 try{data=schema.validate(b.data)}catch{guard(false,'Check your answers and try again.')}
 const who=contact(data);
 const fingerprint=digest(JSON.stringify(data));
 let r=items(db).find(x=>x.type==='waitlist'&&x.ref===b.ref);
 const follow=b.token!==undefined;
 if(follow){
  guard(typeof b.token==='string'&&/^[a-f0-9]{32}$/.test(b.token)&&r?.profileKey===digest(b.token)&&r.email===who.email,'Please reopen the profile from your waitlist confirmation.',403);
 }else if(r){
  guard(!r.profileKey&&r.email===who.email&&r.profileHash===fingerprint,'Refresh to start a new profile.',409);
 }
 if(r?.profileHash){
  guard(r.profileHash===fingerprint,'This profile has already been submitted.',409);
  return;
 }
 if(!follow){
  r=submissions.waitlist(db,{ref:b.ref,service:'apply',data:{...who,message:data.goal}},ip);
  guard(r,'Refresh and try again.',409);
  crm.capture(r,b);
 }
 const now=Date.now();
 const company=crm.ensureCompany(db,data.company);
 // Append self-reported information. Never replace owner-entered fields or change access.
 const submission={id:newId(),at:now,data,service:r.product.name,question:r.question,initialAnswer:r.goal,attribution:r.attribution};
 (company.onboardings??=[]).unshift(submission);
 r.profileHash=fingerprint;
 r.profileAt=now;
 r.company=company.name;
 if(follow)await store.commit();
 else await submissions.capture(store,r);
}
module.exports={onboard};
