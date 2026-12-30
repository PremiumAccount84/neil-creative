// First observable source for this visit, shared by the waitlist and booking form.
(()=>{
 const params=new URLSearchParams(location.search);
 const pick=k=>(params.get('utm_'+k)||'').trim().slice(0,80);
 let referring='',previous;
 try{
  const host=new URL(document.referrer).hostname.toLowerCase();
  if(!/(^|\.)neilcreative\.com$/.test(host))referring=host.replace(/^www\./,'');
 }catch{}
 const key='bfd.firstTouch.v1';
 try{previous=JSON.parse(sessionStorage.getItem(key))}catch{}
 const touch={source:pick('source')||referring,medium:pick('medium'),campaign:pick('campaign'),content:pick('content')};
 const tagged=Object.values(touch).some(Boolean);
 window.bfdSource=previous&&Date.now()-previous.time<1800000&&(!tagged||previous.tagged)?previous:{...touch,time:Date.now(),tagged};
 try{sessionStorage.setItem(key,JSON.stringify(window.bfdSource))}catch{}
})();
