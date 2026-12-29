// Password-protected brand story for Allison.
// The legacy code and verified email are independent. Only the owner can preview.
const crypto = require('crypto');



const PAGES = new Set(['', 'phase-1', 'phase-2', 'phase-3']);
// The authenticated reader, including invoice details, lives in a private store.
// Publish a new file and update its path and digest together on the next revision.
const PORTAL_PATH = 'allison/Allison-Portal-Preview.html';
const PORTAL_SHA256 = 'd03daa121959431373994b4acfe29975cd12abf9f1760e12da132666e95ec852';
const COOKIE = 'allison_access';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function token(pw) {
  return crypto.createHmac('sha256', pw).update('allison-brand-story-v1').digest('hex');
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}
function readBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body.password || '');
  if (typeof req.body === 'string') return Promise.resolve(new URLSearchParams(req.body).get('password') || '');
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 4096) req.destroy(); });
    req.on('end', () => resolve(new URLSearchParams(data).get('password') || ''));
    req.on('error', () => resolve(''));
  });
}
function send(res, status, html) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  return res.status(status).send(html);
}
function pageOf(req) {
  const q = (req.query && req.query.page) || '';
  const m = String(req.url || '').split('?')[0].match(/^\/allison\/?([a-z0-9-]*)\/?$/);
  const p = String(q || (m ? m[1] : '')).toLowerCase();
  return PAGES.has(p) ? p : null;
}
function gate(error, page) {
  const url=page?'/allison/'+page:'/allison'
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Private guide · Neil Creative</title>
<style>*{box-sizing:border-box}body{color:#211f1c;background:#f7f5ef;margin:0;font:16px/1.5 system-ui,sans-serif}main{width:min(90%,420px);margin:clamp(30px,10vh,100px) auto}header{display:flex;justify-content:space-between;align-items:center;padding-bottom:20px;border-bottom:1px solid #d4d0c6;font-size:19px;letter-spacing:-.05em}small{font:600 11px system-ui;letter-spacing:.14em}h1{font:normal clamp(42px,9vw,56px)/1.04 Georgia,serif;letter-spacing:-.06em;margin:50px 0 15px}p{color:#625e55;margin:0 0 25px}button,input{display:block;background:#fff;width:100%;font:inherit;border-radius:13px;border:1px solid #cbc8bf;padding:14px;margin:8px 0 14px}button{background:#23231f;color:white;font-weight:600;border:none;cursor:pointer}summary{cursor:pointer;text-align:center;padding:12px;font-weight:500}label{font-weight:600;font-size:14px}details{margin-top:20px}details button{background:transparent;color:#23231f;border:1px solid}p[role]{color:#913829}</style></head><body>
<main><header><b>Neil Creative</b><small>PRIVATE GUIDE</small></header><h1>Welcome back.</h1><p>Enter the email linked to your guide. We’ll send a one-time sign-in code.</p>
<form method="post" action="${url}?signin=email"><input type="hidden" name="action" value="send"><label for="email">Email address</label><input id="email" type="email" name="email" autocomplete="email" required maxlength="254"><button>Sign in with email</button></form>
<details ${error?'open':''}><summary>Use an access code</summary><form method="post" action="${url}"><label for="password">Access code</label><input id="password" name="password" type="password" inputmode="numeric" autocomplete="current-password" required>${error?'<p role="alert">That code didn’t match. Try again.</p>':''}<button>Open guide</button></form></details></main></body></html>`
}

// Phase II has one opening in the reader and one in the full letter.
// Keep both in sync without embedding the private copy in this module.
function renderPortal(html) {
  const opening = /(<section [^>]*\bid="resistance"[^>]*><div class="sheet"><div class="inner">)<p [^>]*class="eyebrow">([^<]+)<\/p>(<h2 [^>]*>)([^<]+)<\/h2>/;
  const match = html.match(opening);
  if (!match) return html;
  const [, prefix, label, heading, sentence] = match;
  const title = label.replace(' &amp; The ', ' and the ');
  return html
    .replace(match[0], () => prefix + heading + title + '</h2>')
    .replace(label + '</h2><p><em>' + sentence + '</em></p>', () => title + '</h2>')
    .replace('href="#resistance"><span>02</span>' + label, () => 'href="#resistance"><span>02</span>' + title);
}

async function servePortal(res, page, role, reader=false, tab='home') {
  if (page) {
    // Preserve the original deep links and open the matching reader tab.
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Location', '/allison'+((role==='admin'||role==='owner')?'?preview=1':'')+'#' + page);
    return res.status(302).end();
  }
  const tabs=require('./_bfd/guide-tabs.cjs')
  if(!reader){
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
    return send(res,200,tabs.shell(role,tab))
  }
  res.setHeader('Content-Security-Policy',"frame-ancestors 'self'; form-action 'none'; base-uri 'none'; object-src 'none'")
  if(tab==='billing'){
    res.setHeader('Content-Security-Policy',"frame-ancestors 'self'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com; base-uri 'none'; object-src 'none'")
    return send(res,200,await tabs.billing(role))
  }
  if(tab==='history'||tab==='profile')return send(res,200,await tabs.account(tab,role))
  let html;
  try {
    const { get } = require('@vercel/blob');
    const file = await get(PORTAL_PATH, { access: 'private', useCache: false });
    if (file?.statusCode !== 200 || !file.stream) throw new Error('Missing portal');
    const bytes = Buffer.from(await new Response(file.stream).arrayBuffer());
    if (crypto.createHash('sha256').update(bytes).digest('hex') !== PORTAL_SHA256) {
      throw new Error('Unexpected portal revision');
    }
    html = renderPortal(bytes.toString('utf8'));
    html=await tabs.decorate(html,role,tab);
  } catch (err) {
    console.error('Allison portal unavailable', err.name);
    res.setHeader('Retry-After', '30');
    return send(res, 503, '<!doctype html><title>Allison</title><p>The guide is temporarily unavailable. <a href="/allison">Try again</a></p>');
  }
  return send(res, 200, html);
}

module.exports = async (req, res) => {
  const secret = process.env.ALLISON_PASSWORD || '';
  if(req.method==='POST'&&req.query?.logout==='1'){
    if(req.headers.origin!==require('./_bfd/core.cjs').site)return send(res,403,'Please reopen your guide.')
    res.setHeader('Set-Cookie',[COOKIE,'__Host-ncmguide','__Host-ncmotp'].map(n=>n+'=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'))
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Location','/allison')
    return res.status(303).end()
  }
  const page = pageOf(req);
  if (page === null) { res.setHeader('Location', '/allison'); return res.status(302).end(); }
  const here = page ? '/allison/' + page : '/allison';
  if(req.method==='POST'&&req.query?.coach){
    const tabs=require('./_bfd/guide-tabs.cjs')
    try{
      if(req.headers.origin!==require('./_bfd/core.cjs').site||await require('./_bfd/tpr.cjs').guideViewer(req)!=='reader')return send(res,403,'Please sign in with your verified client email.')
      const body=typeof req.body==='string'||Buffer.isBuffer(req.body)?Object.fromEntries(new URLSearchParams(String(req.body))):req.body||{}
      const url=await require('./_bfd/coaching.cjs').pay(req.query.coach,body)
      res.setHeader('Cache-Control','private, no-store')
      res.setHeader('Location',url)
      return res.status(303).end()
    }catch(e){
      console.warn('Guide checkout',e.type||e.status||'error')
      return send(res,e.safe?e.status:503,tabs.documentPage('Check billing','<p>We couldn’t open Stripe. Review your payment status before trying again.</p><a class="cta" href="/allison?tab=billing">Return to Billing</a>'))
    }
  }
  if(req.query?.signin==='email'||req.query?.preview==='1'||/(?:^|; *)__Host-(?:ncmid|ncmguide|bfd)=/.test(req.headers.cookie||'')){
    const tpr=require('./_bfd/tpr.cjs')
    if(req.query?.signin==='email'&&req.method==='POST')return tpr.handler(req,res,true)
    if(req.method==='GET'||req.method==='HEAD'){
      const role=await tpr.guideViewer(req).catch(()=>null)
      if(role&&!(role==='reader'&&req.query?.preview==='1'))return servePortal(res,page,role,req.query?.reader==='1',req.query?.tab)
      if(req.method==='POST'&&req.query?.coach){
    const tabs=require('./_bfd/guide-tabs.cjs')
    try{
      if(req.headers.origin!==require('./_bfd/core.cjs').site||await require('./_bfd/tpr.cjs').guideViewer(req)!=='reader')return send(res,403,'Please sign in with your verified client email.')
      const body=typeof req.body==='string'||Buffer.isBuffer(req.body)?Object.fromEntries(new URLSearchParams(String(req.body))):req.body||{}
      const url=await require('./_bfd/coaching.cjs').pay(req.query.coach,body)
      res.setHeader('Cache-Control','private, no-store')
      res.setHeader('Location',url)
      return res.status(303).end()
    }catch(e){
      console.warn('Guide checkout',e.type||e.status||'error')
      return send(res,e.safe?e.status:503,tabs.documentPage('Check billing','<p>We couldn’t open Stripe. Review your payment status before trying again.</p><a class="cta" href="/allison?tab=billing">Return to Billing</a>'))
    }
  }
  if(req.query?.signin==='email'||req.query?.preview==='1')return tpr.handler(req,res,true)
    }
  }
  if (req.method === 'POST') {
    const pw = await readBody(req);
    if (secret && safeEqual(pw, secret)) {
      res.setHeader('Set-Cookie', `${COOKIE}=${token(secret)}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Location', here);
      return res.status(303).end();
    }
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return send(res, 401, gate(true, page));
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  }
  if (secret && safeEqual(readCookie(req, COOKIE), token(secret))) return servePortal(res,page,'code',req.query?.reader==='1',req.query?.tab);
  return send(res, 200, gate(false, page));
};
