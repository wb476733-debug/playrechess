// Opens the real page in jsdom against the local dev server.
import {JSDOM,VirtualConsole} from 'jsdom'
export const wait=ms=>new Promise(r=>setTimeout(r,ms))
export async function openPage(B,{local={},opened=[]}={}){
 const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message))
 const html=await (await fetch(B+'/')).text()
 const dom=new JSDOM(html,{url:B+'/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){for(const [k,v] of Object.entries(local))w.localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))
  w.fetch=(u,o)=>fetch(new URL(u,B),o);w.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});w.HTMLCanvasElement.prototype.getContext=()=>null;w.crypto.subtle=globalThis.crypto.subtle
  w.Element.prototype.scrollTo=function(){};w.Element.prototype.setPointerCapture=function(){}
  w.open=()=>{const t={closed:false,close(){t.closed=true},location:{set href(v){opened.push(v)}}};return t}}})
 const w=dom.window,$=i=>w.document.getElementById(i)
 return {w,$,errors,mem:()=>JSON.parse(w.localStorage.getItem('kite.app')||'null'),close:()=>w.close()}}
export const type=(w,el,v)=>{el.value=v;el.dispatchEvent(new w.Event('input',{bubbles:true}))}
// click-to-move on the board (board is stubbed to 400x400)
export function boardClick(w,$,i,flip){const b=$('board');b.getBoundingClientRect=()=>({left:0,top:0,width:400,height:400,right:400,bottom:400});let x=i&7,y=i>>3;if(flip){x=7-x;y=7-y}
 b.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,clientX:x*50+25,clientY:y*50+25}));b.dispatchEvent(new w.MouseEvent('pointerup',{bubbles:true,clientX:x*50+25,clientY:y*50+25}))}
