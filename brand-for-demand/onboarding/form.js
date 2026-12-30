(()=>{
 'use strict';
 const schema=window.BFDQuestions,$=s=>document.querySelector(s);
 const form=$('#business'),panel=$('#question'),back=$('#back'),next=$('#next'),error=$('#error');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const params=new URLSearchParams(location.search),preview=params.has('review');
 if(!preview&&location.hostname==='neilcreative.com'){
  location.replace('https://app.neilcreative.com/brand-for-demand/onboarding'+location.search);
  return;
 }
 const draft=preview?'':params.get('draft');
 const data={support:schema.choices[['audit','advisory','consultation'].indexOf(params.get('service'))]};
 const link=$('#accountLink'),saved=$('#saved');
 const upgradePreview=preview&&params.get('review')==='upgrade';
 const sampleDashboard='/workspace?review=application&stage=approved&step=completed';
 let upgrade=upgradePreview,followup=upgradePreview;
 let revision=0,signedIn=false,ready=false;
 async function request(action,step,answers=data,mode={}){
  const response=await fetch('/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,request:draft,revision,data:answers,step,...mode}),keepalive:action==='saveDraft',signal:AbortSignal.timeout(35000)});
  if(response.redirected||!response.headers.get('Content-Type')?.includes('application/json'))throw new Error('Please log in again to continue.');
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'Please try again.');
  return result;
 }
 // Serialize saves so an autosave can never overwrite a later Continue or Submit.
 let writing=null,timer,dirty=false,changes=0;
 function remember(answers,step){
  clearTimeout(timer);
  const version=++changes;
  const mode={editing,advisoryEdit};
  const write=async()=>{
   const result=await request('saveDraft',step,answers,mode);
   revision=result.revision;
   if(changes===version){
    dirty=false;saved.textContent='Draft saved';
   }
  };
  saved.textContent='Saving…';
  const task=writing?writing.then(write,write):write();
  writing=task;
  const clear=()=>{if(writing===task)writing=null};
  task.then(clear,clear);
  return task;
 }
 function partial(){
  const snapshot={...data};
  const fields=new FormData(form);
  for(const [k,v] of fields)snapshot[k]=v;
  if(current()?.type==='multi'){
   const selected=fields.getAll(key);
   if(selected.length||typeof data[key]!=='string')snapshot[key]=selected;
  }
  if(key==='zip'&&!fields.has('city')){delete snapshot.city;delete snapshot.state}
  return snapshot;
 }
 function saveError(err){
  saved.textContent='';
  error.textContent=err.name==='Error'?err.message:'Unable to save. Check your connection.';
 }
 function autosave(){
  if(!dirty||!ready||busy||done)return;
  dirty=false;
  const version=changes+1;
  remember(partial(),key).catch(err=>{
   if(changes===version){dirty=true;saveError(err)}
  });
 }
 async function exitDraft(e){
  e.preventDefault();
  if(!ready||busy||done)return;
  busy=next.disabled=back.disabled=true;
  try{
   await remember(partial(),key);
   location.assign('/workspace');
  }catch(err){
   saveError(err);
   busy=next.disabled=back.disabled=false;
  }
 }
 function register(){
  link.hidden=true;
  const login=document.createElement('form');
  login.method='post';login.action='/login';
  const fields={action:'send',registration:'bfd',firstName:data.firstName,lastName:data.lastName,mobile:data.mobile,email:data.email,support:data.support};
  for(const k of ['source','campaign','medium','content'])fields[k]=window.bfdSource?.[k]||'';
  for(const [name,value] of Object.entries(fields)){
   const el=document.createElement('input');el.type='hidden';el.name=name;el.value=value;login.append(el);
  }
  document.body.append(login);login.submit();
 }
 const recommendation='We recommend starting with the $500 Brand Audit.';
 const credit='After you pay for and complete a Brand Audit, get <b>$500 off your first month</b> of Executive Advisory. If approved, enroll with the same email to pay $2,000 the first month, then $2,500 a month.';
 function guidance(value){
  return (value===schema.choices[2]?'<strong>'+recommendation+'</strong> ':'')+credit;
 }
 let key='support',editing=false,advisoryEdit=false,busy=false,done=false,lookup;
 const questions=()=>schema.fields(data).filter(q=>!['name','email','mobile'].includes(q.key));
 const account=['name','mobile','email'];
 const currentQuestion=()=>schema.fields(data).find(q=>q.key===key);
 const registration=()=>!draft&&!editing&&['support','account'].includes(key);
 const accountFields=()=>account.map(k=>fields(schema.fields(data).find(q=>q.key===k))).join('');
 const accountNote=()=>preview?'Preview only. No account or email will be created.':'We’ll email you a code to verify your account. You can save your progress and return anytime.';
 const current=currentQuestion;
 const options=(values,selected)=>'<option value="">Select</option>'+values.map(v=>'<option '+(v===selected?'selected':'')+'>'+esc(v)+'</option>').join('');
 function postal(zip){
  if(!/^\d{5}$/.test(zip)||typeof US_ZIP!=='string')return;
  if(!lookup){
   lookup=new Map();
   for(const chunk of US_ZIP.split('|')){
    const [label,codes]=chunk.split(':');
    const place={city:label.slice(2),state:label.slice(0,2)};
    for(let i=0;i<codes.length;i+=5)lookup.set(codes.slice(i,i+5),place);
   }
  }
  return lookup.get(zip);
 }
 function place(d){
  if(!/^\d{5}$/.test(d.zip||''))return '';
  return '<small>'+(d.city?'Check the city and state below.':'Please enter the city and state.')+'</small><div class="place"><label>City<input name="city" maxlength="100" value="'+esc(d.city)+'" required autocomplete="address-level2"></label><label>State<select name="state" autocomplete="address-level1" required>'+options(schema.states,d.state)+'</select></label></div>';
 }
 const input=(name,max,attrs='')=>'<input name="'+name+'" maxlength="'+max+'" value="'+esc(data[name])+'" '+attrs+'>';
 function choiceLabel(key,value){
  if(key!=='support')return '<span>'+esc(value)+'</span>';
  const [service,price]=value.split(' · ');
  return '<span class="service">'+esc(service)+(price?' <small>'+esc(price)+'</small>':'')+'</span>';
 }
 function segments(name,legend,values){
  return '<fieldset class="segments"><legend>'+legend+'</legend><div>'+values.map(value=>
   '<label><input type="radio" name="'+name+'" value="'+esc(value)+'" required '+(data[name]===value?'checked':'')+'><span>'+esc(value)+'</span></label>'
  ).join('')+'</div></fieldset>';
 }
 function fields(q){
  const k=q.key,v=data[k],attrs='aria-labelledby="title" ';
  if(q.type==='choice'||q.type==='multi'||q.type==='choiceOther'){
   const multi=q.type==='multi';
   const previous=k==='offering'&&typeof v==='string'&&v.trim()?'<small>Your earlier answer was “'+esc(v)+'”. Choose the categories that fit.</small>':'';
   const detail=q.type==='choiceOther'?'<label id="otherAnswer" '+(v==='Other'?'':'hidden')+'>'+
    (k==='goal'?'Describe your goal':'Describe your obstacle')+input(k+'Other',500,v==='Other'?'required':'disabled')+'</label>':'';
   return previous+q.limit.map(x=>'<label class="choice"><input type="'+(multi?'checkbox':'radio')+'" name="'+k+'" value="'+esc(x)+'" '+((multi?Array.isArray(v)&&v.includes(x):v===x)?'checked':'')+'>'+choiceLabel(k,x)+'</label>').join('')+detail;
  }
  if(q.type==='volume')return segments('volumeMetric','What are you counting?',schema.volumeMetrics)+
   segments('volumePeriod','Time period',schema.volumePeriods)+
   '<label>Average count'+input(k,q.limit,'required inputmode="numeric" pattern="[0-9]+" placeholder="Enter a number"')+'<small>Enter 0 if you’re just starting out.</small></label>';
  if(q.type==='select')return '<select name="'+k+'" '+attrs+'required>'+options(q.limit,v)+'</select>';
  if(q.type==='links')return schema.links.map(([name,label,example])=>
   '<label>'+esc(label)+input(name,q.limit,'inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="'+esc(example)+'"')+'</label>'
  ).join('');
  if(q.type==='zip')return input(k,5,attrs+'required inputmode="numeric" pattern="[0-9]{5}" autocomplete="postal-code"')+'<div id="locationFields" aria-live="polite">'+place(data)+'</div>';
  if(q.type==='name')return '<label>First name'+input('firstName',100,'autocomplete="given-name" required')+'</label><label>Last name'+input('lastName',100,'autocomplete="family-name" required')+'</label>';
  const optional=q.type==='dollars';
  if(k==='mobile')return '<label>Mobile number'+input(k,24,'type="tel" autocomplete="tel" required')+'</label>';
  if(k==='email')return '<label>Email address'+input(k,254,'type="email" autocomplete="email" required')+'</label>';
  const extra=k==='company'?'autocomplete="organization"':'inputmode="numeric" pattern="[0-9]+"';
  return input(k,q.limit,attrs+(optional?'':'required ')+extra);
 }
 function reviewRow([label,v,k]){
  if(k==='email')return '<div class="row"><span><small>Verified email</small>'+esc(v)+'</span></div>';
  if(followup&&k==='support'||k==='requestNote')return '';
  return '<button type="button" class="row" data-edit="'+k+'"><span><small>'+esc(label)+'</small>'+esc(v)+'</span><b>Edit</b></button>';
 }
 function reviewUpgrade(){
  const rows=schema.rows(data).map(reviewRow).join('');
  panel.innerHTML='<small>'+(preview?'Preview · Nothing will be sent':'Upgrade request')+'</small><h1 id="title" tabindex="-1">Executive Advisory</h1>'+
   '<p>Send your existing application as is or edit your answers first. Your original stays on file.</p>'+
   '<p class="credit"><b>$2,000 for your first month</b> with your $500 audit credit, then $2,500 a month. Interview and approval required. There’s no charge to request an upgrade.</p>'+
   '<details class="existing"><summary><span>'+esc(data.company)+'</span>View and edit application</summary>'+rows+'</details>'+
   '<label class="note">Message (optional)<textarea name="requestNote" rows="3" maxlength="500" placeholder="Anything you’d like us to know?">'+esc(data.requestNote)+'</textarea></label>';
  back.hidden=true;
  next.textContent=preview?'Preview request':'Send upgrade request';
 }
 function render(){
  error.textContent='';
  const list=questions(),i=list.findIndex(q=>q.key===key),q=current();
  back.hidden=i===0&&!editing;
  back.textContent=editing?'Cancel':'Back';
  if(preview){
   link.hidden=false;link.textContent='Exit preview';link.href=upgradePreview?sampleDashboard:'/admin/pipeline';
  }else if(!draft)link.hidden=key==='account'||signedIn;
  if(preview&&key==='verify'){
   panel.innerHTML='<small>Application preview</small><h1 id="title" tabindex="-1">Verify your email</h1><p>Applicants must enter the six-digit code sent to their email. It expires in 10 minutes.</p><div class="fields"><label>Email code<input disabled placeholder="••••••" aria-label="Preview code"></label></div><p>Preview only. No code was sent.</p>';
   next.textContent='Preview application';
  }else if(key==='account'){
   panel.innerHTML='<small>'+esc(data.support)+'</small><h1 id="title" tabindex="-1">Create an account to apply</h1><p>'+accountNote()+'</p><div class="fields">'+accountFields()+'</div>'+(!preview&&!signedIn?'<p class="returning">Already started? <a href="/workspace">Resume application</a></p>':'');
   next.textContent=preview?'Preview verification':'Email me a code';
  }else if(q){
   panel.innerHTML=(registration()?'<small>'+(preview?'Application preview':'Application')+'</small>':editing?'<small>Edit answer</small>':'<div class="progress"><span>Application · '+i+' of '+(list.length-1)+'</span><progress aria-label="Progress" value="'+i+'" max="'+(list.length-1)+'"></progress></div>')+'<h1 id="title" tabindex="-1">'+esc(q.title)+'</h1>'+
    (q.hint?'<p>'+esc(q.hint)+'</p>':'')+(i===0?'<p>'+(preview?'Preview only. No application will be sent.':'Join the waitlist for free. Payment and scheduling open after approval.')+'</p>':'')+
    '<div class="fields">'+fields(q)+'</div>'+(q.key==='support'?'<p class="credit" id="credit" role="status">'+(data.support?guidance(data.support):'')+'</p>':'');
   next.textContent=editing?'Save answer':q.key==='source'?'Review answers':'Continue';
  }else if(upgrade){
   reviewUpgrade();
  }else{
   panel.innerHTML='<h1 id="title" tabindex="-1">Review your answers</h1><p>Tap Edit to change an answer. '+(preview?'Preview only. Nothing will be sent.':'Your application will be reviewed. No booking or payment will be made.')+'</p><p class="credit">'+guidance(data.support)+'</p><div class="fields">'+schema.rows(data).map(reviewRow).join('')+'</div>';
   next.textContent=preview?'Preview dashboard':'Submit application';
  }
  window.scrollTo(0,0);$('#title').focus({preventScroll:true});
 }
 panel.addEventListener('click',e=>{
  const edit=e.target.closest('[data-edit]');
  if(edit&&!busy){key=edit.dataset.edit;editing=true;render()}
 });
 form.addEventListener('input',e=>{
  const el=e.target;error.textContent='';
  if(upgrade&&el.name==='requestNote')data.requestNote=el.value;
  if(draft&&ready&&!busy){
   dirty=true;changes++;saved.textContent='Editing…';
   clearTimeout(timer);timer=setTimeout(autosave,1000);
  }
  if(el.name===key&&current()?.type==='choiceOther'){
   const show=el.value==='Other',field=form.elements.namedItem(key+'Other');
   $('#otherAnswer').hidden=field.disabled=!show;
   field.required=show;
   if(show)field.scrollIntoView({block:'center'});
  }
  if(el.name==='support')$('#credit').innerHTML=guidance(el.value);
  if(el.name==='zip'){
   const zip=el.value.replace(/\D/g,'').slice(0,5);el.value=zip;
   $('#locationFields').innerHTML=place({zip,...postal(zip)});
  }
  if(el.name==='funding'&&el.checked){
   const exclusive=v=>['None','Prefer not to say'].includes(v);
   for(const other of form.querySelectorAll('[name="funding"]'))if(other!==el&&(exclusive(el.value)||exclusive(other.value)))other.checked=false;
  }
 });
 back.onclick=()=>{
  if(busy)return;
  const list=questions(),i=list.findIndex(q=>q.key===key);
  if(key==='account'){key='support';render();return}
  if(preview&&key==='verify'){key='account';render();return}
  if(!editing&&key==='company'&&!draft){key='verify';render();return}
  if(draft){
   clearTimeout(timer);
   if(!editing)Object.assign(data,partial());
   dirty=false;changes++;saved.textContent='';
  }
  if(advisoryEdit&&key==='commitment'){key='support';advisoryEdit=false;editing=true;render();return}
  key=editing?'review':list[i===-1?list.length-1:Math.max(0,i-1)].key;
  editing=false;render();
  if(draft)remember({...data},key).catch(saveError);
 };
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||done)return;
  const q=current();
  if(preview&&key==='verify'){key='company';render();return}
  if(key==='account'){
   const info=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
   if(!info.firstName||!info.lastName||!info.email)return error.textContent='Enter your name and email.';
   if(!schema.validMobile(info.mobile))return error.textContent='Enter a valid mobile number.';
   Object.assign(data,info);
   if(preview){key='verify';render();return}
   busy=true;next.disabled=back.disabled=true;next.textContent='Sending…';panel.innerHTML='<h1>Check your email</h1><p>Sending your verification code…</p>';register();return;
  }
  if(q){
   const values=new FormData(form);
   const patch=Object.fromEntries([...values].map(([k,v])=>[k,v.trim()]));
   if(q.type==='multi')patch[q.key]=values.getAll(q.key);
   if(q.type==='volume'){
    if(!schema.volumeMetrics.includes(patch.volumeMetric)||!schema.volumePeriods.includes(patch.volumePeriod))return error.textContent='Choose customers or sales and a time period.';
    if(!/^[0-9]{1,12}$/.test(patch.volume))return error.textContent='Enter a whole number, including 0.';
    patch.volume=String(Number(patch.volume));
   }
   if(q.type==='choiceOther'){
    const detail=q.key+'Other';
    if(patch[q.key]==='Other'&&!patch[detail])return error.textContent='Please describe your answer.';
    if(patch[q.key]!=='Other')delete data[detail];
   }
   if(q.type==='links'){
    try{Object.assign(patch,schema.normalizeLinks(patch))}
    catch(err){form.elements.namedItem(err.field)?.focus();error.textContent=err.message;return}
   }
   if(q.key==='zip'&&!patch.city)return error.textContent='Please check your ZIP code, city and state.';
   if(q.key==='name'&&(!patch.firstName||!patch.lastName))return error.textContent='Enter your first and last name.';
   if(q.type!=='name'&&q.type!=='dollars'&&q.type!=='links'&&!patch[q.key]?.length)return error.textContent='Please enter or choose an answer.';
   if((q.type==='dollars'||q.key==='team')&&patch[q.key]&&Number(patch[q.key])===0)return error.textContent='Enter a number greater than zero.';
   if(q.key==='mobile'&&!schema.validMobile(patch.mobile))return error.textContent='Enter a valid mobile number.';
   const prior={key,editing,advisoryEdit};
   Object.assign(data,patch);
   const list=questions();
   if(key==='support'&&data.support!==schema.choices[1]){
    for(const k of ['commitment','authority','budget'])delete data[k];
   }
   if(key==='funding'){
    for(const k of ['investments','loans','grants'])if(!list.some(x=>x.key===k))delete data[k];
   }
   if(registration()){key='account';render();return}
   const following=list[list.findIndex(x=>x.key===key)+1];
   if(editing&&key==='support'&&data.support===schema.choices[1]&&!data.commitment){key='commitment';editing=false;advisoryEdit=true}
   else if(advisoryEdit&&key==='budget'){key='review';advisoryEdit=false}
   else if(editing&&key==='funding'&&following?.type==='dollars')key=following.key;
   else if(editing&&q.type==='dollars'&&following?.type==='dollars')key=following.key;
   else{key=editing?'review':following?.key||'review';editing=false}
   if(draft){
    busy=true;next.disabled=back.disabled=true;next.textContent='Saving…';
    try{await remember({...data},key)}
    catch(err){
     key=prior.key;editing=prior.editing;advisoryEdit=prior.advisoryEdit;
     dirty=true;saveError(err);
     next.textContent='Try again';return;
    }finally{busy=false;next.disabled=back.disabled=false}
   }
   render();return;
  }
  try{schema.validate(data,{upgrade})}catch(err){
   key=({city:'zip',state:'zip',firstName:'name',lastName:'name'})[err.key]||err.key;
   editing=true;render();error.textContent=err.field?err.message:'Please check this answer.';return;
  }
  if(upgradePreview){
   done=true;
   form.innerHTML='<h1>Upgrade request preview</h1><p>Nothing was sent. In the client portal, this request would now be under review.</p><a class="finish" href="'+sampleDashboard+'">Back to dashboard</a>';
   window.scrollTo(0,0);return;
  }
  if(preview){
   const service=['audit','advisory','unsure'][schema.choices.indexOf(data.support)];
   location.assign('/workspace?review=application&service='+service);return;
  }
  busy=true;back.disabled=next.disabled=true;next.textContent='Saving…';error.textContent='';
  try{
   clearTimeout(timer);
   if(writing)await writing;
   await request('apply');
   done=true;link.hidden=true;
   form.innerHTML=upgrade?'<h1 id="title" tabindex="-1">Upgrade request sent.</h1><p>We’ll email you after review. Your plan and billing haven’t changed.</p><a class="finish" href="/workspace">View request status</a>':'<h1 id="title" tabindex="-1">Application received.</h1><p>We’ll email you when there’s an update. You can also check your status in the portal.</p><a class="finish" href="/workspace">Track application status</a>';
   $('#title').focus();window.scrollTo(0,0);
  }catch(err){
   error.textContent='We couldn’t confirm your application. '+(err.name==='Error'?err.message:'Check your connection and try again.');
   next.textContent='Try again';back.disabled=next.disabled=false;
  }finally{busy=false}
 };
 if(upgradePreview){
  Object.assign(data,{firstName:'Jordan',lastName:'Lee',email:'jordan@example.com',mobile:'(617) 555-0142',
   support:schema.choices[1],company:'Studio North',industry:'Architecture & design',offering:['Service'],
   years:'3–5 years',team:'4',city:'Boston',state:'MA',zip:'02110',site:'https://example.com/',linkedin:'',social:'',
   revenue:'$100,000–$249,999',funding:['None'],volumeMetric:'Customers',volumePeriod:'Monthly',volume:'12',
   acquisition:'Referrals',goal:'Attract more customers',obstacle:'We don’t get enough leads',
   priority:'Brand and messaging',role:'Founder or owner',source:'Referral'});
  key='review';render();
 }else if(draft){
  window.addEventListener('pagehide',autosave);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)autosave()});
  next.disabled=back.disabled=busy=true;
  request('readDraft').then(r=>{
   upgrade=!!r.upgrade;followup=!!r.followup;
   Object.assign(data,r.data);revision=r.revision;key=r.step||'company';
   // Older counts referred to customers, without a reporting period.
   if(key==='customers')key='volume';
   if(data.customers!=null&&data.volume==null){
    data.volume=data.customers;data.volumeMetric='Customers';delete data.customers;
   }
   // Preserve free-text answers from drafts started before choices were added.
   for(const q of questions()){
    if(q.type==='choiceOther'&&data[q.key]&&!q.limit.includes(data[q.key])){
     data[q.key+'Other']=data[q.key];data[q.key]='Other';
    }
   }
   editing=!!r.editing;advisoryEdit=!!r.advisoryEdit;
   saved.textContent=revision?'Draft saved':'Saves automatically';
   ready=true;link.hidden=false;link.href='/workspace';link.textContent='Save & exit';
   link.addEventListener('click',exitDraft);
   busy=next.disabled=back.disabled=false;render();
  }).catch(()=>{form.innerHTML='<h1>Open your application</h1><p>Log in to resume your draft or check its status.</p><a class="finish" href="/workspace">Go to my portal</a>'});
 }else{
  render();
  if(!preview){
   fetch('/workspace?application=check',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(session=>{
    if(busy)return;
    signedIn=!!session?.signedIn;
    if(session?.enrolled){location.replace('/workspace');return}
    link.hidden=signedIn||key==='account';
    if(signedIn)panel.querySelector('.returning')?.remove();
   }).catch(()=>{if(!busy&&key==='support')link.hidden=false});
  }
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
