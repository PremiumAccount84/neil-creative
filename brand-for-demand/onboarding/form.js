(()=>{
 'use strict';
 const schema=window.BFDQuestions,$=s=>document.querySelector(s);
 const form=$('#business'),panel=$('#question'),back=$('#back'),next=$('#next'),error=$('#error');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const storage='bfd.onboarding';
 let ticket;
 try{
  const t=JSON.parse(sessionStorage.getItem(storage));
  if(t?.time>Date.now()-3600000&&/^[a-f0-9]{32}$/.test(t.token))ticket=t;
  if(!ticket)sessionStorage.removeItem(storage);
 }catch{}
 const data=ticket?{firstName:ticket.firstName,lastName:ticket.lastName,email:ticket.email}:{};
 const ref=ticket?.ref||'sub_'+Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>(v%36).toString(36)).join('');
 let key='company',editing=false,busy=false,done=false,lookup;
 const questions=()=>schema.fields(data);
 const current=()=>questions().find(q=>q.key===key);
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
  const extra=k==='email'?'type="email" autocomplete="email" '+(ticket?'readonly':''):k==='company'?'autocomplete="organization"':k==='site'?'placeholder="Website or @handle" autocapitalize="none"':'inputmode="numeric" pattern="[0-9]+"';
  return input(k,q.limit,attrs+(optional?'':'required ')+extra)+(ticket&&k==='email'?'<small>This is the email you used to join the waitlist.</small>':'');
 }
 function render(){
  error.textContent='';
  const list=questions(),i=list.findIndex(q=>q.key===key),q=list[i];
  back.hidden=i===0&&!editing;
  back.textContent=editing?'Cancel':'Back';
  if(q){
   panel.innerHTML='<div class="progress"><span>Business profile · '+(i+1)+' of '+list.length+'</span><progress aria-label="Progress" value="'+(i+1)+'" max="'+list.length+'"></progress></div><h1 id="title" tabindex="-1">'+esc(q.title)+'</h1>'+
    (q.hint?'<p>'+esc(q.hint)+'</p>':'')+(i===0?'<p>'+(ticket?'You’re on the waitlist. These details help us understand your business.':'Complete your profile to join the waitlist. No payment or booking is required.')+'</p>':'')+
    '<div class="fields">'+fields(q)+'</div>';
   next.textContent=editing?'Save answer':q.key==='email'?'Review answers':'Continue';
  }else{
   panel.innerHTML='<h1 id="title" tabindex="-1">Review your answers</h1><p>Tap any answer to edit it. '+(ticket?'Your waitlist spot is saved.':'Submitting adds you to the Brand for Demand waitlist.')+' No booking or payment will be made.</p><div class="fields">'+schema.rows(data).map(([label,v,k])=>'<button type="button" class="row" data-edit="'+k+'"><span><small>'+esc(label)+'</small>'+esc(v)+'</span><b>Edit</b></button>').join('')+'</div>';
   next.textContent=ticket?'Save business profile':'Join waitlist';
  }
  window.scrollTo(0,0);$('#title').focus({preventScroll:true});
 }
 panel.addEventListener('click',e=>{
  const edit=e.target.closest('[data-edit]');
  if(edit&&!busy){key=edit.dataset.edit;editing=true;render()}
 });
 form.addEventListener('input',e=>{
  const el=e.target;error.textContent='';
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
  key=editing?'review':list[i===-1?list.length-1:Math.max(0,i-1)].key;
  editing=false;render();
 };
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||done)return;
  const q=current();
  if(q){
   const values=new FormData(form);
   const patch=Object.fromEntries([...values].map(([k,v])=>[k,v.trim()]));
   if(q.type==='multi')patch.funding=values.getAll('funding');
   if(q.key==='zip'&&!patch.city)return error.textContent='Please check your ZIP code, city and state.';
   if(q.key==='name'&&(!patch.firstName||!patch.lastName))return error.textContent='Enter your first and last name.';
   if(q.type!=='name'&&q.type!=='dollars'&&q.key!=='site'&&!patch[q.key]?.length)return error.textContent='Please enter or choose an answer.';
   if((q.type==='dollars'||q.key==='team')&&patch[q.key]&&Number(patch[q.key])===0)return error.textContent='Enter a number greater than zero.';
   Object.assign(data,patch);
   const list=questions();
   if(key==='funding'){
    for(const k of ['investments','loans','grants'])if(!list.some(x=>x.key===k))delete data[k];
   }
   const following=list[list.findIndex(x=>x.key===key)+1];
   if(editing&&key==='funding'&&following?.type==='dollars')key=following.key;
   else if(editing&&q.type==='dollars'&&following?.type==='dollars')key=following.key;
   else{key=editing?'review':following?.key||'review';editing=false}
   render();return;
  }
  let answers;
  try{answers=schema.validate(data)}catch(err){
   key=({city:'zip',state:'zip',firstName:'name',lastName:'name'})[err.key]||err.key;
   editing=true;render();error.textContent='Please check this answer.';return;
  }
  busy=true;back.disabled=next.disabled=true;next.textContent='Saving…';error.textContent='';
  try{
   const response=await fetch('/api/bfd',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'onboard',ref,token:ticket?.token,data:answers,attribution:window.bfdSource}),signal:AbortSignal.timeout(35000)});
   const result=await response.json();
   if(!response.ok||!result.ok)throw new Error(result.error||'Please try again.');
   done=true;
   try{sessionStorage.removeItem(storage)}catch{}
   form.innerHTML='<h1 id="title" tabindex="-1">Profile saved.</h1><p>You’re on the Brand for Demand waitlist. We’ll email you when a spot opens.</p><a class="finish" href="/brand-for-demand">Done</a>';
   $('#title').focus();window.scrollTo(0,0);
  }catch(err){
   error.textContent='We couldn’t confirm your profile. '+(err.name==='Error'?err.message:'Check your connection and try again.');
   next.textContent='Try again';back.disabled=next.disabled=false;
  }finally{busy=false}
 };
 render();
})();
