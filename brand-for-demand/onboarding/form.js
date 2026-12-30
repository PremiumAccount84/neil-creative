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
 let revision=0;
 async function request(action,step){
  const response=await fetch('/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,request:draft,revision,data,step}),signal:AbortSignal.timeout(35000)});
  if(response.redirected||!response.headers.get('Content-Type')?.includes('application/json'))throw new Error('Please log in again to continue.');
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'Please try again.');
  return result;
 }
 function register(){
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
 const credit='Pay for and complete your audit, then enroll in Executive Advisory with the same email to get $500 off your first month. That’s $2,000 for month one, then $2,500 a month. Separate approval is required.';
 function guidance(value){
  return (value===schema.choices[2]?'<strong>'+recommendation+'</strong> ':'')+credit;
 }
 let key='support',editing=false,advisoryEdit=false,busy=false,done=false,lookup;
 const questions=()=>schema.fields(data).filter(q=>!['name','email','mobile'].includes(q.key));
 const account=['name','mobile','email'];
 const currentQuestion=()=>schema.fields(data).find(q=>q.key===key);
 const registration=()=>!draft&&!editing&&['support','account'].includes(key);
 const accountFields=()=>account.map(k=>fields(schema.fields(data).find(q=>q.key===k))).join('');
 const accountNote=()=>preview?'Preview only. No account or email will be created.':'Join the waitlist for free. We’ll email a code so you can sign in, start your application and track its status.';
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
 function fields(q){
  const k=q.key,v=data[k],attrs='aria-labelledby="title" ';
  if(q.type==='choice'||q.type==='multi'){
   const multi=q.type==='multi';
   return q.limit.map(x=>'<label class="choice"><input type="'+(multi?'checkbox':'radio')+'" name="'+k+'" value="'+esc(x)+'" '+((multi?v?.includes(x):v===x)?'checked':'')+'><span>'+esc(x)+'</span></label>').join('');
  }
  if(q.type==='select')return '<select name="'+k+'" '+attrs+'required>'+options(q.limit,v)+'</select>';
  if(q.type==='long')return '<textarea name="'+k+'" '+attrs+'maxlength="'+q.limit+'" required>'+esc(v)+'</textarea>';
  if(q.type==='zip')return input(k,5,attrs+'required inputmode="numeric" pattern="[0-9]{5}" autocomplete="postal-code"')+'<div id="locationFields" aria-live="polite">'+place(data)+'</div>';
  if(q.type==='name')return '<label>First name'+input('firstName',100,'autocomplete="given-name" required')+'</label><label>Last name'+input('lastName',100,'autocomplete="family-name" required')+'</label>';
  const optional=q.type==='dollars'||k==='site';
  if(k==='mobile')return '<label>Mobile number'+input(k,24,'type="tel" autocomplete="tel" required')+'</label>';
  if(k==='email')return '<label>Email address'+input(k,254,'type="email" autocomplete="email" required')+'</label>';
  const extra=k==='company'?'autocomplete="organization"':k==='site'?'placeholder="Website or @handle" autocapitalize="none"':'inputmode="numeric" pattern="[0-9]+"';
  return input(k,q.limit,attrs+(optional?'':'required ')+extra);
 }
 function render(){
  error.textContent='';
  const list=questions(),i=list.findIndex(q=>q.key===key),q=current();
  back.hidden=i===0&&!editing;
  back.textContent=editing?'Cancel':'Back';
  if(key==='account'){
   panel.innerHTML='<small>'+esc(data.support)+'</small><h1 id="title" tabindex="-1">Create an account to apply</h1><p>'+accountNote()+'</p><div class="fields">'+accountFields()+'</div><p>Already have an account? <a href="/login">Log in</a></p>';
   next.textContent=preview?'Preview application':'Email me a code';
  }else if(q){
   panel.innerHTML=(registration()?'<small>Brand for Demand · '+(preview?'Preview':'Apply')+'</small>':editing?'<small>Edit answer</small>':'<div class="progress"><span>Application · '+i+' of '+(list.length-1)+'</span><progress aria-label="Progress" value="'+i+'" max="'+(list.length-1)+'"></progress></div>')+'<h1 id="title" tabindex="-1">'+esc(q.title)+'</h1>'+
    (q.hint?'<p>'+esc(q.hint)+'</p>':'')+(i===0?'<p>'+(preview?'Preview only. No application will be sent.':'Choose a service to join the waitlist. Applying is free. We review every application before inviting you to pay or book.')+'</p>':'')+
    '<div class="fields">'+fields(q)+'</div>'+(q.key==='support'?'<p class="credit" id="credit" role="status">'+(data.support?guidance(data.support):'')+'</p>':'');
   next.textContent=editing?'Save answer':q.key==='source'?'Review answers':registration()?'Continue to signup':'Continue';
  }else{
   panel.innerHTML='<h1 id="title" tabindex="-1">Review your answers</h1><p>Tap Edit to change an answer. '+(preview?'Preview only. Nothing will be sent.':'Your application will be reviewed. No booking or payment will be made.')+'</p><p class="credit">'+guidance(data.support)+'</p><div class="fields">'+schema.rows(data).map(([label,v,k])=>k==='email'?'<div class="row"><span><small>Verified email</small>'+esc(v)+'</span></div>':'<button type="button" class="row" data-edit="'+k+'"><span><small>'+esc(label)+'</small>'+esc(v)+'</span><b>Edit</b></button>').join('')+'</div>';
   next.textContent=preview?'Finish preview':'Submit application';
  }
  window.scrollTo(0,0);$('#title').focus({preventScroll:true});
 }
 panel.addEventListener('click',e=>{
  const edit=e.target.closest('[data-edit]');
  if(edit&&!busy){key=edit.dataset.edit;editing=true;render()}
 });
 form.addEventListener('input',e=>{
  const el=e.target;error.textContent='';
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
  if(!editing&&key==='company'&&!draft){key='account';render();return}
  if(advisoryEdit&&key==='commitment'){key='support';advisoryEdit=false;editing=true;render();return}
  key=editing?'review':list[i===-1?list.length-1:Math.max(0,i-1)].key;
  editing=false;render();
 };
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||done)return;
  const q=current();
  if(key==='account'){
   const info=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
   if(!info.firstName||!info.lastName||!info.email)return error.textContent='Enter your name and email.';
   if(!schema.validMobile(info.mobile))return error.textContent='Enter a valid mobile number.';
   Object.assign(data,info);
   if(preview){key='company';render();return}
   busy=true;next.disabled=true;next.textContent='Sending…';register();return;
  }
  if(q){
   const values=new FormData(form);
   const patch=Object.fromEntries([...values].map(([k,v])=>[k,v.trim()]));
   if(q.type==='multi')patch.funding=values.getAll('funding');
   if(q.key==='zip'&&!patch.city)return error.textContent='Please check your ZIP code, city and state.';
   if(q.key==='name'&&(!patch.firstName||!patch.lastName))return error.textContent='Enter your first and last name.';
   if(q.type!=='name'&&q.type!=='dollars'&&q.key!=='site'&&!patch[q.key]?.length)return error.textContent='Please enter or choose an answer.';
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
    try{revision=(await request('saveDraft',key)).revision}
    catch(err){
     key=prior.key;editing=prior.editing;advisoryEdit=prior.advisoryEdit;
     error.textContent=err.name==='Error'?err.message:'Unable to save. Check your connection.';
     next.textContent='Try again';return;
    }finally{busy=false;next.disabled=back.disabled=false}
   }
   render();return;
  }
  try{schema.validate(data)}catch(err){
   key=({city:'zip',state:'zip',firstName:'name',lastName:'name'})[err.key]||err.key;
   editing=true;render();error.textContent='Please check this answer.';return;
  }
  if(preview){form.innerHTML='<h1>Preview complete</h1><p>Nothing was saved or sent.</p><a class="finish" href="/admin/pipeline">Back to pipeline</a>';return}
  busy=true;back.disabled=next.disabled=true;next.textContent='Saving…';error.textContent='';
  try{
   await request('apply');
   done=true;
   form.innerHTML='<h1 id="title" tabindex="-1">Application received.</h1><p>We’ll email you when there’s an update. You can also check your status in the portal.</p><a class="finish" href="/workspace">Track application status</a>';
   $('#title').focus();window.scrollTo(0,0);
  }catch(err){
   error.textContent='We couldn’t confirm your application. '+(err.name==='Error'?err.message:'Check your connection and try again.');
   next.textContent='Try again';back.disabled=next.disabled=false;
  }finally{busy=false}
 };
 if(draft){
  const link=$('#accountLink');link.href='/workspace';link.textContent='My portal';
  next.disabled=back.disabled=busy=true;
  request('readDraft').then(r=>{
   Object.assign(data,r.data);revision=r.revision;key=r.step||'company';
   busy=next.disabled=back.disabled=false;render();
  }).catch(()=>{form.innerHTML='<h1>Open your application</h1><p>Log in to resume your draft or check its status.</p><a class="finish" href="/workspace">Go to my portal</a>'});
 }else render();
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
