import {render} from './render.mjs'
import {maps,modes,catalog,items} from './arena.mjs'
const $=id=>document.getElementById(id)
for(let [id,list] of [['mode',modes],['map',maps.slice(0,3)]])for(let s of list)$(id).add(new Option(s))
const ui={slot:0,x:innerWidth/2,y:innerHeight/2}
let session,state,p,keys={},last={},aim={},click=false,generation=0
// Compatibility client for the original running MVP host.
let account
function garage(){}
$("storeRow").hidden=true
$("rules").parentElement.hidden=true
$("status").textContent="Open equipment · first pilot hosts"
async function post(path,data={}){
 let r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...session,...data})})
 let body=await r.json()
 if(!r.ok)throw Error(body)
 return body
}
function clear(){
 keys={};last={};ui.zoom=ui.flight=ui.scope=ui.tab=click=false
}
function menu(show){
 clear();$('menu').hidden=!show
 if(!show){document.querySelector('canvas').focus();return}
 let host=session.id===state.host
 $('settings').hidden=!host
 $('role').textContent=host?'Host • '+state.players.length+(state.players.length===1?' pilot':' pilots'):'Pilot • host controls rounds'
 $('mode').selectedIndex=state.mode;$('map').selectedIndex=state.map
 $('bots').value=state.players.filter(p=>p.bot).length||0
 $('limit').value=state.limit
 $('rules').selectedIndex=state.career?1:0
}
function disconnect(e){
 generation++;clear();session=p=state=null
 $('home').hidden=false;$('menu').hidden=true;$('error').textContent=e.message
 render(null,null,ui)
 garage()
}
async function poll(n){
 if(n!==generation)return
 try{
  let fire=click||keys.Mouse,alt=keys.KeyE
  click=false
  let next=await post('play',{input:{release:keys.KeyR,w:keys.KeyW,s:keys.KeyS,a:keys.KeyA,d:keys.KeyD,
   fly:ui.flight||keys.Space,brake:keys.ControlLeft||keys.ControlRight||keys.KeyB,
   fire:ui.slot?alt:fire,alt:ui.slot?fire:alt,mine:keys.KeyM,...aim}})
  if(n!==generation)return
  let first=!state
  state=next;p=state.players.find(q=>q.id===session.id)
  if(first)document.querySelector('canvas').focus()
  if(first&&session.id===state.host){menu(true);$('bots').value=3}
  setTimeout(()=>poll(n),32)
 }catch(e){if(n===generation)disconnect(e)}
}
$('join').onsubmit=async e=>{
 e.preventDefault();$('enter').disabled=true
 try{
  session=await post('join',{account,item:$('item').selectedIndex,name:$('pilot').value,frame:$('frame').selectedIndex,primary:$('primary').selectedIndex,secondary:$('secondary').selectedIndex,kit:$('kit').selectedIndex,armor:$('armor').selectedIndex})
  $('home').hidden=true;ui.slot=0;poll(++generation)
 }catch(e){disconnect(e)}finally{$('enter').disabled=false}
}
$('menu').onsubmit=async e=>{
 e.preventDefault()
 try{await post('setup',{career:$('rules').selectedIndex===1,mode:$('mode').selectedIndex,map:$('map').selectedIndex,bots:+$('bots').value,limit:+$('limit').value});menu(false)}catch(e){disconnect(e)}
}
$('back').onclick=()=>menu(false)
$('exit').onclick=async()=>{try{await post('leave')}finally{disconnect({message:''})}}
onpagehide=()=>{if(session)fetch('/leave',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(session)})}
onkeydown=e=>{
 if(!p)return
 let k=e.code
 if(k==='Escape'&&!e.repeat){menu($('menu').hidden);return}
 if(!$('menu').hidden)return
 if(['Tab','Space','KeyW','KeyA','KeyS','KeyD','KeyE','KeyM','KeyB'].includes(k))e.preventDefault()
 if(e.repeat)return
 keys[k]=true
 if(!p.hook&&(k==='Digit1'||k==='Digit2'))ui.slot=+k.at(-1)-1
 if(k==='Tab')ui.tab=true
 if(k.startsWith('Shift')||k==='Space'){
  let key=k==='Space'?'flight':'zoom'
  if(ui[key]){ui[key]=false;last[key]=0}
  else if(last[key]&&e.timeStamp-last[key]<320){ui[key]=true;last[key]=0}
  else last[key]=e.timeStamp
 }
}
onkeyup=e=>{keys[e.code]=false;if(e.code==='Tab')ui.tab=false}
onblur=clear
onmousemove=e=>{ui.x=e.clientX;ui.y=e.clientY}
onmousedown=e=>{if(p&&$('menu').hidden&&e.button===0)keys.Mouse=click=true}
onmouseup=()=>keys.Mouse=false
onresize=()=>{if(!p)render(null,null,ui)}
function draw(){
 if(p){
  ui.scope=ui.zoom||keys.ShiftLeft||keys.ShiftRight
  aim=render(state,p,ui)
 }
 requestAnimationFrame(draw)
}
render(null,null,ui);draw()

