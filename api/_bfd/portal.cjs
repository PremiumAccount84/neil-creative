'use strict'
const app='https://app.neilcreative.com',site='https://neilcreative.com'
// Never construct redirects or payment return origins from an arbitrary Host.
function origin(req){
 return req.headers.host==='app.neilcreative.com'?app:site
}
const codeNotice='If you have an account, we sent a six-digit code to the email address on file. It expires in 10 minutes.'
function screen(step,message='',signup=false){
 const verify=step==='verify'
 const title=signup?'Verify your email':verify?'Check your email':'Welcome back'
 const note=signup?'Enter the six-digit code we sent to your email to open your application. It expires in 10 minutes.':verify?codeNotice:'Enter the email address associated with your account.'
 const fields=verify?'<label for="code">Sign-in code</label><input id="code" name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" maxlength="6" required autofocus>':'<label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254" placeholder="you@company.com" required>'
 const content='<form method="post" action="/login"><input type="hidden" name="action" value="'+(verify?'verify':'send')+'">'+fields+'<button class="primary">'+(signup?'Verify and continue':verify?'Sign in':'Email me a code')+'<span aria-hidden="true">→</span></button></form>'
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="${signup?'#090a09':'#f6f7f3'}" ><title>${title} · Neil Creative</title>
<style>
*{box-sizing:border-box}body{margin:0;font:16px/1.48 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#161b14;background:#f6f7f3}
header{display:flex;align-items:center;justify-content:space-between;max-width:1080px;padding:16px 0;margin:0 auto;border-bottom:1px solid #d9ded5}
body{padding:env(safe-area-inset-top) clamp(20px,5vw,60px) env(safe-area-inset-bottom)}
a{color:inherit}header a{font-size:22px;font-weight:740;letter-spacing:-1.2px;text-decoration:none;display:flex;align-items:center;min-height:44px}header a:after{content:'';background:#b9f650;width:10px;height:10px;margin:4px 0 0 4px}
main{margin:clamp(46px,14vh,135px) auto 36px;width:min(100%,390px)}small{font-size:12px;font-weight:650;letter-spacing:.13em;text-transform:uppercase;color:#52604b}
h1{font-size:clamp(32px,6vw,43px);line-height:1.1;letter-spacing:-.054em;margin:12px 0}p{color:#52574f;margin:0 0 30px}label{display:block;font-size:14px;font-weight:600;margin-bottom:7px}
input,button{font:inherit;color:inherit}input,.primary{width:100%;border-radius:14px;padding:16px;min-height:56px}input{border:1px solid #c9cec6;background:white}#code{letter-spacing:.34em;font-size:22px;text-align:center}
.primary{display:flex;justify-content:space-between;align-items:center;border:0;background:#c1fa58;color:#151a10;font-weight:650;text-decoration:none;cursor:pointer;margin-top:14px}
.primary:hover{background:#b5ef49}.primary span{font-size:22px;line-height:1}.text{display:inline-flex;align-items:center;justify-content:center;min-height:44px;cursor:pointer;background:none;border:0;text-decoration:underline;text-underline-offset:3px;font-size:14px}main .text{margin-top:14px;width:100%}p[role]{color:#95340f;margin:0 0 16px}*:focus-visible{outline:3px solid #476121;outline-offset:3px}
${signup?`
:root{color-scheme:dark}body{background:#090a09;color:#fafaf7}header{border-color:#323431}header a:after{background:#e4fc55}
small,p{color:#b4b6b0}h1{font-weight:650}input{background:#161715;border-color:#42453f}
.primary,.primary:hover{background:#e4fc55;color:#090a09}p[role]{color:#ffaea5}:focus-visible{outline-color:#e4fc55}
`:''}
</style><link rel="stylesheet" href="/office/theme.css"><script src="/office/theme.js" data-portal="login"></script></head><body><header><a href="${site}">Neil Creative</a><nc-theme></nc-theme></header><main><small>${signup?'Brand for Demand':'Client portal'}</small><h1>${title}</h1><p>${note}</p>${message}${content}${verify?'<a class="text" href="/login">Use another email or request a new code</a>':''}</main></body></html>`
}
// Only the private guide routes use the book palette and typefaces.
const guideHead='<link rel="stylesheet" href="/office/guide.css"><script src="/office/theme.js" data-portal="guide" data-light="#eae2d2" data-dark="#1f1c19"></script>'
module.exports={origin,screen,app,site,codeNotice,guideHead}
