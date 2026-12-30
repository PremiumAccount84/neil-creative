'use strict'
const crypto=require('node:crypto')
const core=require('./core.cjs')
const production=()=>process.env.VERCEL_ENV==='production'
// This list grants client access only. Recheck on every request, including existing sessions.
function thumbprintEmails(){
 if(!production())return new Set()
 return new Set((process.env.NC_THUMBPRINT_PORTAL_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(a=>a&&a!==core.owner&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a)))
}
function thumbprintMember(req,secret,unlock){
 const user=identity(req,secret,unlock)
 return !!user&&thumbprintEmails().has(user.a)
}
async function guideRecord(){
 if(!production())return null
 const f=await require('@vercel/blob').get('neil-private/office-portals-v1.json',{access:'private',useCache:false})
 if(f?.statusCode!==200)return false
 const rows=await new Response(f.stream).json()
 const matches=rows.filter(row=>row.key==='allison'&&row.url==='/allison')
 return matches.length===1&&typeof matches[0].email==='string'&&matches[0].email.trim()?matches[0]:null
}
async function guideEmail(a){
 if(!a)return false
 const record=await guideRecord()
 return !!record&&record.email.trim().toLowerCase()===a
}
function identity(req,secret,unlock,name='id'){
 const raw=core.cookie(req,'ncm'+name)
 if(!raw)return null
 try{
  const key=crypto.createHmac('sha256',secret).update('member:sessions').digest()
  const value=JSON.parse(unlock(Buffer.from(raw,'base64url'),key))
  if(value.exp>Date.now()&&value.token&&value.a)return value
 }catch{}
 return null
}
async function viewer(req,secret,unlock,guide=false){
 if(!production())return null
 if(core.cookie(req,'bfd')){
  try{
   const owner=core.authenticated(req,(await core.storage()).db)
   if(owner?.emailVerified&&owner.email===core.owner)return 'admin'
  }catch{}
 }
 if(identity(req,secret,unlock)?.a===core.owner)return 'owner'
 if(guide&&await guideEmail(identity(req,secret,unlock,'guide')?.a))return 'reader'
 return null
}
const directory='/thumbprint/portal?preview=1'
function strip(role,other='',label=''){
 const exit=role==='admin'?'<a href="/admin#clients">Admin</a>':'<form method="post" action="/thumbprint/portal" style="margin:0;padding:0;width:auto"><input type="hidden" name="action" value="logout"><button style="color:white;background:none;border:0;font:inherit;margin:0;padding:8px 0;width:auto;cursor:pointer">Sign out</button></form>'
 return '<div style="position:relative;z-index:10;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:6px 16px;background:#172015;color:#cbff72;font:600 13px/1.4 system-ui;min-height:40px"><span>Client preview</span>'+(other?'<a style="color:white" href="'+other+'">'+label+'</a>':'')+exit.replace('<a href','<a style="color:white" href')+'</div>'
}
module.exports={identity,thumbprintEmails,thumbprintMember,guideRecord,guideEmail,viewer,strip,directory,production}
