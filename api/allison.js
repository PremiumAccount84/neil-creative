// Password-protected brand story for Allison.
// The story HTML is only sent after the password matches ALLISON_PASSWORD (set in Vercel env vars).
// If ALLISON_PASSWORD is not set, the page stays locked for everyone.
const crypto = require('crypto');



const GATE = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex, nofollow\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover\">\n<title>Don’t Box Me In — Allison</title>\n<meta name=\"description\" content=\"Moving forward without losing yourself. A brand story for Allison.\">\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:url\" content=\"https://neilcreative.com/allison\">\n<meta property=\"og:title\" content=\"Don’t Box Me In\">\n<meta property=\"og:description\" content=\"Moving forward without losing yourself. A brand story for Allison.\">\n<meta property=\"og:image\" content=\"https://neilcreative.com/assets/allison-og.png\">\n<meta property=\"og:image:width\" content=\"1200\">\n<meta property=\"og:image:height\" content=\"630\">\n<meta property=\"og:image:alt\" content=\"Don’t Box Me In: a line coils inside a box, slips out, and grows into a seedling.\">\n<meta name=\"twitter:card\" content=\"summary_large_image\">\n<meta name=\"twitter:title\" content=\"Don’t Box Me In\">\n<meta name=\"twitter:description\" content=\"Moving forward without losing yourself. A brand story for Allison.\">\n<meta name=\"twitter:image\" content=\"https://neilcreative.com/assets/allison-og.png\">\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400..700;1,400..700&family=Jost:wght@300..600&display=swap\">\n<style>\n:root{--table:#D9CEB8;--cloth:#EAE2D2;--ink:#1F1C19;--soft:#5C554B;--line:#9C8A6A;--serif:'EB Garamond',Georgia,serif;--sans:'Jost',Arial,sans-serif}\n*{box-sizing:border-box}\nhtml,body{margin:0;min-height:100%}\nbody{min-height:100vh;min-height:100svh;display:flex;align-items:center;justify-content:center;color:var(--ink);font:16px/1.55 var(--sans);-webkit-font-smoothing:antialiased;\n background-color:var(--table);background-image:radial-gradient(ellipse at 50% 35%,rgba(255,255,255,.28),transparent 65%),repeating-linear-gradient(0deg,rgba(110,94,68,.06) 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,rgba(110,94,68,.045) 0 1px,transparent 1px 5px);\n padding:calc(env(safe-area-inset-top) + 28px) 20px calc(env(safe-area-inset-bottom) + 28px)}\nmain{width:100%;display:flex;flex-direction:column;align-items:center;gap:clamp(22px,3.4vh,34px);perspective:1600px}\n/* the book */\n.book{position:relative;width:min(86vw,440px);height:min(60svh,640px);aspect-ratio:auto;max-height:640px;transform-origin:left center;transform-style:preserve-3d;transition:transform .9s cubic-bezier(.6,.05,.3,1),opacity .9s ease}\n@supports not (height:1svh){.book{height:min(60vh,640px)}}\n.cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center;padding:clamp(26px,6%,44px) clamp(18px,6%,40px);\n background-color:var(--cloth);background-image:repeating-linear-gradient(0deg,rgba(110,94,68,.08) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(110,94,68,.06) 0 1px,transparent 1px 4px);\n border-radius:2px 6px 6px 2px;box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 2px 4px rgba(31,28,25,.12),0 18px 40px -12px rgba(31,28,25,.45),0 40px 80px -30px rgba(31,28,25,.35)}\n.cover::before{content:\"\";position:absolute;inset:0 auto 0 0;width:18px;border-radius:2px 0 0 2px;background:linear-gradient(90deg,rgba(31,28,25,.22),rgba(31,28,25,.05) 60%,rgba(255,255,255,.18) 80%,transparent);pointer-events:none}\n.cover::after{content:\"\";position:absolute;inset:12px 12px 12px 22px;border:1px solid rgba(31,28,25,.35);pointer-events:none}\nh1{margin:0;font:400 clamp(30px,8.4vw,52px)/1.12 var(--serif);letter-spacing:.14em;padding-left:.14em;text-wrap:balance}\n.art{position:relative;width:100%}\n.art svg{display:block;width:100%;height:auto}\n.edition{position:absolute;right:2%;bottom:-6px;font:400 clamp(8px,2vw,11px)/1.3 var(--sans);letter-spacing:.22em;text-align:left;color:var(--ink)}\n.sub{margin:0;font:400 clamp(10px,2.7vw,14px)/1.7 var(--sans);letter-spacing:.22em;padding-left:.22em}\n.by{margin:0;font:500 clamp(9px,2.3vw,12px)/1 var(--sans);letter-spacing:.3em;padding-left:.3em;color:var(--soft)}\n/* the inscription and the lock */\n.ded{margin:0;max-width:30ch;text-align:center;font:italic 400 clamp(18px,4.6vw,23px)/1.4 var(--serif);color:var(--ink)}\nform{width:min(86vw,400px);display:flex;flex-direction:column;gap:10px}\nlabel{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}\ninput{width:100%;font:400 17px/1 var(--sans);letter-spacing:.1em;text-align:center;color:var(--ink);background:rgba(255,255,255,.4);border:1.5px solid var(--ink);border-radius:0;padding:15px 16px;outline:none;-webkit-appearance:none}\ninput::placeholder{color:#8A8070;letter-spacing:.24em;font-size:12px}\ninput:focus{background:rgba(255,255,255,.65);box-shadow:0 0 0 3px rgba(156,138,106,.35)}\nbutton{font:500 12px/1 var(--sans);letter-spacing:.32em;padding:18px 16px;border:0;border-radius:0;background:var(--ink);color:var(--cloth);cursor:pointer;-webkit-appearance:none}\nbutton:focus-visible{outline:3px solid var(--line);outline-offset:3px}\n.err{margin:2px 0 0;text-align:center;font:italic 400 17px/1.4 var(--serif);color:#7A3B2E}\n/* motion: arrive, then open */\n.rise{animation:rise .9s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(var(--i,0)*120ms)}\n@keyframes rise{from{opacity:0;transform:translateY(14px)}}\n.opening .book{transform:rotateY(-78deg);opacity:0}\n.opening .ded,.opening form{opacity:0;transition:opacity .4s ease}\n@media (min-height:900px) and (min-width:700px){.book{height:min(62vh,660px);width:min(44vh,460px)}}\n@media (prefers-reduced-motion:reduce){.rise{animation:none}.book{transition:none}}\n</style>\n</head>\n<body>\n<main>\n<div class=\"book rise\" style=\"--i:0\">\n <div class=\"cover\">\n  <h1>DON’T<br>BOX ME IN</h1>\n  <div class=\"art\"><svg class=\"art\" aria-label=\"A line coils inside a box, slips out through a gap, and grows into a seedling\" viewBox=\"0 0 1400 300\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M580 135 L580 30 L330 30 L330 280 L580 280 L580 195\" fill=\"none\" stroke=\"#1F1C19\" stroke-width=\"3.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M429.7 113.2 C435.1 108.3 444.8 79.5 462 83.6 C479.2 87.7 529.1 120.9 532.9 137.6 C536.7 154.3 498.7 172.9 484.6 183.8 C470.6 194.6 456.1 205.7 448.9 202.7 C441.7 199.8 449.2 174 441.4 166.2 C433.7 158.4 399.6 161.4 402.4 155.8 C405.3 150.2 445.4 144.2 458.5 132.5 C471.6 120.8 468.6 85.7 480.8 85.6 C493 85.6 531.2 118.3 531.7 132.2 C532.1 146.1 496.6 160.1 483.5 169 C470.3 177.9 463.4 179.5 452.8 185.6 C442.1 191.6 429.1 210 419.6 205.5 C410 200.9 389.1 172.4 395.6 158.2 C402.1 144 448.3 130.7 458.6 120.2 C469 109.7 453 94.9 457.6 95.2 C462.1 95.4 476.7 105.7 486.1 121.7 C495.4 137.7 518.3 173.4 513.4 191 C508.6 208.7 477.4 224.5 456.7 227.5 C436 230.5 404.7 221.8 389.3 208.8 C373.9 195.7 356.8 162.3 364.5 149.1 C372.2 136 417.1 141.7 435.6 129.6 C454.1 117.5 470.4 76.6 475.6 76.5 C480.8 76.5 454.6 114.4 467 129.2 C479.4 143.9 526.2 159 550 165 C573.8 171 586.7 167.8 610 165 C633.3 162.2 663.3 145.5 690 148 C716.7 150.5 751.5 180.1 770 180 C788.5 179.9 790 156.6 801.2 147.6 C812.4 138.6 832.4 133.2 837.2 126 C842 118.8 834.4 106.4 830 104.4 C825.6 102.4 813.2 108 810.8 114 C808.4 120 809.2 133.6 815.6 140.4 C822 147.2 835.1 154.5 849.2 154.8 C863.3 155.1 878.2 139.8 900 142 C921.8 144.2 950 158.3 980 168 C1010 177.7 1050 193.8 1080 200 C1110 206.2 1146.7 204.2 1160 205 C1168.8 172 1162.2 136.8 1166.6 103.8 C1151.2 84 1102.8 75.2 1089.6 40 C1122.6 35.6 1153.4 62 1166.6 99.4 C1179.8 64.2 1221.6 51 1239.2 20.2 C1204 13.6 1171 37.8 1167.7 81.8\" fill=\"none\" stroke=\"#1F1C19\" stroke-width=\"3.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg><span class=\"edition\">PRIVATE<br>EDITION</span></div>\n  <p class=\"sub\">MOVING FORWARD<br>WITHOUT LOSING YOURSELF</p>\n  <p class=\"by\">FOR ALLISON</p>\n </div>\n</div>\n<p class=\"ded rise\" style=\"--i:2\">Enter your access code to access the brand guide.</p>\n<form id=\"lock\" method=\"post\" action=\"%%ACTION%%\" class=\"rise\" style=\"--i:3\">\n <label for=\"pw\">Access code</label>\n <input id=\"pw\" name=\"password\" type=\"password\" inputmode=\"numeric\" placeholder=\"ACCESS CODE\" autocomplete=\"off\" required>\n %%ERROR%%\n <button type=\"submit\">OPEN THE GUIDE</button>\n</form>\n</main>\n<script>\n{const f=document.getElementById('lock'),m=document.querySelector('main');let go=false;\n f.addEventListener('submit',e=>{if(go)return;e.preventDefault();go=true;\n  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;\n  if(!still)document.body.classList.add('opening');\n  setTimeout(()=>f.submit(),still?0:650)});}\n</script>\n</body>\n</html>";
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
  return GATE.replace('%%ACTION%%', page ? '/allison/' + page : '/allison').replace('%%ERROR%%', error ? '<p class="err" role="alert">That access code doesn’t match. Try again.</p>' : '');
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

async function servePortal(res, page) {
  if (page) {
    // Preserve the original deep links and open the matching reader tab.
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Location', '/allison#' + page);
    return res.status(302).end();
  }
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
  } catch (err) {
    console.error('Allison portal unavailable', err.name);
    res.setHeader('Retry-After', '30');
    return send(res, 503, '<!doctype html><title>Allison</title><p>The guide is temporarily unavailable. <a href="/allison">Try again</a></p>');
  }
  return send(res, 200, html);
}

module.exports = async (req, res) => {
  const secret = process.env.ALLISON_PASSWORD || '';
  const page = pageOf(req);
  if (page === null) { res.setHeader('Location', '/allison'); return res.status(302).end(); }
  const here = page ? '/allison/' + page : '/allison';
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
  if (secret && safeEqual(readCookie(req, COOKIE), token(secret))) return servePortal(res, page);
  return send(res, 200, gate(false, page));
};
