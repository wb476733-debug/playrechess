import * as shop from './fake-shopify.mjs';import * as dev from './dev-server.mjs';import {JSDOM,VirtualConsole} from 'jsdom';import assert from 'node:assert/strict'
const site=process.argv[2]||new URL('..',import.meta.url).pathname;await dev.blobs(4031);const productId='15604572291326',variantId='68477561045246'
Object.assign(process.env,{SHOPIFY_SHOP_URL:'http://localhost:4002',SHOPIFY_ADMIN_BASE:'http://localhost:4002',SHOPIFY_ADMIN_TOKEN:'shpat_test'})
const s1=await shop.start(4002,{productId,variantId});const s2=await dev.start(site,8889);const B='http://localhost:8889',wait=ms=>new Promise(r=>setTimeout(r,ms))
const email='player@example.com'
const su=await fetch(B+'/api/auth/signup',{method:'POST',body:JSON.stringify({email:'Player@Example.com',password:'Plus2026x',name:'Test Player',handle:'tester',m:1,d:1,y:2000})}).then(r=>r.json())
const H={headers:{authorization:'Bearer '+su.token}},st=()=>fetch(B+'/api/plus/status',H)
let r=await fetch(B+'/api/plus/status?email='+email);assert.equal(r.status,401);r=await fetch(B+'/api/plus/checkout',{method:'POST'});assert.equal(r.status,401);console.log('0 Plus status and checkout need a signed-in account (no looking up other people by email)')
r=await st().then(r=>r.json());assert.equal(r.active,false);console.log('1 before paying: not Plus')
r=await fetch(B+'/api/plus/checkout',{method:'POST',...H}).then(r=>r.json())
assert.equal(r.url,`http://localhost:4002/cart/${variantId}:1?checkout[email]=player%40example.com&attributes[rechess_email]=player%40example.com&ref=rechess`);console.log('2 checkout link points at the Rechess Plus product with the email filled in')
// UI
let opened=[],errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message))
const acct={accounts:{[email]:{name:'Test Player',handle:'tester',bio:'',m:1,d:1,y:2000,created:Date.now(),rating:800,token:su.token,server:true,plus:{active:true,plan:'code',via:'code',since:Date.now()}}},session:email,stay:true}
const html=await (await fetch(B+'/')).text()
const dom=new JSDOM(html,{url:B+'/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.localStorage.setItem('kite.app',JSON.stringify(acct));w.sessionStorage.setItem('kite.live','1')
 w.fetch=(u,o)=>fetch(new URL(u,B),o);w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.crypto.subtle=globalThis.crypto.subtle
 w.open=(u)=>{if(u&&u!=='about:blank')opened.push(u);const t={closed:false,close(){t.closed=true},location:{set href(v){opened.push(v)}}};return t}}})
await wait(2500);const w=dom.window,$=i=>w.document.getElementById(i),saved=()=>JSON.parse(w.localStorage.getItem('kite.app')).accounts[email]
assert.equal(saved().plus,undefined);assert.ok(!w.document.getElementById('restore')&&!w.document.getElementById('mCode'));console.log('2b old code unlock removed, no code box left');assert.ok($('lvls').querySelectorAll('.bot')[3].querySelector('.lk'));$('lvls').querySelectorAll('.bot')[3].click();await wait(400)
assert.ok($('pay').classList.contains('on'));console.log('3 Master bot locked, paywall shows:',$('payGo').textContent.trim(),'|',$('payFine').textContent)
$('payGo').click();await wait(800);assert.equal(opened.length,1);assert.ok(opened[0].includes(`/cart/${variantId}:1`));assert.equal(saved().plus,undefined)
assert.ok($('payWait').classList.contains('on'));assert.equal($('ordAcc').textContent,'@tester');assert.equal($('ps1').className,'done');assert.equal($('ps2').className,'cur')
console.log('4 button opens Shopify checkout in a new tab and the paywall turns into a waiting screen:',$('pwT').textContent,'|',$('ordAcc').textContent,'| Plus still locked')
$('pwOpen').click();await wait(100);assert.equal(opened.length,2);assert.equal(opened[1],opened[0]);console.log('4b "Open checkout again" reopens the same checkout')
await fetch(opened[0]);await fetch('http://localhost:4002/pay?email='+encodeURIComponent(email));console.log('5 paid on the store')
await wait(5000);assert.equal(saved().plus?.active,true);assert.equal(saved().plus.via,'shop');assert.ok($('pay').classList.contains('on')&&$('payDone').classList.contains('on')&&!$('payWait').classList.contains('on'));assert.equal($('pdGo').textContent.trim(),'Play the Hard bot');assert.ok(!$('lvls').querySelectorAll('.bot')[3].querySelector('.lk'))
console.log('6 Rechess saw the paid order by itself: Plus on, Master unlocked, order',saved().plus.order)
$('pdDone').click();await wait(100);assert.ok(!$('pay').classList.contains('on'));console.log('6b unlocked screen shows, Done closes it')
shop.db.orders[0].displayFinancialStatus='REFUNDED';r=await st().then(r=>r.json());assert.equal(r.active,false);console.log('7 refunded order: Plus turns off')
shop.db.orders[0].displayFinancialStatus='PAID';shop.db.orders[0].cancelledAt=new Date().toISOString();r=await st().then(r=>r.json());assert.equal(r.active,false);console.log('8 cancelled order: no Plus')
process.env.SHOPIFY_ADMIN_TOKEN='wrong';r=await st();assert.equal(r.status,502);delete process.env.SHOPIFY_ADMIN_TOKEN;r=await st();assert.equal(r.status,503);console.log('9 bad or missing Shopify key: clean error, app keeps working')
shop.db.orders[0].cancelledAt=null;Object.assign(process.env,{SHOPIFY_CLIENT_ID:'cid_test',SHOPIFY_CLIENT_SECRET:'secret_test'})
r=await st().then(r=>r.json());assert.equal(r.active,true);assert.equal(shop.db.grants,1)
r=await st().then(r=>r.json());assert.equal(r.active,true);assert.equal(shop.db.grants,1);console.log('10 Dev Dashboard app id and secret: gets a token once, reuses it, Plus found')
shop.db.tokens.delete('shpat_cc1');r=await st().then(r=>r.json());assert.equal(r.active,true);assert.equal(shop.db.grants,2);console.log('11 expired token: gets a fresh one by itself')
process.env.SHOPIFY_CLIENT_SECRET='nope';shop.db.tokens.delete('shpat_cc2');r=await st();assert.equal(r.status,502);console.log('12 wrong app secret: clean error')
console.log(errors.length?'page errors: '+[...new Set(errors)].slice(0,5).join(' | '):'no page errors');console.log('ALL SHOPIFY TESTS PASSED');process.exit(0)
