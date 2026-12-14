// The real page in jsdom: sign up, play, leaderboard, a second device, and moving an old this-device account online.
// Run: node tests/ui-test.mjs   (needs jsdom)
import * as dev from './dev-server.mjs';import assert from 'node:assert/strict';import {openPage,wait,type,boardClick} from './ui-helpers.mjs'
const site=new URL('..',import.meta.url).pathname
await dev.blobs(4021);await dev.start(site,8891);const B='http://localhost:8891'
// ---- 1. sign up through the real screens
let P=await openPage(B);let {w,$}=P;await wait(1500)
$('goUp').click();await wait(500);type(w,$('email'),'Wes@Example.com');$('next').click();await wait(900)
assert.ok($('sPw').classList.contains('cur'),'password step');type(w,$('pw'),'Knight2026');$('next').click();await wait(1300)
assert.ok($('sName').classList.contains('cur'),'name step');type(w,$('name'),'Wes Bird');$('next').click();await wait(800)
type(w,$('uname'),'wes');await wait(900);assert.match($('uStat').textContent,/available/);$('next').click();await wait(800)
assert.ok($('sBday').classList.contains('cur'),'birthday step')
Object.defineProperty($('cy'),'scrollTop',{get:()=>(new Date().getFullYear()-2001)*50,set(){}});$('cy').dispatchEvent(new w.Event('scroll'));await wait(300)
$('next').click();await wait(1500);assert.ok($('sDone').classList.contains('cur'),'done step: '+$('age').textContent)
let m=P.mem();assert.ok(m.accounts['wes@example.com'].token);assert.equal(m.accounts['wes@example.com'].hash,undefined)
console.log('1 sign up through the screens makes a real account on the server (no password kept in the browser)')
$('next').click();await wait(1500);assert.ok(!$('main').classList.contains('off-r'),'in app')
// ---- 2. play Fool's mate as black against the Easy bot by resuming a saved game one move before mate
const key='rechess.wes@example.com.game';w.localStorage.setItem(key,JSON.stringify({mode:'bot',lvl:0,me:'b',tc:0,started:123,moves:[[53,45,''],[12,28,''],[54,38,'']]}))
$('cont').click();await wait(800);boardClick(w,$,3,true);await wait(100);boardClick(w,$,39,true);await wait(3000)
assert.equal($('rT').textContent,'You won!');assert.match($('rRate').textContent,/Rating \d+ \+\d+/)
const r1=await fetch(B+'/api/me',{headers:{authorization:'Bearer '+P.mem().accounts['wes@example.com'].token}}).then(r=>r.json())
assert.equal(r1.user.stats.w,1);assert.ok(r1.user.rating>800);console.log('2 a checkmate win is saved on the server:',$('rRate').textContent.trim())
$('rHome').click();await wait(600);assert.match($('rCard').textContent,/#1 of 1/);console.log('3 home card shows the rank:',$('rCard').querySelector('small').textContent)
w.document.querySelector('#nav button[data-t="tRanks"]').click();await wait(900)
assert.equal($('lbList').querySelectorAll('.lbrow').length,1);assert.ok($('lbList').querySelector('.lbrow.mine'));console.log('4 Ranks tab lists players:',$('lbList').textContent.replace(/\s+/g,' ').trim(),'|',$('lbMe').textContent.replace(/\s+/g,' ').trim())
P.close()
// ---- 3. another device: sign in and see the same account
P=await openPage(B);({w,$}=P);await wait(1500)
$('goIn').click();await wait(500);type(w,$('email'),'wes@example.com');$('next').click();await wait(900)
type(w,$('pw'),'Wrong2026');$('next').click();await wait(1300);assert.match($('pErr').textContent,/isn’t right/)
type(w,$('pw'),'Knight2026');$('next').click();await wait(2500);assert.ok(!$('main').classList.contains('off-r'))
assert.equal(P.mem().accounts['wes@example.com'].rating,r1.user.rating);assert.equal(JSON.parse(w.localStorage.getItem('rechess.wes@example.com.games')).length,1)
console.log('5 second device: wrong password refused, right one signs in with the same rating and game history')
w.document.querySelector('#nav button[data-t="tMe"]').click();await wait(400);$('signout').click();await wait(800)
const t2=P.mem().accounts['wes@example.com'].token;assert.equal(t2,null);console.log('6 sign out works');P.errors.length&&console.log('page errors:',P.errors.slice(0,3));P.close()
// ---- 4. an account made before today, living only in this browser
const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')
async function oldHash(pw,salt){let h=await crypto.subtle.digest('SHA-256',enc.encode(salt+':'+pw));for(let i=0;i<999;i++)h=await crypto.subtle.digest('SHA-256',h);return hex(h)}
const legacy={accounts:{'old@example.com':{salt:'abc',hash:await oldHash('Bishop2025','abc'),name:'Old Timer',handle:'wes',bio:'',m:5,d:2,y:1999,created:Date.now()-9e8,rating:950}},session:'old@example.com',stay:true}
P=await openPage(B,{local:{'kite.app':legacy,'rechess.old@example.com.games':[{mode:'bot',lvl:1,me:'w',r:'w',why:'checkmate',n:40,t:Date.now()-5e8,tc:0,d:14}]}});({w,$}=P);await wait(2500)
assert.ok($('main').classList.contains('off-r'),'old account must sign in once');assert.match($('toast').textContent,/save your account online/)
$('goIn').click();await wait(500);assert.equal($('accts').querySelectorAll('.acct').length,1);$('accts').querySelector('.acct').click();await wait(1000)
type(w,$('pw'),'Bishop2025');$('next').click();await wait(3000);assert.ok(!$('main').classList.contains('off-r'),'in app after move')
m=P.mem().accounts['old@example.com'];assert.ok(m.token);assert.equal(m.hash,undefined);assert.notEqual(m.handle,'wes');assert.equal(m.rating,950)
console.log('7 old this-device account moved online on first sign in: rating 950 kept, username @wes was taken so it became @'+m.handle)
console.log(P.errors.length?'page errors: '+[...new Set(P.errors)].slice(0,5).join(' | '):'no page errors');console.log('ALL UI TESTS PASSED');process.exit(0)
