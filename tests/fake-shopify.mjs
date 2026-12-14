// Stand-in for the Shopify store and Admin API, test use only.
import http from 'node:http'
export const db={orders:[],tokens:new Set(['shpat_test']),grants:0};let n=1000
export function start(port,{productId,variantId}){return new Promise(r=>{const srv=http.createServer((req,res)=>{let b='';req.on('data',c=>b+=c);req.on('end',()=>{const u=new URL(req.url,'http://x')
 if(u.pathname===`/cart/${variantId}:1`){const email=u.searchParams.get('checkout[email]');res.writeHead(200,{'content-type':'text/html'});return res.end(`<form method=post action="/pay?email=${encodeURIComponent(email)}"><button>Pay</button></form>`)}
 if(u.pathname==='/pay'){const email=u.searchParams.get('email');db.orders.push({id:'gid://shopify/Order/'+(++n),name:'#'+n,email,createdAt:new Date().toISOString(),cancelledAt:null,displayFinancialStatus:'PAID',lineItems:{nodes:[{currentQuantity:1,product:{id:`gid://shopify/Product/${productId}`}}]}});res.writeHead(200);return res.end('thanks')}
 if(u.pathname==='/admin/oauth/access_token'&&req.method==='POST'){const f=new URLSearchParams(b)
  if(f.get('grant_type')!=='client_credentials'||f.get('client_id')!=='cid_test'||f.get('client_secret')!=='secret_test'){res.writeHead(400,{'content-type':'application/json'});return res.end('{"error":"invalid_client"}')}
  const t='shpat_cc'+(++db.grants);db.tokens.add(t);res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({access_token:t,scope:'read_orders',expires_in:86399}))}
 if(u.pathname==='/admin/api/2026-10/graphql.json'&&req.method==='POST'){
  if(!db.tokens.has(req.headers['x-shopify-access-token'])){res.writeHead(401,{'content-type':'application/json'});return res.end('{"errors":"Invalid API key or access token"}')}
  const {query,variables}=JSON.parse(b);const m=/email:"([^"]+)"/.exec(variables.q);const email=m&&m[1]
  res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({data:{orders:{nodes:db.orders.filter(o=>o.email.toLowerCase()===email)}}}))}
 res.writeHead(404);res.end()})});srv.listen(port,()=>r(srv))})}
