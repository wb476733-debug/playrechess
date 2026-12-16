// Accounts, games and leaderboard against a local Netlify Blobs server. Run: node tests/accounts-test.mjs
import * as dev from './dev-server.mjs';import assert from 'node:assert/strict';import fs from 'node:fs'
import {build} from '../tools/sync-engine.mjs'
const site=new URL('..',import.meta.url).pathname
assert.equal(fs.readFileSync(site+'netlify/lib/engine.mjs','utf8'),build(fs.readFileSync(site+'public/index.html','utf8')),'engine.mjs is out of date: run node tools/sync-engine.mjs');console.log('0 server chess rules match the page')
await dev.blobs(4011);const srv=await dev.start(site,8890);const B='http://localhost:8890'
const call=async(p,{body,token,method}={})=>{const r=await fetch(B+p,{method:method||(body?'POST':'GET'),headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,...await r.json()}}
const A={email:'Ana@Example.com',password:'Chess1234',name:'Ana Diaz',handle:'ana',m:3,d:9,y:2008}
let r=await call('/api/auth/check',{body:{email:A.email}});assert.equal(r.exists,false)
r=await call('/api/auth/signup',{body:{...A,y:new Date().getFullYear()-10}});assert.equal(r.error,'too_young')
r=await call('/api/auth/signup',{body:{...A,password:'short'}});assert.equal(r.error,'weak_password')
r=await call('/api/auth/signup',{body:{...A,handle:'admin'}});assert.equal(r.error,'bad_handle')
r=await call('/api/auth/signup',{body:A});assert.equal(r.status,200);assert.ok(r.token);assert.equal(r.user.email,'ana@example.com');assert.equal(r.user.rating,800);assert.equal(r.user.pw,undefined);const t1=r.token
console.log('1 sign up works, checks age, password and reserved names, never sends the password hash back')
r=await call('/api/auth/check',{body:{email:'ana@example.com'}});assert.equal(r.exists,true)
r=await call('/api/auth/signup',{body:{...A,handle:'ana2'}});assert.equal(r.error,'email_taken')
r=await call('/api/handle?h=ana');assert.equal(r.ok,false);r=await call('/api/handle?h=bea');assert.equal(r.ok,true)
r=await call('/api/auth/signup',{body:{...A,email:'x@example.com'}});assert.equal(r.error,'handle_taken');console.log('2 emails and usernames are unique')
r=await call('/api/auth/signin',{body:{email:'ANA@example.com',password:'Wrong1234'}});assert.equal(r.status,401);assert.equal(r.left,4)
r=await call('/api/auth/signin',{body:{email:'nobody@example.com',password:'Wrong1234'}});assert.equal(r.error,'no_account')
r=await call('/api/auth/signin',{body:{email:'ana@example.com',password:'Chess1234'}});assert.ok(r.token);const t2=r.token
r=await call('/api/me',{token:t2});assert.equal(r.user.handle,'ana');console.log('3 sign in from a second device gets the same account')
for(let i=0;i<5;i++)r=await call('/api/auth/signin',{body:{email:'ana@example.com',password:'Nope12345'}});assert.equal(r.status,429)
r=await call('/api/auth/signin',{body:{email:'ana@example.com',password:'Chess1234'}});assert.equal(r.error,'locked');console.log('4 five wrong passwords lock sign in for 30 seconds')
// Fool's mate: black mates white in 4 plies. Squares are 0..63 from a8.
const fools=[[53,45,''],[12,28,''],[54,38,''],[3,39,'']]
r=await call('/api/games',{token:t1,body:{mode:'bot',lvl:0,me:'b',tc:0,moves:fools,why:'checkmate',started:1}});assert.equal(r.status,200);assert.equal(r.game.r,'w');assert.ok(r.d>0);const R1=r.rating
r=await call('/api/games',{token:t1,body:{mode:'bot',lvl:0,me:'b',tc:0,moves:fools,why:'checkmate',started:1}});assert.equal(r.dup,true);assert.equal(r.rating,R1)
r=await call('/api/games',{token:t1,body:{mode:'bot',lvl:0,me:'b',tc:0,moves:fools,why:'checkmate',started:2}});assert.equal(r.error,'too_fast')
console.log('5 a real checkmate win is rated (+'+(R1-800)+'), the same game sent twice counts once, games can\'t be spammed')
r=await call('/api/games',{token:t1,body:{mode:'bot',lvl:3,me:'w',tc:0,moves:fools.slice(0,3),why:'checkmate',started:3}});assert.equal(r.error,'result_mismatch')
r=await call('/api/games',{token:t1,body:{mode:'bot',lvl:3,me:'w',moves:[[52,20,'']],why:'checkmate'}});assert.equal(r.error,'illegal_move')
r=await call('/api/games',{token:t1,body:{mode:'bot',lvl:3,me:'w',moves:[[52,36,'']],why:'resignation',winner:'w'}});assert.equal(r.error,'result_mismatch')
r=await call('/api/games',{body:{mode:'bot',lvl:0,me:'b',moves:fools,why:'checkmate'}});assert.equal(r.status,401);console.log('6 fake wins, illegal moves, bot resignations and signed-out posts are refused')
r=await call('/api/auth/signup',{body:{email:'bea@example.com',password:'Rook5678x',name:'Bea',handle:'bea',m:0,d:1,y:2000,import:{rating:2900,games:[{mode:'bot',lvl:1,me:'w',r:'w',why:'checkmate',n:30,t:Date.now()-1e6,tc:0,d:12}]}}})
assert.equal(r.user.rating,1200);assert.equal(r.user.games.length,1);assert.equal(r.user.stats.w,1);const tb=r.token;console.log('7 moving a this-device account keeps its games; the rating is capped at 1200')
await new Promise(r=>setTimeout(r,8100))
r=await call('/api/games',{token:t1,body:{mode:'bot',lvl:2,me:'w',moves:[[52,36,'']],why:'resignation',winner:'b',started:4}});assert.ok(r.d<0)
r=await call('/api/leaderboard',{token:t1});assert.equal(r.total,2);assert.equal(r.players[0].handle,'bea');assert.equal(r.me.handle,'ana');assert.equal(r.me.rank,2);assert.equal(r.players[0].email,undefined)
console.log('8 shared leaderboard:',r.players.map(p=>`#${p.rank} @${p.handle} ${p.rating} (${p.w}-${p.l}-${p.d})`).join(', '))
r=await call('/api/me/delete',{body:{}});assert.equal(r.status,401)
r=await call('/api/me/delete',{token:tb,body:{}});assert.equal(r.ok,true)
r=await call('/api/leaderboard');assert.equal(r.total,1);r=await call('/api/me',{token:tb});assert.equal(r.status,401);r=await call('/api/handle?h=bea');assert.equal(r.ok,true)
console.log('9 delete account needs a signed-in session and removes the player from the board')
r=await call('/api/auth/signout',{token:t1,method:'POST'});r=await call('/api/me',{token:t1});assert.equal(r.status,401);r=await call('/api/me',{token:t2});assert.equal(r.status,200);console.log('10 sign out ends only that device\'s session')
// two results close together both land (the local Blobs server can't do truly simultaneous conditional writes, the real one can)
const [a1,a2]=await Promise.all([1,2].map(async i=>{await new Promise(r=>setTimeout(r,i*300));const e=`p${i}@example.com`;const s=await call('/api/auth/signup',{body:{email:e,password:'Pawn1234x',name:'P'+i,handle:'pawn'+i,m:0,d:1,y:1999}});return call('/api/games',{token:s.token,body:{mode:'bot',lvl:0,me:'b',moves:fools,why:'checkmate',started:9}})}))
assert.equal(a1.status,200);assert.equal(a2.status,200);r=await call('/api/leaderboard');assert.equal(r.total,3);console.log('11 two players finishing at once both reach the board')
// time running out: the other side wins, unless it has only its king left (then it's a draw)
{const {checkGame}=await import('../netlify/lib/accounts.mjs');const e4=[[52,36,'']],bare=[[53,37,""],[8,24,""],[52,36,""],[24,32,""],[60,52,""],[11,19,""],[59,60,""],[15,31,""],[37,29,""],[32,40,""],[49,40,""],[1,11,""],[50,34,""],[31,39,""],[60,39,""],[0,8,""],[39,7,""],[9,25,""],[7,6,""],[2,9,""],[6,5,""],[4,5,""],[34,25,""],[11,17,""],[62,45,""],[17,0,""],[54,46,""],[3,2,""],[52,53,""],[8,40,""],[57,40,""],[2,11,""],[61,34,""],[5,4,""],[34,13,""],[4,13,""],[40,50,""],[0,17,""],[53,62,""],[14,22,""],[29,22,""],[13,22,""],[58,49,""],[19,27,""],[36,27,""],[17,27,""],[45,28,""],[22,21,""],[28,11,""],[21,13,""],[51,43,""],[12,20,""],[48,32,""],[27,33,""],[50,33,""],[9,36,""],[43,36,""],[20,28,""],[11,28,""],[13,12,""],[28,38,""],[12,5,""],[49,14,""],[5,12,""],[33,16,""],[12,19,""],[16,10,""],[19,12,""]]
assert.deepEqual(checkGame({moves:e4,why:'timeout',winner:'w',tc:300}),{winner:'w',why:'timeout'})
assert.equal(checkGame({moves:e4,why:'timeout',winner:'b',tc:300}).err,'result_mismatch')
assert.equal(checkGame({moves:e4,why:'timeout',winner:'w',tc:0}).err,'result_mismatch')
assert.deepEqual(checkGame({moves:bare,why:'timeout',winner:null,tc:300}),{winner:null,why:'timeout'})
assert.deepEqual(checkGame({moves:bare,why:'timeout',winner:'b',tc:300}),{winner:null,why:'timeout'})
console.log('12 running out of time loses, but it\'s a draw when the other side has only a king')}
console.log('ALL ACCOUNT TESTS PASSED');process.exit(0)
