// Shared form rules for the questionnaire and the submission endpoint.
(function(root,create){
 if(typeof module==='object'&&module.exports)module.exports=create();
 else root.BFDQuestions=create();
})(globalThis,()=>{
 'use strict';
 const states='AA AE AK AL AP AR AS AZ CA CO CT DC DE FL FM GA GU HI IA ID IL IN KS KY LA MA MD ME MH MI MN MO MP MS MT NC ND NE NH NJ NM NV NY OH OK OR PA PR PW RI SC SD TN TX UT VA VI VT WA WI WV WY'.split(' ');
 const fundingTypes={investments:'Investments',loans:'Loans',grants:'Grants'};
 const channels=['Referrals','Social media','Search engines','Events','Email','Advertising','Direct outreach','Walk-ins','Other'];
 const sources=['Referral','Social media','Search','Event','Email','Campaign','Other'];
 const goals=['Increase revenue','Attract more customers','Clarify our brand','Launch a product or service','Expand into a new market','Improve how we operate','Raise funding','Other'];
 const obstacles=['Our message is unclear','Too few people know about us','We don’t get enough leads','Leads rarely turn into sales','We lack time or staff','Our processes slow us down','We need funding','Other'];
 const problems=['Business direction','Brand and messaging','Products and pricing','Finding customers','Marketing','Sales','Team and operations','Growth','Fundraising','Other'];
 const choices=['Brand Audit · $500 once','Executive Advisory · $2,500/month','I’m not sure yet'];
 const advisory=[
  {key:'commitment',label:'Commitment',title:'Can you make time for two sessions a month?',type:'choice',limit:['Yes','Not right now','I’m not sure']},
  {key:'authority',label:'Decision maker',title:'Who decides whether to move forward?',type:'choice',limit:['I do','I decide with someone else','Someone else']},
  {key:'budget',label:'Monthly budget',title:'Are you ready to invest $2,500 a month?',type:'choice',limit:['Yes','I need approval','Not right now'],hint:'Applying is free. You decide whether to enroll after approval.'}
 ];
 const links=[
  ['site','Website URL','example.com'],
  ['linkedin','LinkedIn URL','linkedin.com/company/example'],
  ['social','Social media URL','instagram.com/example']
 ];
 function normalizeLinks(input){
  const result={};
  for(const [key,label,example] of links){
   const raw=input[key]??'';
   function invalid(message){
    throw Object.assign(new Error(message||'Enter a valid '+label+' like '+example+'.'),{key:'site',field:key});
   }
   if(typeof raw!=='string')invalid();
   const value=raw.trim();
   if(!value){result[key]='';continue}
   if(/[\s\\\x00-\x1f\x7f]/.test(value)||!/^(?:https?:\/\/)?[^:/?#@]+(?:[/?#]|$)/i.test(value))invalid();
   let url;
   try{url=new URL(/^https?:\/\//i.test(value)?value:'https://'+value)}catch{invalid()}
   if(!/^https?:$/.test(url.protocol)||url.username||url.password||url.href.length>250||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(url.hostname))invalid();
   const linkedin=/(^|\.)linkedin\.com$/.test(url.hostname);
   if(key==='linkedin'&&(!linkedin||!url.pathname.replaceAll('/','')))invalid('Enter a LinkedIn profile or company page URL.');
   if(key!=='linkedin'&&linkedin)invalid('Use the LinkedIn URL field for this link.');
   if(key==='site'&&/(^|\.)(instagram|facebook|threads|x|twitter|tiktok|youtube|pinterest)\.com$/.test(url.hostname))invalid('Use the Social media URL field for this link.');
   result[key]=url.href;
  }
  return result;
 }
 const volumeMetrics=['Customers','Sales'];
 const volumePeriods=['Daily','Weekly','Monthly'];
 function volumeLabel(d){
  if(d.volume==null&&d.customers!=null)return 'Current customers';
  if(!volumeMetrics.includes(d.volumeMetric)||!volumePeriods.includes(d.volumePeriod))return 'Customers or sales';
  return d.volumePeriod+' '+d.volumeMetric.toLowerCase();
 }
 const form=[
  ['support','Service preference','What support are you looking for?','choice',choices],
  ['company','Business name','What’s the name of your business?','text',120],
  ['industry','Industry','What industry are you in?','select',[
  'Accounting & tax','Agriculture','Architecture & design','Arts & entertainment','Automotive',
  'Beauty & personal care','Business consulting','Coaching & training','Construction & trades',
  'E-commerce','Education','Energy & utilities','Events','Fashion & apparel','Finance & banking',
  'Fitness & wellness','Food & beverage','Government','Healthcare','Home services',
  'Hospitality & travel','Insurance','Legal services','Manufacturing','Marketing & advertising',
  'Media & publishing','Nonprofit','Photography & video','Professional services','Real estate',
  'Retail','Sports & recreation','Staffing & recruiting','Technology & software',
  'Transportation & logistics','Wholesale & distribution','Other'
]],
  ['offering','What you sell','What do you sell?','multi',['Product','Service','Education'],'Select all that apply.'],
  ['years','Time in business','How long have you been in business?','choice',['Not open yet','Less than 1 year','1–2 years','3–5 years','6–10 years','11–20 years','21+ years']],
  ['team','Team size','How many people are on your team?','count',9,'Include yourself.'],
  ['zip','Business location','What’s your business ZIP code?','zip',5,'We’ll fill in the city and state. You can correct either one.'],
  ['site','Website URL','Where can we find your business online?','links',250,'Add the links you have. Leave the rest blank.'],
  ['revenue','Revenue · last 12 months','How much revenue did your business earn in the last 12 months?','choice',['No revenue yet','Under $50,000','$50,000–$99,999','$100,000–$249,999','$250,000–$499,999','$500,000–$999,999','$1M to under $5M','$5M to under $10M','$10M or more','Prefer not to say']],
  ['funding','Outside funding','What outside funding have you received?','multi',[...Object.values(fundingTypes),'None','Prefer not to say'],'Select all that apply. Only count funds you’ve received.'],
  ['volume','Customers or sales','How many customers or sales do you average?','volume',12,'Count customers served or sales made. An estimate is fine.'],
  ['acquisition','How customers find you','How do most customers find you?','choice',[...channels,'No customers yet']],
  ['goal','12-month goal','What’s your main goal for the next 12 months?','choiceOther',goals],
  ['obstacle','Biggest challenge','What’s your biggest obstacle?','choiceOther',obstacles],
  ['priority','Priority','What do you need the most clarity on right now?','choice',problems],
  ['role','Your role','What’s your role in the business?','choice',['Founder or owner','Executive','Manager','Team member','Other']],
  ['source','How you found us','How did you hear about us?','choice',sources],
  ['name','Your name','What’s your name?','name',100],
  ['mobile','Mobile number','What’s your mobile number?','tel',24],
  ['email','Email','What’s your email address?','email',254]
 ].map(([key,label,title,type,limit,hint])=>({key,label,title,type,limit,hint}));
 function fields(data){
  return form.flatMap(q=>{
   if(q.key==='role'&&data.support===choices[1])return [q,...advisory];
   if(q.key!=='funding')return [q];
   const selected=Array.isArray(data.funding)?data.funding:[];
   return [q,...Object.entries(fundingTypes).filter(([,v])=>selected.includes(v)).map(([key,label])=>({
    key,label:label+' received',title:'How much have you received in '+label.toLowerCase()+'?',type:'dollars',limit:13,hint:'Use whole US dollars. An estimate is fine, or you can skip this.'
   }))];
  });
 }
 const validMobile=v=>typeof v==='string'&&/^\+?[\d ().-]{7,24}$/.test(v)&&/^\d{7,15}$/.test(v.replace(/\D/g,''));
 function rows(d){
  const result=fields(d).filter(q=>!['support','mobile','commitment','authority','budget'].includes(q.key)||d[q.key]).flatMap(q=>{
   if(q.type==='volume')return [[volumeLabel(d),d.volume??d.customers??'Skipped',q.key]];
   if(q.type==='links'){
    if(!('linkedin' in d||'social' in d))return [['Website or social profile',d.site||'Skipped','site']];
    return links.map(([key,label])=>[label,d[key]||'Skipped','site']);
   }
   let v=d[q.key];
   if(q.type==='choiceOther'&&v==='Other'&&d[q.key+'Other'])v=d[q.key+'Other'];
   if(q.type==='zip')v=d.city+', '+d.state+' '+d.zip;
   if(q.type==='name')v=d.firstName+' '+d.lastName;
   if(q.type==='multi'&&Array.isArray(v))v=v.join(', ');
   if(q.type==='dollars'&&v)v='$'+Number(v).toLocaleString('en-US');
   return [[q.label,v||'Skipped',q.key]];
  });
  if(d.requestNote)result.push(['Message',d.requestNote,'requestNote']);
  return result;
 }
 function validate(input,{upgrade=false}={}){
  const d={};
  function check(ok,key){if(!ok)throw Object.assign(new Error('Please check your answer.'),{key})}
  function read(key,n,optional=false,errorKey=key){
   const value=input[key]??'';
   check(typeof value==='string'&&value.length<=n&&!/[\x00-\x09\x0b\x0c\x0e-\x1f\x7f]/.test(value)&&(optional||value.trim()),errorKey);
   return value.trim();
  }
  for(const q of fields(input)){
   const k=q.key;
   if(upgrade&&advisory.includes(q)&&!input[k])continue;
   if(q.type==='name'){d.firstName=read('firstName',100);d.lastName=read('lastName',100);continue}
   if(q.type==='multi'){
    const f=input[k];
    check(Array.isArray(f)&&f.length>0&&f.length<=3&&new Set(f).size===f.length&&f.every(x=>q.limit.includes(x)),k);
    if(k==='funding'&&f.length>1)check(f.every(x=>Object.values(fundingTypes).includes(x)),k);
    d[k]=f;continue
   }
   if(q.type==='choiceOther'){
    const choice=input[k],detail=k+'Other';
    check(q.limit.includes(choice),k);
    d[k+'Choice']=choice;
    d[k]=choice==='Other'?read(detail,500,false,k):choice;
    continue;
   }
   if(Array.isArray(q.limit)){check(q.limit.includes(input[k]),k);d[k]=input[k];continue}
   if(q.type==='links'){Object.assign(d,normalizeLinks(input));continue}
   if(q.type==='volume'){
    check(volumeMetrics.includes(input.volumeMetric)&&volumePeriods.includes(input.volumePeriod),k);
    const count=read(k,q.limit);
    check(/^\d+$/.test(count),k);
    d.volumeMetric=input.volumeMetric;d.volumePeriod=input.volumePeriod;d.volume=String(Number(count));continue;
   }
   const v=read(k,q.limit,q.type==='dollars');
   if(q.type==='count'||q.type==='dollars')check((!v&&q.type==='dollars')||(/^\d+$/.test(v)&&Number(v)>0),k);
   if(k==='zip'){
    check(/^\d{5}$/.test(v),k);d.city=read('city',100);d.state=read('state',2);check(states.includes(d.state),'state');
   }
   if(k==='mobile')check(validMobile(v),k);
   if(k==='email')check(/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v),k);
   d[k]=v;
  }
  if(upgrade&&input.requestNote?.trim())d.requestNote=read('requestNote',500);
  return d;
 }
 return {volumeMetrics,volumePeriods,volumeLabel,links,normalizeLinks,validMobile,fields,states,rows,validate,choices};
});
