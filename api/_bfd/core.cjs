'use strict';
const crypto=require('node:crypto'),S=require('./calendar.cjs');
const owner='christian@neilcreative.com',newId=()=>crypto.randomBytes(16).toString('hex');
const {catalog}=require('./stripe.cjs');
const site='https://neilcreative.com',adminPath='/brand-for-demand/admin',bookPath='/brand-for-demand/book';
const env=process.env,redirect=site+'/api/bfd';
const key='brand-for-demand/records-v1.json';
function guard(ok,message='Invalid request.',status=400){if(!ok)throw Object.assign(new Error(message),{safe:true,status})}
function empty(){const settings=S.defaults();settings.dates={'2026-12-25':[],'2027-01-01':[]};return {version:0,settings,products:catalog.map(p=>({...p,active:true,revision:1})),people:[],published:false}}
const items=db=>db.people.flatMap(p=>p.items);
function byId(db,id){guard(typeof id==='string'&&/^[a-f0-9]{32}$/.test(id));const r=items(db).find(r=>r.id===id);guard(r,'Request not found.',404);return r}
async function storage(){
 const {get,put,head,BlobPreconditionFailedError}=require('@vercel/blob');
 const read=()=>get(key,{access:'private',useCache:false});
 let res=await read();
 if(!res){
  try{await put(key,JSON.stringify(empty()),{access:'private',contentType:'application/json',addRandomSuffix:false,allowOverwrite:false})}
  catch(e){if(!(await read()))throw e}
  res=await read();
 }
 let etag=res?.blob?.etag;
 guard(etag&&res.statusCode===200,'Storage is not ready.',503);
 const db=await new Response(res.stream).json();
 // Map the original two unmodified offers to the verified Stripe prices on first read.
 for(const p of db.products){
   const original=catalog.find(x=>x.id===p.id&&x.amount===p.amount&&x.interval===p.interval&&x.flow===p.flow&&x.name===p.name);
   if(original&&!p.price&&p.revision===1)Object.assign(p,original);
 }
 // Use the store's canonical version for writes, even when a compressed
 // private response is served with a weak HTTP entity tag.
 const normalize=tag=>String(tag||'').replace(/^W\//,'').replace(/^"|"$/g,'');
 const conflict='Another update was saved. Refresh and try again.';
 let canonical=false;
 async function commit(){
  let step='version';
  try{
   if(!canonical){
    const info=await head(key);
    guard(info.etag&&normalize(info.etag)===normalize(etag),conflict,409);
    etag=info.etag;canonical=true;
   }
   const payload=JSON.stringify({...db,version:db.version+1});
   step='write';
   const wrote=await put(key,payload,{access:'private',ifMatch:etag,allowOverwrite:true,addRandomSuffix:false,contentType:'application/json'});
   db.version++;etag=wrote.etag;canonical=!!etag;
  }catch(e){
   if(e.safe)throw e;
   if((BlobPreconditionFailedError&&e instanceof BlobPreconditionFailedError)||/precondition/i.test(e.message))guard(false,conflict,409);
   const category=['etag','ifmatch','authorization','forbidden','already exists','access denied','token','rate limit','quota','timeout','fetch failed','invalid','suspended','overwrite','not found'].find(k=>String(e.message).toLowerCase().includes(k))||'other';
   const kind=/^[a-zA-Z_]{1,50}$/.test(e.constructor?.name)?e.constructor.name:'Unknown';
   console.error('Booking storage failed',step,kind,category);
   guard(false,'Could not save changes. Please retry shortly.',503);
  }
 }
 return {db,commit,lockRequest:async(id,fn)=>{const r=byId(db,id);return fn(r,async next=>{Object.assign(r,next);
   if(r.payment){
    const person=db.people.find(x=>x.items.includes(r));if(person)person.stage='Active';
    if(person?.email===r.email&&r.type==='advisory'&&r.product.id==='advisory'&&r.payment.subscription&&!sessionAccess(db,r.email)){
     (db.sessionAccess??=[]).push({email:r.email,name:r.name,subscription:r.payment.subscription});
    }
   }
   await commit()})},
 lockProduct:async(id,fn)=>{const old=db.products.find(x=>x.id===id);return fn(old,async next=>{if(old)Object.assign(old,next);else db.products.push(next);await commit()})}};
}
const digest=v=>crypto.createHash('sha256').update(v).digest('hex');
const cookie=(req,name)=>String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-'+name+'='))?.split('=')[1]||'';
const setCookie=(name,value,age)=>'__Host-'+name+'='+value+'; Path=/; Max-Age='+age+'; HttpOnly; Secure; SameSite=Lax';
function authenticated(req,db){
 const token=cookie(req,'bfd');
 return token.length===64&&db.sessions?.some(x=>x.until>Date.now()&&x.hash===digest(token))?{email:owner,emailVerified:true,role:'advisor'}:null;
}
const googleBase='https://www.googleapis.com/auth/';
const permissions=['openid','email',...['calendar.freebusy','calendar.events.owned','gmail.send','drive.file'].map(s=>googleBase+s)];
const credentials=()=>!!(env.BFD_GOOGLE_CLIENT_ID&&env.BFD_GOOGLE_CLIENT_SECRET);
async function call(url,method,body,token){
 const form=body instanceof URLSearchParams;
 const r=await fetch(url,{method,signal:AbortSignal.timeout(12000),headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':form?'application/x-www-form-urlencoded':'application/json'}:{})},body:body?(form?body:JSON.stringify(body)):undefined});
 if(!r.ok){
   console.error('Booking provider rejected',new URL(url).host,r.status);
   throw Object.assign(Error('Provider rejected request'),{providerStatus:r.status});
 }
 return r.status===204?{}:r.json();
}
function encrypt(token){
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',Buffer.from(digest(env.BFD_GOOGLE_CLIENT_SECRET),'hex'),iv);
 const enc=Buffer.concat([c.update(token,'utf8'),c.final()]);
 return [iv,enc,c.getAuthTag()].map(x=>x.toString('base64'));
}
function decrypt(value){
 const [iv,enc,tag]=value.map(x=>Buffer.from(x,'base64'));
 const c=crypto.createDecipheriv('aes-256-gcm',Buffer.from(digest(env.BFD_GOOGLE_CLIENT_SECRET),'hex'),iv);c.setAuthTag(tag);
 return Buffer.concat([c.update(enc),c.final()]).toString('utf8');
}
const tokenExchange=fields=>call('https://oauth2.googleapis.com/token','POST',new URLSearchParams({
 client_id:env.BFD_GOOGLE_CLIENT_ID,client_secret:env.BFD_GOOGLE_CLIENT_SECRET,...fields
}));
async function signIn(req,res,url,store){
 const {db,commit}=store,params=url.searchParams;
 function go(to,cookies){res.setHeader('Set-Cookie',cookies);res.writeHead(303,{Location:to});res.end()}
 guard(credentials(),'Google sign-in is being configured.',503);
 if(params.has('login')){
  const state=newId()+newId(),setup=(!db.grant||params.get('login')==='connect');
  const query=new URLSearchParams({client_id:env.BFD_GOOGLE_CLIENT_ID,redirect_uri:redirect,response_type:'code',state,login_hint:owner,scope:setup?permissions.join(' '):'openid email',...(setup?{access_type:'offline',prompt:'consent'}:{})});
  return go('https://accounts.google.com/o/oauth2/v2/auth?'+query,[setCookie('bfd-state',state,600)]);
 }
 const state=cookie(req,'bfd-state');
 guard(state&&state===params.get('state')&&params.get('code'),'Start sign-in again.',403);
 const response=await tokenExchange({grant_type:'authorization_code',code:params.get('code'),redirect_uri:redirect});
 const user=await call('https://openidconnect.googleapis.com/v1/userinfo','GET',null,response.access_token);
 guard(user.email_verified===true&&user.email===owner,'This account has no admin access.',403);
 if(response.refresh_token&&permissions.slice(2).every(s=>String(response.scope).split(' ').includes(s))){db.grant=encrypt(response.refresh_token);db.grantScopes=response.scope}
 guard(db.grant,'Connect Calendar, Gmail and Google Sheets to finish setup.',403);
 const login=newId()+newId();
 db.sessions=[...(db.sessions||[]).filter(x=>x.until>Date.now()).slice(-6),{hash:digest(login),until:Date.now()+7*86400000}];
 await commit();go('/admin',[setCookie('bfd',login,604800),setCookie('bfd-state','',0)]);
}
async function google(db){
 guard(credentials()&&db.grant,'Calendar connection required.',503);
 const result=await tokenExchange({grant_type:'refresh_token',refresh_token:decrypt(db.grant)});
 const api=(path,body,method='POST')=>call('https://www.googleapis.com/calendar/v3/'+path,method,body,result.access_token);
 const when=t=>new Date(t).toISOString();
 async function grid(){
   const start=Math.floor(Date.now()/S.tick)*S.tick,end=start+44*S.day;
   const ret=await api('freeBusy',{timeMin:when(start),timeMax:when(end),items:[{id:owner}]});
   const data=ret.calendars?.[owner];guard(data&&!data.errors?.length,'Calendar unavailable.',503);
   return S.freeGrid(start,end,data.busy);
 }
 async function event(r){
   const slot=r.interview||r,id='bfd'+r.id;
   const data={id,summary:r.interview?'Advisory interview':r.product.name,start:{dateTime:when(slot.start)},end:{dateTime:when(slot.end)},attendees:[{email:r.email}],conferenceData:{createRequest:{requestId:id,conferenceSolutionKey:{type:'hangoutsMeet'}}}};
   try{
    const created=await api('calendars/primary/events?sendUpdates=all&conferenceDataVersion=1',data);
    if(created?.hangoutLink)r.meeting=created.hangoutLink;
   }
   catch(e){
    if(e.providerStatus!==409)throw e;
    const existing=await api('calendars/primary/events/'+id,null,'GET');
    if(existing.hangoutLink)r.meeting=existing.hangoutLink;
    guard(existing.status!=='cancelled'&&Date.parse(existing.start.dateTime)===slot.start&&existing.attendees?.some(a=>a.email===r.email),'Recheck the calendar event.',409);
   }
 }
 async function mail(to,subject,text){
   guard(validEmail(to)&&!(/[\r\n]/.test(subject)));
   const payload=Buffer.from(['From: Christian Neil Jones <'+owner+'>','To: '+to,'Subject: '+subject,'MIME-Version: 1.0','Content-Type: text/plain; charset=utf-8','Content-Transfer-Encoding: base64','',Buffer.from(text).toString('base64').match(/.{1,72}/g).join('\r\n')].join('\r\n')).toString('base64url');
   await call('https://gmail.googleapis.com/gmail/v1/users/me/messages/send','POST',{raw:payload},result.access_token);
 }
 const sheet=(path,body)=>call('https://sheets.googleapis.com/v4/spreadsheets'+path,body?'POST':'GET',body,result.access_token);
 return {grid,event,mail,sheet,sheets:!!(result.scope||db.grantScopes)?.split(' ').includes(googleBase+'drive.file'),gmail:(result.scope||db.grantScopes)?.split(' ').includes(googleBase+'gmail.send')??false};
}
// Keep the audit schedule in its original location for existing requests.
// The first save freezes the other schedules so edits never propagate between them.
function schedules(db){
 return {audit:db.settings,client:db.clientHours||db.settings,interview:db.interviewHours||{...db.settings,length:30}}
}
function setHours(db,kind,settings){
 guard(['audit','client','interview'].includes(kind)&&S.valid(settings)&&(kind!=='interview'||settings.length===30),'Check the schedule and try again.')
 const all=schedules(db)
 all[kind]=settings
 db.settings=all.audit;db.clientHours=all.client;db.interviewHours=all.interview
}
function starts(db,grid,kind=false,now=Date.now()){
 const all=schedules(db)
 const s=all[kind===true?'interview':kind||'audit']
 const occupied=items(db).flatMap(r=>r.cancelled?[]:r.status==='approved'?[r]:r.interview?[r.interview]:[])
 occupied.push(...(db.clientMeetings||[]).filter(r=>r.status==='approved'))
 return S.available(s,grid,now,occupied)
}
function sessionAccess(db,email){
 return !!email&&email!==owner&&(db.sessionAccess||[]).find(row=>row.email===email)
}
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s);
function field(data,k,max=120,optional=false){
 const v=data?.[k]??'';
 guard(typeof v==='string'&&v.length<=max&&(optional||v.trim())&&!/[\x00-\x1f\x7f]/.test(v),'Check '+k+' and try again.');
 return v.trim();
}
function contact(data){
 const firstName=field(data,'firstName',100),lastName=field(data,'lastName',100),email=field(data,'email',254).toLowerCase();
 guard(validEmail(email),'Check your email address.');
 return {firstName,lastName,email,name:firstName+' '+lastName};
}
function submit(db,b,grid,ip){
 const p=db.products.find(p=>p.id===b.product&&p.active);
 guard(p&&p.revision===b.revision,'This offer changed. Please reload.',409);
 const d=b.data,who=contact(d),now=Date.now();
 const keys=['priority','industry','zip','city','state','offering','revenue','years',...(p.flow==='advisory'?['role','when','budget']:[])];
 const answers=Object.fromEntries(keys.map(k=>[k,field(d,k)]));
 guard(/^\d{5}$/.test(answers.zip)&&/^[A-Z]{2}$/.test(answers.state));
 const person=db.people.find(x=>x.email===who.email);
 const existing=person?.items.find(x=>x.product.id===p.id&&x.created>now-1800000&&x.requestedStart===(p.flow==='audit'?b.time:undefined));
 if(existing)return null;
 db.rates=(db.rates||[]).filter(x=>x.until>now);
 const hash=digest(ip+'-'+Math.floor(now/3600000));guard(db.rates.filter(x=>x.hash===hash).length<12,'Please try again later.',429);
 db.rates.push({hash,until:now+3600000});
 const r={...answers,...who,type:p.flow,product:{...p},created:now,id:newId(),site:field(d,'site',500,true)};
 if(p.flow==='audit'){
  guard(starts(db,grid).includes(b.time),'Please select another available time.',409);
  Object.assign(r,{status:'pending',requestedStart:b.time,length:db.settings.length,timezone:S.zone});
 }else r.phase='applied';
 if(person){person.items.unshift(r);if(['Waitlist','Closed'].includes(person.stage))person.stage='New'}else db.people.unshift({...who,id:newId(),items:[r],stage:'New',notes:'',follow:''});
 return r;
}
module.exports={S,owner,newId,site,adminPath,bookPath,empty,items,byId,storage,guard,digest,authenticated,signIn,credentials,google,starts,schedules,setHours,sessionAccess,contact,submit,cookie,setCookie};

