'use strict';
const {owner,site,adminPath,guard,digest,newId,items,contact,google}=require('./core.cjs');
const columns=['Received (Eastern)','Form','Service','First name','Last name','Email','Requested time (Eastern)','Priority','Industry','ZIP code','City','State','Product or service','Website or social profile','Annual revenue','Years in operation','Role','Start date','Budget','Waitlist question','Response','Price offered','Submission ID'];
const tab='Submissions';
const range=tab+'!A:W';
const url=id=>'https://docs.google.com/spreadsheets/d/'+id+'/edit';
const idOK=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{20,140}$/.test(id);
const date=t=>new Date(t).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/New_York'});
const forms={application:'Application',audit:'Audit request',advisory:'Advisory application',waitlist:'Waitlist',test:'TEST ONLY'};
function responseRow(r){
 const p=r.product;
 const online=[r.site,r.linkedin&&'LinkedIn: '+r.linkedin,r.social&&'Social media: '+r.social].filter(Boolean).join('\n');
 const amount=p?.amount?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(p.amount/100)+(p.interval==='month'?' per month':' one time'):'';
 return [date(r.created),forms[r.type],p.name,r.firstName,r.lastName,r.email,r.requestedStart?date(r.requestedStart):'',r.priority,r.industry,r.zip,r.city,r.state,r.offering,online,r.revenue,r.years,r.role,r.when,r.budget,r.question,r.goal,amount,r.id].map(v=>String(v??''));
}
async function createSheet(g){
 guard(g?.sheets,'Connect Google Sheets in Settings first.',409);
 const header=columns.map(name=>({userEnteredValue:{stringValue:name},userEnteredFormat:{
  backgroundColor:{red:0.09,green:0.087,blue:0.065},verticalAlignment:'MIDDLE',
  textFormat:{bold:true,foregroundColor:{red:0.89,green:1,blue:0.36}}
 }}));
 const widths=[201,192,220,140,140,249,220,268,210,104,142,90,170,242,163,175,145,180,195,355,405,186,280];
 const made=await g.sheet('',{properties:{title:'Brand for Demand | Form Submissions',timeZone:'America/New_York',locale:'en_US'},
  sheets:[{properties:{sheetId:0,title:tab,gridProperties:{rowCount:1000,columnCount:columns.length,frozenRowCount:1,frozenColumnCount:1},tabColor:{red:0.73,green:0.89,blue:0.08}},
    basicFilter:{range:{sheetId:0,startRowIndex:0,startColumnIndex:0,endColumnIndex:columns.length}},
    data:[{rowData:[{values:header}],rowMetadata:[{pixelSize:38}],columnMetadata:widths.map(pixelSize=>({pixelSize}))}]}]});
 guard(idOK(made.spreadsheetId),'Google did not return a spreadsheet.',503);
 return made.spreadsheetId;
}
async function checkSheet(g,id){
 if(!g?.sheets||!idOK(id))return false;
 const header=await g.sheet('/'+id+'/values/'+tab+'!A1:W1');
 return columns.every((v,i)=>header.values?.[0]?.[i]===v);
}
async function append(g,id,row,retry){
 guard(await checkSheet(g,id),'Check your spreadsheet connection and header row.',409);
 if(retry){
   const ids=await g.sheet('/'+id+'/values/'+tab+'!W2:W');
   if(ids.values?.some(v=>v[0]===row.at(-1)))return;
 }
 // RAW keeps leading zeroes and makes text beginning with an equals sign inert.
 const response=await g.sheet('/'+id+'/values/'+range+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS&includeValuesInResponse=true&responseValueRenderOption=UNFORMATTED_VALUE',{values:[row]});
 const written=response.updates?.updatedData?.values?.[0];
 guard(written&&row.every((v,i)=>v===(written[i]??'')),'The spreadsheet write could not be confirmed.',503);
}
const services={
 apply:['General','What are you trying to accomplish?'],
 consultation:['Consultation','What’s the one decision you keep second-guessing?'],
 audit:['Brand Audit','Share your website or social profile and one goal for your brand.'],
 advisory:['Executive Advisory','What decision are you weighing right now?'],
 implementation:['Implementation','What do you need built?']
};
function waitlist(db,b,ip){
 guard(typeof b.service==='string'&&Object.hasOwn(services,b.service));
 guard(typeof b.ref==='string'&&/^sub_[a-z0-9]{8}$/.test(b.ref));
 const [service,question]=services[b.service];
 const who=contact(b.data);
 const r=items(db).find(x=>x.ref===b.ref);
 if(r){guard(r.email===who.email&&r.goal===b.data.message&&r.product.name===service,'Please submit again.',409);return null}
 const msg=b.data.message;
 guard(typeof msg==='string'&&msg.trim()&&msg.length<=500&&!/[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(msg));
 const now=Date.now(),hash=digest('waitlist:'+ip+'-'+Math.floor(now/3600000));
 db.rates=(db.rates||[]).filter(x=>x.until>now);
 guard(db.rates.filter(x=>x.hash===hash).length<12,'Please try again later.',429);
 db.rates.push({hash,until:now+3600000});
 if(who.lastName==='—'){who.lastName='';who.name=who.firstName}
 const record={...who,created:now,id:newId(),type:'waitlist',product:{name:service},ref:b.ref,question,goal:msg};
 const person=db.people.find(x=>x.email===who.email);
 if(person)person.items.unshift(record);
 else db.people.unshift({...who,id:newId(),items:[record],stage:'Waitlist',notes:'',follow:''});
 return record;
}
async function preserveWaitlist(r){
 const subject='Brand for Demand waitlist - '+r.product.name;
 const key='sb_publishable_v_UsqCq_AHjTqptN93prDw_yCsZc99t';
 const response=await fetch('https://htcunyeepqjcbxlfpcny.supabase.co/rest/v1/rpc/submit_questionnaire',{
  method:'POST',signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key},
  body:JSON.stringify({p_flow:'referral',p_sub_id:r.ref,p_role:subject,p_first_name:r.firstName,p_last_name:r.lastName||'—',p_email:r.email,p_phone:null,p_company:null,p_background:[subject,r.question,r.goal].join('\n')})
 });
 if(!response.ok)throw Error('Existing waitlist unavailable');
 const raw=await response.text(),result=raw.trim()?JSON.parse(raw):null;
 if(result===false||result?.success===false||result?.ok===false||result?.error)throw Error('Waitlist copy declined');
}
async function notifyOwner(r,g){
 const submitted=r.type==='application';
 const upgrade=submitted&&r.followupAuditId&&r.application.preference===require('../../brand-for-demand/onboarding/questions.js').choices[1];
 const title=upgrade?'Upgrade requested':submitted?'Application submitted':'New signup';
 const name=(submitted?r.company:r.name)||r.email;
 const subject='Brand for Demand | '+title+' - '+name.replace(/[^\x20-\x7e]/g,' ').trim().slice(0,100);
 const details=submitted?require('../../brand-for-demand/onboarding/questions.js').rows(r.application.data):
   [['Name',r.name],['Email',r.email],['Mobile number',r.phone],['Service preference',r.goal]];
 const body=[
  upgrade?'A Brand Audit client requested Executive Advisory using their existing application. Review their answers below.':submitted?'A completed application is ready for your review.':'A new signup was saved before email verification.',
  date(r.created)+' ET',
  'Open the application pipeline\n'+site+'/admin/pipeline',
  ...details.map(([label,value])=>label+'\n'+value)
 ].join('\n\n');
 await require('./members.cjs').mail(owner,subject,body,'bfd/'+r.id,g);
}
function markPending(r){
 r.copies={sheet:false,email:false,...(r.type==='waitlist'?{waitlist:false}:{}),attempted:Date.now()};
}
const pending=db=>[...items(db),db.checkRecord].filter(r=>r?.copies&&Object.values(r.copies).includes(false));
async function transfer(store,r,existing,retry=false){
 const {db}=store,row=responseRow(r),copies=r.copies;
 const g=existing||await google(db).catch(()=>null);
 const actions=[];
 const run=(key,task)=>{
   if(copies[key]===false)actions.push(Promise.resolve().then(task).then(()=>{copies[key]=true}).catch(e=>console.error('Submission copy pending',key,e.providerStatus||e.status||e.name)));
 };
 run('waitlist',()=>preserveWaitlist(r));
 run('sheet',()=>append(g,db.sheetId,row,retry));
 run('email',async()=>{
   if(r.signup||r.type==='application'&&r.application?.data)return notifyOwner(r,g);
   const associated=idOK(db.sheetId)?'\n\nView submissions\n'+url(db.sheetId):'';
   const intro=r.type==='test'?'This is a delivery check. No booking or client was created.':'A new '+forms[r.type].toLowerCase()+' was submitted.';
   const lines=columns.flatMap((field,i)=>row[i]?[field+'\n'+row[i]]:[]).join('\n\n');
   const subject=r.type==='test'?'[TEST] Brand for Demand submission delivery':'Brand for Demand - '+forms[r.type]+' - '+r.product.name.replace(/[^\x20-\x7e]/g,'');
   await g.mail(owner,subject,intro+'\n\n'+lines+'\n\nOpen admin\n'+site+adminPath+associated);
 });
 await Promise.all(actions);
 await store.commit();
}
async function capture(store,r,g){
 markPending(r);
 await store.commit();
 // A stored request survives a provider outage. Retry only the missing copies from Requests.
 try{await transfer(store,r,g)}catch(e){console.error('Check submission delivery',e.name)}
}
async function status(db,g){
 const ok=await checkSheet(g,db.sheetId).catch(()=>false);
 return {canCreate:!!g?.sheets,sheetURL:idOK(db.sheetId)?url(db.sheetId):'',sheetReady:ok,
   tested:!!(db.checkRecord?.copies.sheet&&db.checkRecord.copies.email),pendingCopies:pending(db).length};
}
async function manage(store,action){
 const {db}=store;
 if(action==='sheet-create'){
  guard(!db.sheetId,'A spreadsheet is already linked.',409);
  db.sheetId=await createSheet(await google(db));await store.commit();
 }else if(action==='sheet-check'){
  guard(!db.checkRecord&&idOK(db.sheetId),'Delivery check unavailable.',409);
  const record={created:Date.now(),type:'test',id:newId(),product:{name:'Delivery check'},firstName:'Neil Creative',lastName:'Test',email:owner,goal:'TEST ONLY. No booking, client or charge.'};
  db.checkRecord=record;await capture(store,record);
 }else if(action==='sync-copies'){
  const r=pending(db)[0];guard(r,'No outstanding copies.',409);
  guard(Date.now()-r.copies.attempted>30000,'Delivery is in progress. Refresh in a moment.',409);
  r.copies.attempted=Date.now();await store.commit();await transfer(store,r,null,true);
 }
}
module.exports={waitlist,manage,capture,status,checkSheet,responseRow};

