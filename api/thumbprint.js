const newsroom=require('./_bfd/archived-newsroom.cjs');
module.exports=(req,res)=>{
 const head=res.writeHead.bind(res),end=res.end.bind(res);
 const move=x=>typeof x==='string'?x.replace(/\/thumbprint(?=\/newsroom|#error|"|$)/g,'/thumbprint-archived'):x;
 res.writeHead=(status,h,...rest)=>head(status,h?.Location?{...h,Location:move(h.Location)}:h,...rest);
 res.end=(html,...rest)=>end(move(html),...rest);
 return newsroom(req,res)
};
