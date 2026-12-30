'use strict';
const c=require('node:crypto'),z=require('node:zlib');
const portal=require('./portal.cjs');
const base='https://neilcreative.com',home=base+'/thumbprint';
let settings,termsId;
async function loadSettings(){
 if(settings)return;
 const file=await require('@vercel/blob').get('neil-private/tpr-settings-v1.bin',{access:'private',useCache:false});
 check(file?.statusCode===200,'Service settings are unavailable.',503);
 const data=await new Response(file.stream).json();
 check(data.home===home&&data.terms&&data.product&&data.months,'Service settings are incomplete.',503);
 data.terms=data.terms.replace('Service begins when Stripe processes your first payment.', 'Your first payment covers the service month shown at checkout. If you enroll before the 21st, you pay for the current month. From the 21st onward, you pay for next month. Each payment covers a full month without proration.').replace('today and automatically each month','today and automatically on each subsequent 21st for the following month').replace('before the next renewal date','before the next billing date on the 21st').replace('current paid month','last paid service month').replace(/<small>NC-[^<]+<\/small>/,'<small>NC · Advance billing v3</small>');
 data.terms=data.terms.replace('<b>Technology and transition</b>', '<b>Landing pages and CRM</b><p>CRM management includes hosting and maintenance for up to five landing pages. Additional pages are billed at the per-page rate shown at checkout. There is no setup charge for the pages in this order. If you end CRM management alone, the selected pages stay live. From the next billing cycle, the per-page rate shown in your order applies until you cancel hosting in writing or complete a migration. We’ll confirm the effective date and revised total in writing. Canceling all services includes hosting.</p><b>Technology and transition</b>');
 data.terms=data.terms.replace('Setup fees apply once at checkout. ','');
 settings=data;termsId=hash(terms())
}
const hash=x=>c.createHash('sha256').update(x).digest('hex');
const money=x=>(x/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
const escape=x=>String(x).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const check=(ok,msg='Review your selections and try again.',status=400)=>{if(!ok)throw Object.assign(new Error(msg),{status,public:true})};
const id=()=>c.randomBytes(18).toString('hex');
const validId=x=>typeof x==='string'&&/^[a-f0-9]{36}$/.test(x);
const lock=(value,key,iv=c.randomBytes(12))=>{
 const e=c.createCipheriv('aes-256-gcm',key,iv);
 const data=Buffer.concat([e.update(value),e.final()]);
 return Buffer.concat([iv,e.getAuthTag(),data])
};
function unlock(data,key){
 const d=c.createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
 d.setAuthTag(data.subarray(12,28));return Buffer.concat([d.update(data.subarray(28)),d.final()])
}
let sealed;
async function loadPage(){
 if(sealed)return;
 const file=await require('@vercel/blob').get('neil-private/tpr-v2.bin',{access:'private',useCache:false});
 check(file?.statusCode===200,'The questionnaire is unavailable. Try again shortly.',503);
 sealed=Buffer.from(await new Response(file.stream).arrayBuffer())
}
function openPage(key){return z.brotliDecompressSync(unlock(sealed.subarray(16),key)).toString()}
async function access(code){
 if(typeof code!=='string'||!/^\d{10}$/.test(code.trim()))return null;
 const key=await new Promise((resolve,reject)=>c.scrypt(code.trim(),sealed.subarray(0,16),32,{N:65536,r:8,p:1,maxmem:100663296},(err,result)=>err?reject(err):resolve(result)));
 try{openPage(key);return key}catch{return null}
}
let cookieKey;
async function initSession(){
 if(cookieKey)return;
 const {get,put}=require('@vercel/blob');
 const path='neil-private/tpr-session-key-v1.bin';
 const read=()=>get(path,{access:'private',useCache:false});
 let file=await read();
 if(!file){
  try{await put(path,c.randomBytes(32),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/octet-stream'})}
  catch(err){if(!(file=await read()))throw err}
  if(!file)file=await read()
 }
 check(file?.statusCode===200,'Sign-in is temporarily unavailable. Please try again.',503);
 const key=Buffer.from(await new Response(file.stream).arrayBuffer());
 check(key.length===32,'Please contact Neil Creative about your access code.',503);
 cookieKey=key
}
function sessionKey(){return cookieKey}
function session(req){
 try{
 const cookie=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(x=>x.startsWith('__Host-nctpr='));
 if(!cookie)return null;
 const data=unlock(Buffer.from(cookie.split('=')[1],'base64url'),sessionKey());
 return data.length===40&&data.readDoubleBE(32)>Date.now()?data.subarray(0,32):null;
 }catch{return null}
}
function setSession(res,key){
 const data=Buffer.alloc(40);key.copy(data);data.writeDoubleBE(Date.now()+28800000,32);
 res.setHeader('Set-Cookie','__Host-nctpr='+lock(data,sessionKey()).toString('base64url')+'; Path=/; Max-Age=28800; HttpOnly; Secure; SameSite=Lax')
}
function config(html){return JSON.parse(html.match(/id="config">([^<]+)</)[1])}
function text(x,n){check(typeof x==='string'&&x.length<=n);return x.trim()}
function price(x,cfg){
 check(x&&typeof x.main==='boolean'&&Array.isArray(x.brands)&&Array.isArray(x.pages)&&x.brands.length<=40&&x.pages.length<=100);
 const item=k=>cfg.items.find(i=>i.id===k),t=item('tech'),o=cfg.offer,lines=[],used=new Set(),names=new Set();
 const add=(name,amount,work)=>{check(Number.isSafeInteger(amount)&&amount>0);lines.push({name,amount:amount*100,work})};
 if(x.main)add(cfg.client,item('marketing').price,item('marketing').desc);
 for(const b of x.brands){
  check(b&&typeof b.id==='string'&&!used.has(b.id)&&Array.isArray(b.roles)&&b.roles.length>0&&b.roles.length<=3&&new Set(b.roles).size===b.roles.length);
  used.add(b.id);
  const i=item(b.id),name=i?.name||text(b.name,80);
  check(i?.sub||(/^custom[1-9]\d*$/.test(b.id)&&name&&!cfg.items.some(v=>v.name.toLowerCase()===name.toLowerCase())));
  check(!names.has(name.toLowerCase()));names.add(name.toLowerCase());
  if(i?.requireCore&&b.roles.includes('marketing'))check(b.roles.includes('tech'));
  for(const role of b.roles){
   const nameForRole=name+' · '+settings.labels[role];
   const fixed=i?.linkedService;
   if(role==='development'&&fixed)add(nameForRole,item(fixed).price,settings.pricing[fixed]);
   else if(role==='tech'&&(i?.siteFee||cfg.additionalSite))add(nameForRole,i?.siteFee||cfg.additionalSite,i?.technicalTask||'Host and maintain the existing site. New builds are separate.');
   else if(Object.hasOwn(cfg.brandRates,role)&&!(fixed&&role==='program')){
    if(i?.requireCore)check(b.roles.includes('tech')&&b.roles.includes('marketing'));
    add(nameForRole,cfg.brandRates[role],settings.pricing[role==='program'?'participation':role])
   }else check(false,'This service is unavailable. Refresh your selections.')
  }
 }
 check(!!x.crm===!!x.advice&&(!x.crm||x.crm===true));
 if(x.crm)add(t.shortName,t.price,t.work);
 const unique=new Set(),pages=[];let setup=0;
 for(const p of x.pages){
  const name=text(p.name,80),key=name.toLowerCase().replace(/\s+/g,' ');
  check(name&&!unique.has(key)&&typeof p.fresh==='boolean');unique.add(key);
  if(p.fresh)setup+=t.build*100;
  pages.push(name+(p.fresh?' (new)':' (existing)'))
 }
 if(pages.length){
  const included=x.crm?Math.min(t.includedPages,pages.length):0,billable=pages.length-included;
  const work=pages.join(', ')+'. '+(x.crm?'Up to '+t.includedPages+' included with CRM. '+(billable?billable+' extra at '+money(t.monthly*100)+' each per month.':'Additional pages are '+money(t.monthly*100)+' each per month.'):'Hosting and maintenance at '+money(t.monthly*100)+' per page each month.');
  lines.push({name:'Landing pages · '+pages.length,work,amount:t.monthly*billable*100})
 }
 const standard=lines.reduce((sum,l)=>sum+l.amount,0);
 check(standard>0&&(!x.code||x.code===o.code));
 const discount=x.code===o.code&&standard>o.threshold*100?Math.round(standard*o.percent/100):0;
 const monthly=standard-discount;
 check(x.standard===standard/100&&x.setup===setup/100&&x.monthly===monthly/100,'Your selections have changed. Review your estimate again before continuing.');
 return {lines,cycle:cycle(),...(x.crm&&pages.length?{hosting:{count:pages.length,each:t.monthly*100}}:{}),...(Array.isArray(x.outside)&&x.outside.length?{outside:x.outside.slice(0,40).map(n=>text(n,180))}:{}),standard,monthly,discount,setup,threshold:o.threshold*100,percent:o.percent,code:discount?o.code:'',person:text(x.person,100),note:text(x.note,450),exit:cfg.items.filter(i=>i.existing&&!x.brands.some(b=>b.id===i.id&&b.roles.includes('tech'))).map(i=>i.name)}
}
const savingsStyle=`
.nc-savings{box-sizing:border-box;background:#c1fa55;color:#13200e;border:0;border-radius:22px;text-align:left;padding:clamp(19px,5vw,30px);margin:0 0 20px;overflow-wrap:anywhere;line-height:1.2;font-variant-numeric:tabular-nums;break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.nc-savings .nc-applied{display:flex;gap:8px;align-items:center;font-size:13px;font-weight:700;letter-spacing:.01em}
.nc-savings .nc-applied:before{content:'✓';background:#192712;color:#c1fa55;display:grid;place-items:center;border-radius:50%;width:20px;height:20px}
.nc-savings .nc-off{font-size:clamp(49px,13vw,76px);font-weight:800;letter-spacing:-.071em;margin:15px 0 8px;line-height:1}
.nc-savings .nc-months{font-weight:650;font-size:18px;letter-spacing:-.03em}
.nc-savings .nc-price{display:flex;flex-wrap:wrap;align-items:baseline;gap:5px 12px;margin:19px 0 6px;border-top:1px solid #28361e44;padding-top:17px}
.nc-savings .nc-price b{font-size:clamp(24px,6vw,32px);letter-spacing:-.05em;line-height:1.1}
.nc-savings .nc-price del{font-size:17px;color:#364a29}
.nc-savings .nc-save{font-size:16px;line-height:1.4;letter-spacing:-.02em}
.nc-savings .nc-after{margin-top:13px;font-size:14px;color:#304520}
#offerPanel.applied{padding:0;background:transparent;border:none}
#offerPanel.applied #offerBody{margin:0}
#offerPanel.applied .offerHead,#offerPanel.applied #offerFeedback,#offerPanel.applied .offerEntry input{display:none}
#offerPanel.applied .offerEntry{justify-content:flex-end;margin-top:-13px}
#offerPanel.applied .offerEntry button{border:0;text-decoration:underline;text-underline-offset:3px;height:44px;padding:0 3px}
#offerPanel.applied #offerTerms{margin-top:3px}
`;
function savingsHTML(percent,months,monthly,standard,saved,total,code){
 return '<div class="nc-savings" role="status"><div class="nc-applied">Code applied · '+code+'</div><div class="nc-off">'+percent+'% OFF</div><div class="nc-months">For your first '+months+' months</div><div class="nc-price"><b>'+monthly+'/mo</b><del>'+standard+'/mo</del></div><div class="nc-save">You save <b>'+saved+' a month</b>.<br>That’s <b>'+total+'</b> over '+months+' months.</div><div class="nc-after">Starting in month '+(months+1)+', your rate returns to '+standard+'/mo.</div></div>'
}
const scopeTitle='Infrastructure & Services';
const scopeIntro='One monthly payment brings your services, technology and ongoing support together, with Neil Creative as your single point of contact.';
function present(html){
 // Show the combined description only when the selection includes technology.
 const show=(original,combined)=>"((cart.tech||pages().length||scope().rows.some(row=>row.site))?"+JSON.stringify(combined)+":"+JSON.stringify(original)+")";
 const title='Your scope of work',intro='Review your selections and total. You can make changes before checkout.';
 return html.replace("'"+title+"'",show(title,scopeTitle)).replace("'"+intro+"'",show(intro,scopeIntro))
  .replace('>Scope overview<','>Your plan<').replace("'Final review'","'Membership review'")
}
const css=`*{box-sizing:border-box}body{margin:0;background:#f6f7f4;color:#151814;font:16px/1.48 -apple-system,BlinkMacSystemFont,Arial,sans-serif}main{max-width:670px;margin:auto;padding:0 20px 55px}header{display:flex;justify-content:space-between;gap:14px;align-items:center;padding:26px 0;border-bottom:1px solid #cccfc9;margin-bottom:38px}header b{font-size:21px;letter-spacing:-1px}header b:after{content:"";display:inline-block;width:9px;height:9px;margin-left:3px;background:#b9f647}small,header span{font-size:12px;text-transform:uppercase;letter-spacing:.12em;font-weight:650}header span{text-align:right;color:#50574e}h1{font-size:clamp(32px,6vw,44px);letter-spacing:-.05em;line-height:1.06;margin:14px 0}h2{font-size:22px;letter-spacing:-.035em;margin:0 0 14px}p{margin:8px 0 15px;color:#494e47}a{color:#2c4c17;font-weight:600}section{padding:21px;margin:19px 0;border-radius:20px;background:white;border:1px solid #e2e5df;overflow-wrap:anywhere}.amount{background:#182017;color:#fff}.amount p{color:#d6dfd4}.amount strong{color:#c4fc61;font-size:24px}label{font-weight:600;display:block}input:not([type=checkbox]),textarea{width:100%;padding:14px;font:inherit;border:1px solid #bcc5b7;border-radius:12px;margin:7px 0 14px;background:#fff;color:#111}input[type=checkbox]{width:22px;height:22px;accent-color:#203418;flex-shrink:0;margin:1px 0}.consent{display:flex;align-items:flex-start;gap:12px;padding:14px 0}.button,button{display:block;text-align:center;text-decoration:none;font:inherit;background:#bffa56;color:#14200e;font-weight:650;padding:15px;border:0;width:100%;border-radius:14px;cursor:pointer}button:disabled{opacity:.5;cursor:default}.pair{display:flex;gap:14px;justify-content:space-between;align-items:baseline;flex-wrap:wrap;margin:9px 0}.pair strong{margin-left:auto}.help{font-size:14px;margin:12px 0}.alert{background:#fff0cf;padding:14px;border-radius:12px}hr{border:none;border-top:1px solid #d7dbd2;margin:17px 0}.amount hr{border-color:#485543}input:focus-visible,a:focus-visible,button:focus-visible{outline:3px solid #54882e;outline-offset:3px}@media(max-width:390px){header b{font-size:19px}header span{font-size:10px}section{padding:16px}main{padding-inline:16px}}@media print{button,form,.button{display:none}}`;
function page(title,body){return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${escape(title)} | Neil Creative</title><style>${css}${savingsStyle}</style></head><body><main><header><b>Neil Creative</b><span>${escape(settings?.client||"")}</span></header><h1>${escape(title)}</h1>${body}</main></body></html>`}
const hidden=(n,v)=>'<input type="hidden" name="'+n+'" value="'+escape(v)+'">';
const post=(action,order='')=>'<form method="post" action="/thumbprint">'+hidden('action',action)+hidden('order',order);
const link=(href,title)=>'<a class="button" href="'+escape(href)+'">'+escape(title)+'</a>';
function gate(error=false,order=''){
 return page('Your membership',`<section><h2>Thumbprint account</h2><p>Sign in to choose services, view your plan or manage billing.</p><a class="button" href="/thumbprint/portal">Sign in with email</a></section><section><h2>Set up your membership</h2><p>Use your access code to select services and review your monthly price before paying.</p>${post('unlock',order)}<label for="pin">Access code</label><input type="password" name="code" id="pin" required inputmode="numeric" maxlength="10" autocomplete="current-password">${error?'<p role="alert">That code didn’t match. Try again.</p>':''}<button>Choose services</button></form></section><p style="text-align:center"><a href="/thumbprint?preview=1">View as Client</a></p>`)
}
function terms(){return settings.terms}
const pair=(name,amount)=>'<div class="pair"><span>'+escape(name)+'</span><strong>'+money(amount)+'</strong></div>';
function detail(q,paid=false){
 const card=q.discount?savingsHTML(q.percent,settings.months,money(q.monthly),money(q.standard),money(q.discount),money(q.discount*settings.months),escape(q.code)):'';
 const heading=q.lines.some(l=>l.name.endsWith(' · '+settings.labels.tech)||l.name.startsWith('Landing pages · ')||l.name==='CRM & Lead Routing')
  ?'<h2>'+escape(scopeTitle)+'</h2><p>'+escape(scopeIntro)+'</p>':'<h2>Monthly services</h2>';
 const breakdown='<section>'+heading+q.lines.map(l=>(l.amount?pair(l.name,l.amount):'<b>'+escape(l.name)+' · Included with CRM</b>')+'<p class="help">'+escape(l.work)+'</p>').join('')+
 (q.hosting?'<hr><b>If CRM management ends</b><p>'+escape(hostingText(q))+'</p>':'')+
 (q.exit.length?'<p class="alert">Exit plan needed for '+escape(q.exit.join(' and '))+'. Confirm migration before ending coverage.</p>':'')+
 (q.outside?.length?'<hr><b>Outside this payment</b><p>'+q.outside.map(escape).join(', ')+'</p>':'')+(q.note?'<hr><b>Requests for discussion</b><p>'+escape(q.note)+'</p>':'')+'</section>';
 const schedule='<section class="amount"><h2>Monthly membership</h2>'+
 pair('Standard monthly rate',q.standard)+(q.discount?pair(q.code+' · '+q.percent+'% off',-q.discount)+pair('Months 1–'+settings.months+', per month',q.monthly)+pair('Month '+(settings.months+1)+' onward, per month',q.standard):'')+
 (q.setup?pair('One-time setup',q.setup):'')+'<hr>'+pair(q.cycle?(paid?'First payment':'Due today')+' · '+q.cycle.first:'First payment',q.monthly+q.setup)+(q.cycle?pair('Next payment · '+q.cycle.renew,q.monthly)+'<p class="help">'+escape(billingText(q))+'</p>':'')+pair(settings.months+'-month minimum'+(q.setup?' including setup':''),q.monthly*settings.months+q.setup)+(q.discount?'<p class="help">Discount applies only to monthly services over '+money(q.threshold)+' before discounts.</p>':'')+'</section>'
 return card+schedule+breakdown
}

const orderLink=order=>home+'?order='+order;
const reviewLink=order=>home+'/manage?order='+order;
function hostingText(q){
 if(!q.hosting)return '';
 const {each,count}=q.hosting;
 return 'If you end CRM management alone, hosting continues at '+money(each)+' per page per month ('+money(each*count)+' for '+count+(count===1?' page':' pages')+') on the next billing cycle until you cancel hosting in writing or complete a migration.'
}
function authorization(q){
 if(q.cycle)return 'I authorize Neil Creative to charge '+money(q.monthly+q.setup)+' today for '+q.cycle.first+(q.setup?' including setup':'')+', then '+money(q.monthly)+' automatically on the 21st starting '+q.cycle.renew+' for the following month. I agree to a six-month minimum and monthly renewal until canceled.'+(q.discount?' I authorize automatic payments of '+money(q.standard)+' per month starting '+q.cycle.standardDate+'.':'')+(q.hosting?' I authorize continued hosting at the per-page rate shown above if I end CRM management only.':'');
 return settings.renewal.replace('{today}',money(q.monthly+q.setup)).replace('{setup}',q.setup?' including '+money(q.setup)+' for setup':'').replace('{monthly}',money(q.monthly)).replace('{standard}',money(q.standard))
}
function confirmForm(q,selection,order=''){
 return post(order?'pay':'start',order)+hidden('cycle',q.cycle?.anchor||'')+hidden('version',termsId)+hidden('selection',selection)+
 '<section><h2>Confirm your membership</h2><label for="signer">Authorized representative’s full name</label><input id="signer" name="signer" value="'+escape(q.person||'')+'" required maxlength="100" autocomplete="name"><label for="billing">Billing email</label><input id="billing" name="billing" type="email" autocomplete="email" required maxlength="254"><small style="display:block;text-transform:none;letter-spacing:0;font-weight:400">Used for checkout and payment reminders.</small>'+
 '<label class="consent"><input type="checkbox" name="accept" value="yes" required>'+escape(settings.agreement)+'</label>'+
 '<label class="consent"><input type="checkbox" name="renew" value="yes" required>'+authorization(q)+'</label>'+
 '<p class="help">You’ll pay '+money(q.monthly+q.setup)+' on Stripe by card or Apple Pay on an eligible device. Your membership starts when payment succeeds.</p><button>Continue to secure payment</button></section></form>'
}
function viewOrder(r,admin=false){
 const title=r.paid?'Payment received':admin?'Pending payment':'Review and pay';
 const notice=r.paid?'<p>Your first membership payment is confirmed. Sign in with your billing email to see payments, invoices and support.</p>'+link('/thumbprint/portal','Open member portal'):'';
 const proof=r.consent?'<section><h2>Payment authorization</h2><p>'+escape(r.consent.signer)+' · '+escape(r.consent.at)+'</p>'+escape(r.consent.statement)+'</section>':'';
 const requests=admin&&r.requests?.length?'<section><h2>Member requests</h2>'+r.requests.map(v=>'<p><b>'+escape(v.kind)+' · '+escape(v.status)+'</b> '+escape(new Date(v.at).toISOString().slice(0,10))+'</p><p>'+escape(v.message)+'</p>').join('')+'</section>':'';
 return page(title,notice+requests+'<p>Order '+r.id.slice(0,8)+'</p>'+detail(r.q,!!r.paid)+r.termsText+((admin||r.paid)?proof:confirmForm(r.q,'',r.id))+'<a href="/thumbprint">Back to services</a>')
}
const path='neil-private/tpr-orders-v1.json';
async function orderStore(){
 const {get,head,put}=require('@vercel/blob');
 const read=()=>get(path,{access:'private',useCache:false});
 let file=await read();
 if(!file){
  try{await put(path,'[]',{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'})}catch{}
  file=await read()
 }
 check(file?.statusCode===200&&file.blob.etag,'Service requests are temporarily unavailable.',503);
 const rows=await new Response(file.stream).json();
 let etag=file.blob.etag;
 const normalize=x=>String(x).replace(/^W\//,'').replaceAll('"','');
 return {rows,async save(){
  const info=await head(path);
  check(info.etag&&normalize(info.etag)===normalize(etag),'Another update was saved. Please refresh.',409);
  const saved=await put(path,JSON.stringify(rows),{access:'private',contentType:'application/json',ifMatch:info.etag,allowOverwrite:true,addRandomSuffix:false});
  etag=saved.etag
 }}
}

function client(){
 const key=process.env.BFD_STRIPE_SECRET_KEY;
 check(process.env.VERCEL_ENV==='production'&&/^rk_live_/.test(key||''),'Live checkout is not configured. Please contact Neil Creative.',503);
 return new (require('stripe'))(key,{maxNetworkRetries:2,timeout:12000})
}
function eastern(now) {
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',hourCycle:'h23',minute:'numeric',second:'numeric'}).formatToParts(now);
 return Object.fromEntries(parts.filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]))
}
function cycle(now=Date.now()){
 const d=eastern(now),m=d.month-1+(d.day>=21?1:0);
 const date=(offset,day=1)=>new Date(Date.UTC(d.year,m+offset,day,14));
 const fmt=(dt,day)=>dt.toLocaleDateString('en-US',{timeZone:'UTC',month:'long',year:'numeric',...(day?{day:'numeric'}:{})});
 return {first:fmt(date(0)),renew:fmt(date(0,21),true),next:fmt(date(1)),standardDate:fmt(date(settings.months-1,21),true),standardMonth:fmt(date(settings.months)),anchor:date(0,21).getTime()/1000}
}
function clock(q,now=Date.now()){
 const d=eastern(now),stamp=Math.floor(now/1000);
 check(q.cycle?.anchor===cycle(now).anchor,'The billing period has changed. Return to services to review your new dates.',409);
 // Keep a short session and prevent crossing the billing cutoff.
 let seconds=2100;
 if(d.day>=19&&d.day<=21)seconds=Math.min(seconds,86400-d.hour*3600-d.minute*60-d.second-65);
 check(seconds>=1860,'The billing date is changing. Please review your dates again after midnight Eastern time.',409);
 const wait=q.cycle.anchor-stamp;
 const delay=d.day===21?{}:wait>=48*3600+seconds+60?{trial_end:q.cycle.anchor}:{trial_period_days:21-d.day};
 return {delay,expires_at:stamp+seconds,prepaid:d.day!==21}
}
function billingText(q){
 const t=q.cycle;
 return 'Automatic payments on the 21st cover the following month. Your next payment covers '+t.next+'.'+(q.discount?' Standard pricing resumes '+t.standardDate+' for '+t.standardMonth+'.':'')
}
function checkoutData(r,origin=base){
 const {product,coupon}=settings;
 const q=r.q, schedule=clock(q,Date.parse(r.consent.at)), t=q.cycle;
 const metadata={nc_scope:r.id,nc_revision:r.terms,consent:r.consent.at,scope_hash:r.hash,automatic_payments:'yes',minimum_months:String(settings.months),first_month:t.first,next_payment:t.renew,cycle:'21st in advance'};
 const lines=[{price_data:{product,currency:'usd',unit_amount:q.standard,recurring:{interval:'month'}},quantity:1}];
 const once=(name,unit_amount)=>lines.push({price_data:{currency:'usd',product_data:{name},unit_amount},quantity:1});
 if(q.setup)once('One-time landing page builds',q.setup);
 // Between billing dates, invoice the entire first service month now.
 // Delay only the recurring line. The product-limited coupon then covers renewals 2–6.
 if(schedule.prepaid)once(t.first+' membership'+(q.discount?' · '+q.percent+'% off':''),q.monthly);
 return {mode:'subscription',customer_email:r.consent.billing,automatic_tax:{enabled:false},payment_method_types:['card'],expires_at:schedule.expires_at,line_items:lines,client_reference_id:r.id,metadata,subscription_data:{metadata,...schedule.delay},
  ...(q.discount?{discounts:[{coupon:schedule.prepaid?coupon+'_renewals':coupon}]}:{}),
  custom_text:{submit:{message:'Your membership starts with a payment of '+money(q.monthly+q.setup)+' today for '+t.first+(q.setup?' including setup':'')+'. '+money(q.monthly)+' on '+t.renew+' for '+t.next+'. You authorize automatic monthly payments on the 21st in advance for six months, then month-to-month until canceled. '+(q.discount?money(q.standard)+'/month beginning '+t.standardDate+'. ':'')+'[Terms]('+home+'/terms)'}},
  success_url:origin+'/thumbprint?order='+r.id+'&return=success',cancel_url:origin+'/thumbprint?order='+r.id}
}
function verifySession(s,r){
 const prepaid=r.q.cycle&&eastern(Date.parse(r.consent.at)).day!==21;
 check(s.livemode&&s.mode==='subscription'&&s.currency==='usd'&&s.client_reference_id===r.id&&s.metadata?.scope_hash===r.hash&&s.metadata?.nc_revision===r.terms&&s.amount_total===r.q.monthly+r.q.setup&&s.amount_subtotal===(prepaid?r.q.monthly:r.q.standard)+r.q.setup&&s.total_details?.amount_discount===(prepaid?0:r.q.discount),'Checkout totals could not be verified. Please contact Neil Creative.',503)
}
async function refresh(r,store,stripe){
 if(!r.session||r.paid)return null;
 const s=await stripe.checkout.sessions.retrieve(r.session);
 verifySession(s,r);
 if(s.status==='complete'&&s.payment_status==='paid'){
  r.paid={session:s.id,subscription:s.subscription,amount:s.amount_total,at:Date.now()};await store.save()
 }
 return s
}
async function pay(r,store,stripe,body,origin=base){
 check(!r.paid&&body.version===termsId&&r.terms===termsId&&r.hash===hash(JSON.stringify(r.q)), 'Open the current scope before checking out.',409);
 check(Number(body.cycle)===r.q.cycle?.anchor,'Review the new payment dates before continuing.',409);
 clock(r.q);
 const signer=text(body.signer,100),billing=text(body.billing,254).toLowerCase();
 check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billing),'Enter a valid billing email.');
 check(signer&&body.accept==='yes'&&body.renew==='yes','Enter your name, accept the terms and authorize automatic payments.');
 let session=await refresh(r,store,stripe);
 if(session?.status==='complete')return '/thumbprint?order='+r.id;
 if(r.consent&&session?.status!=='expired')check(r.consent.signer===signer&&(!r.consent.billing||r.consent.billing===billing),'Another representative has already started this checkout. Contact Neil Creative before starting a new one.',409);
 if(!session||session.status==='expired'){
  const stale=r.consent&&Date.now()-Date.parse(r.consent.at)>45000;
  if(stale&&!session)check(false,'An earlier payment attempt needs review. Contact Neil Creative to avoid a duplicate charge.',409);
  const attempt=(r.attempt||0)+(session?1:0);
  if(!r.consent||session){
   r.attempt=attempt;r.session=null;r.consent={at:new Date().toISOString(),signer,billing,termsId,hash:r.hash,automatic:true,accepted:true,minMonths:settings.months,statement:authorization(r.q)};
   await store.save()
  }
  session=await stripe.checkout.sessions.create(checkoutData(r,origin),{idempotencyKey:'tpr-'+r.id+'-'+attempt});
  verifySession(session,r);
  r.session=session.id;await store.save()
 }
 check(session.status==='open'&&new URL(session.url).origin==='https://checkout.stripe.com','Payment unavailable. Refresh the request before trying again.',503);
 return session.url
}
async function guideViewer(req){
 if(process.env.VERCEL_ENV!=='production'||!/(?:^|; *)__Host-(?:bfd|ncmid|ncmguide)=/.test(req.headers.cookie||''))return null
 await initSession()
 return require('./viewer.cjs').viewer(req,sessionKey(),unlock,true)
}
async function handler(req,res,guide=false){
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 res.setHeader('Referrer-Policy','same-origin');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"default-src 'none'; "+(guide===true?"font-src 'self'; ":"")+"img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'unsafe-inline' https://neilcreative.com/office/theme.js https://app.neilcreative.com/office/theme.js; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com");
 function send(html,code=200){res.statusCode=code;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.method==='HEAD'?'':html)}
 function go(url){res.writeHead(303,{Location:url});res.end()}
 try{
  const origin=portal.origin(req);
  const q={...Object.fromEntries(new URL(req.url||'/',base).searchParams),...req.query},isPost=req.method==='POST';
  check(isPost||['GET','HEAD'].includes(req.method),'Unsupported method.',405);
  if(isPost)check(req.headers.origin===origin,'Please reopen the form on Neil Creative.',403);
  const body=isPost?(typeof req.body==='string'||Buffer.isBuffer(req.body)?Object.fromEntries(new URLSearchParams(String(req.body))):req.body||{}):{};
  const action=body.action||'',ref=isPost?body.order:q.order;
  const destination=guide===true?'allison':q.view==='login'?'hub':q.signin==='owner'?'thumbprint':''
  // Public entry always shows the same form, independent of sessions and client data.
  if(destination==='hub'){
   res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self' 'unsafe-inline'; script-src https://neilcreative.com/office/theme.js https://app.neilcreative.com/office/theme.js; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://neilcreative.com/admin")
   if(!isPost)return send(portal.screen('email'))
  }
  if(q.view==='workspace'&&guide!==true){
   check(process.env.VERCEL_ENV==='production','Please use the live portal.',403)
   await initSession()
   return await require('./workspace.cjs').open(req,res,{send,go,q,body,client,secret:sessionKey(),unlock,lock,orderStore})
  }
  if(guide!==true&&destination!=='hub')await loadSettings();
  if(q.view==='portal'||destination){
   await initSession();
   return await require('./members.cjs').member(req,res,{q,body,go,send,orderStore,refresh,client,lock,unlock,secret:sessionKey(),money,settings,destination})
  }
  if(!isPost&&q.view==='terms')return send(page('Service terms',terms()));
  if(q.view==='manage'&&!isPost){
   const core=require('./core.cjs');
   const auth=core.cookie(req,'bfd')&&core.authenticated(req,(await core.storage()).db);
   if(!auth)return send(page('Account sign-in','<p>Sign in with your Neil Creative owner account, then return to this page and refresh.</p><a class="button" href="/api/bfd?login=owner" target="_blank" rel="noopener">Sign in</a>'),401);
   const store=await orderStore();
   if(!ref&&!isPost)return send(page('Service requests',store.rows.length?store.rows.map(r=>'<section><b>'+escape(r.q.person||r.consent?.signer||settings.client)+'</b><p>'+new Date(r.created).toISOString().slice(0,10)+' · '+money(r.q.monthly)+'/mo · '+(r.paid?'Paid':'Check payment status')+'</p>'+link(reviewLink(r.id),'View request')+'</section>').join(''):'<p>No requests yet.</p>'));
   const r=store.rows.find(v=>v.id===ref);check(r,'Request not found.',404);
   if(r.session&&!r.paid)await refresh(r,store,client());
   return send(viewOrder(r,true))
  }
  await Promise.all([loadPage(),initSession()]);
  if(q.preview==='1'){
   const {viewer,strip,directory}=require('./viewer.cjs')
   const role=await viewer(req,sessionKey(),unlock)
   if(!role)return go('/thumbprint?signin=owner')
   const key=Buffer.from(process.env.NC_THUMBPRINT_PREVIEW_KEY||'','base64url')
   check(key.length===32,'The preview is unavailable. Check the production preview key.',503)
   const html=openPage(key)
   const ribbon=strip(role,directory,'Membership')
   if(!isPost)return send(present(html).replace('<!--TOOLS-->',ribbon).replace("'Review & pay'","'Review terms'").replace("form.action='/thumbprint'","form.action='/thumbprint?preview=1'"))
   check(action==='review','Checkout is disabled in client preview.',403)
   const quote=price(JSON.parse(text(body.selection,30000)),config(html))
   return send(page('Membership preview',ribbon+detail(quote)+terms()+'<p>Payments are disabled in client preview.</p>'+link('/thumbprint?preview=1','Return to services')))
  }
  if(action==='unlock'){
   const key=await access(body.code);
   if(!key)return send(gate(true,validId(ref)?ref:''),401);
   setSession(res,key);return go(validId(ref)?'/thumbprint?order='+ref:'/thumbprint')
  }
  let key=session(req);
  if(!key&&require('./viewer.cjs').thumbprintMember(req,sessionKey(),unlock)){
   const serviceKey=Buffer.from(process.env.NC_THUMBPRINT_PREVIEW_KEY||'','base64url')
   if(serviceKey.length===32)key=serviceKey
  }
  if(!key)return send(gate(false,validId(ref)?ref:''));
  if(!isPost&&!ref)return send(present(openPage(key)));
  if(action==='review'||action==='start'){
   const quote=price(JSON.parse(text(body.selection,30000)),config(openPage(key)));
   if(action==='review')return send(page('Review your membership',detail(quote)+terms()+confirmForm(quote,body.selection)+'<p><a href="/thumbprint" onclick="history.back();return false">Edit selections</a></p>'));
   check(body.version===termsId,'Please review the updated terms.',409);
   check(text(body.signer,100)&&body.accept==='yes'&&body.renew==='yes','Enter your name, accept the terms and authorize automatic payments.');
   check(Number(body.cycle)===quote.cycle.anchor,'Review your payment dates again.',409);
   const store=await orderStore(),fingerprint=hash(JSON.stringify(quote));
   let r=store.rows.find(v=>v.hash===fingerprint&&v.terms===termsId);
   if(r?.paid)return go('/thumbprint/portal');
   if(!r){
    r={id:id(),created:Date.now(),hash:fingerprint,q:quote,terms:termsId,termsText:terms()};
    store.rows.unshift(r)
   }
   return go(await pay(r,store,client(),body,origin))
  }
  check(validId(ref),'Request not found.',404);
  const store=await orderStore(),r=store.rows.find(v=>v.id===ref);check(r,'Request not found.',404);
  if(action==='pay')return go(await pay(r,store,client(),body,origin));
  check(!isPost,'Unsupported action.');
  if(r.session&&!r.paid){const latest=await refresh(r,store,client());if(latest?.status==='complete'&&!r.paid)return send(page('Payment processing','<p>Refresh this page for confirmation. Please do not submit another payment.</p>'))}
  return send(viewOrder(r))
 }catch(e){
  if(guide===true){
   const message=escape(e.public?e.message:'We couldn’t finish signing you in. Please try again.')
   return send(require('./guide-tabs.cjs').documentPage('Sign in','<p role="alert">'+message+'</p><a class="cta" href="/allison">Return to the guide</a>'),e.public?e.status:503)
  }
  if((req.query?.view||new URL(req.url,base).searchParams.get('view'))==='workspace'){
   console.warn('Client workspace',e.name,e.status||e.statusCode||'unavailable')
   return send(require('./workspace.cjs').failure(e.safe?e.message:'We could not confirm your latest details. Please refresh before continuing.'),e.safe?e.status:503)
  }
  if(!e.public)console.error('tpr',e.type||e.name,e.code||e.statusCode||'error');
  return send(page('Please review', '<p role="alert">'+escape(e.public?e.message:'We couldn’t finish this step. Please refresh or contact Neil Creative before trying again.')+'</p><a href="/thumbprint">Return to services</a>'),e.public?e.status:503)
 }
}
module.exports={guideViewer,present,handler,price,config,openPage,checkoutData,terms,verifySession,loadSettings,get termsId(){return termsId}}
