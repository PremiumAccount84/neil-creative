const crypto=require('node:crypto');
const key='MCowBQYDK2VwAyEA+1IG3MluVQEzCDgOMMycw9DuHiHe8G9HlaPDaVOOBYk=';
const destination='neil-private/office-portals-v1.json';
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Robots-Tag','noindex');
 res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; script-src 'unsafe-inline'; form-action 'self'");
 res.setHeader('Content-Type','text/html; charset=utf-8');
 const send=(n,t)=>{res.statusCode=n;res.end('<title>Neil Creative</title><h1>Private client directory</h1>'+t)};
 if(process.env.VERCEL_ENV!=='production')return send(403,'Production only.');
 if(req.method==='GET')return send(200,'<p>Choose the signed client directory. Only the original package can be installed. This cannot replace existing data.</p><form method="post"><input required type="file" id="file"><input type="hidden" name="bundle" id="bundle"><button disabled id="save">Install in private storage</button></form><script>document.querySelector("#file").onchange=async e=>{document.querySelector("#bundle").value=await e.target.files[0].text();document.querySelector("#save").disabled=false}</script>');
 if(req.method!=='POST')return send(405,'Method unavailable.');
 const input=typeof req.body==='string'?new URLSearchParams(req.body).get('bundle'):req.body?.bundle;
 if(typeof input!=='string'||input.length>60000)return send(400,'Invalid file.');
 const buf=Buffer.from(input,'base64url'),data=buf.subarray(64);
 if(!crypto.verify(null,data,{key:Buffer.from(key,'base64'),type:'spki',format:'der'},buf.subarray(0,64)))return send(403,'Signature mismatch.');
 const {get,put}=require('@vercel/blob');
 try{
   const existing=await get(destination,{access:'private',useCache:false});
   if(!existing)await put(destination,data,{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/octet-stream'});
   const copy=existing||await get(destination,{access:'private',useCache:false});
   if(!copy||!data.equals(Buffer.from(await new Response(copy.stream).arrayBuffer())))return send(409,'Private file verification failed.');
   const directory=JSON.parse(data);
   const {head}=require('@vercel/blob');
   const ready=await Promise.all(directory.map(async item=>{
    try{return (await head(item.resource)).size>0}catch{return false}
   }));
   return send(200,'Directory saved and verified. '+ready.filter(Boolean).length+' of '+ready.length+' private portal files found. '+(process.env.ALLISON_PASSWORD?'Existing portal code configured.':'Existing portal code missing.'));
 }catch{return send(503,'Private storage unavailable.')}
};
