// Local stand-in for Netlify: serves the site's public/ folder and routes /api/plus/* to the real function files.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path'
export async function start(siteDir,port){
 const fns={}
 for(const f of fs.readdirSync(path.join(siteDir,'netlify/functions'))){const m=await import(path.join(siteDir,'netlify/functions',f));fns[m.config.path]=m}
 const types={'.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.txt':'text/plain'}
 return new Promise(r=>{const srv=http.createServer(async(req,res)=>{const u=new URL(req.url,`http://localhost:${port}`);const fn=fns[u.pathname]
  if(fn){if(fn.config.method&&fn.config.method!==req.method){res.writeHead(405);return res.end()}
   let body='';for await(const c of req)body+=c
   const resp=await fn.default(new Request(u,{method:req.method,headers:req.headers,body:req.method==='GET'?undefined:body}),{})
   res.writeHead(resp.status,{'content-type':resp.headers.get('content-type')||'application/json'});return res.end(await resp.text())}
  let p=path.join(siteDir,'public',u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(!fs.existsSync(p)){res.writeHead(404);return res.end()}
  res.writeHead(200,{'content-type':types[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res)});srv.listen(port,()=>r(srv))})}
