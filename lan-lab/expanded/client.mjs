import {adapt,preset} from './display.mjs'
import {render} from './render.mjs'
import {drawJoin} from './qr.mjs'
import {Motion} from './motion.mjs'
import {unlock,mix,volume,silence} from './sound.mjs'
const motion=new Motion()
import {maps,modes,catalog,items} from './arena.mjs'
const $=id=>document.getElementById(id)
let muted=false
function sound(){
 const v=muted?0:+$('volume').value
 volume(v)
 $('mute').textContent=v?'Mute':'Unmute'
 unlock(v).then(s=>{$('soundState').textContent=s==='running'?'Audio ready':'Click to enable'}).catch(()=>{$('soundState').textContent='Audio unavailable'})
}
$('mute').onclick=()=>{muted=!muted;if(!+$('volume').value){muted=false;$('volume').value=45}sound()}
$('volume').oninput=()=>{muted=false;sound()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
for(let [id,list] of [['mode',modes],['map',maps]])for(let s of list)$(id).add(new Option(s))
const ui={slot:0,x:innerWidth/2,y:innerHeight/2}
const hud=document.querySelector('canvas[aria-label="Arena"]')
let received=0,delay=0,bail=false
preset(ui)
$('quality').onchange=()=>{
 preset(ui,$('quality').value)
 if(!p)render(null,null,ui)
}
$('frame').onchange=()=>{ui.frame=$('frame').selectedIndex;if(!p)render(null,null,ui)}
$('address').onchange=()=>drawJoin($('invite'),$('address').value)
async function invite(){
 $('share').hidden=true
 try{
  const urls=await post('addresses')
  $('address').replaceChildren(...urls.map(url=>new Option(url)))
  if(urls.length){$('address').onchange();$('share').hidden=false}
 }catch{}
}
let session,state,p,keys={},last={},aim={},click=false,altClick=false,mineClick=false,generation=0
let account,profile
$('item').add(new Option(items[0]))
for(let entry of catalog){
 const select=$(entry.field)
 select.options[entry.index]=new Option(entry.name)
}
$('storeRow').after($('enter'))
function refreshShop(){
 const {balance,earned,kills,captures,wins,owned,levels}=profile
 $('garage').textContent='Garage · '+balance+' cr'
 $('bank').textContent='Garage  /  '+balance+' credits  •  Rank '+(1+Math.floor(earned/500))
 $('record').textContent=kills+' KOs  •  '+captures+' flags  •  '+wins+' wins  •  '+(500-earned%500)+' cr to next rank'
 $('stock').replaceChildren()
 for(let entry of catalog){
  let {id,name,field,index,price,tunable}=entry
  let has=owned.includes(id),tier=levels[id]||0,full=has&&(!tunable||tier>=3)
  let cost=has?150*(tier+1):price
  $(field).options[index].textContent=name+(has?' ✓'+(tier?' +'+tier*5+'%':''):'')
  let b=document.createElement('button')
  let left=document.createElement('span'),right=document.createElement('b')
  left.textContent=name+(tier?'  +'+tier*5+'%':'')
  right.textContent=full?'Owned':(has?'Upgrade +5% · ':'Buy · ')+cost
  b.append(left,right);b.disabled=full||balance<cost
  b.onclick=async()=>{
   b.disabled=true
   try{
    profile=await post('buy',{account,sku:id})
    $(field).selectedIndex=index
    $('notice').textContent=name+' equipped. Upgrades apply in Career rounds.'
    refreshShop()
   }catch(e){$('notice').textContent=e.message;b.disabled=false}
  }
  $('stock').append(b)
 }
}
async function garage(){
 try{
  const result=await post('garage',{account:localStorage.getItem('arenaAccount')})
  account=result.key;profile=result.profile
  localStorage.setItem('arenaAccount',account);refreshShop()
  $('status').textContent=(result.career?'Career · unowned gear defaults to starter gear':'Open equipment · first pilot hosts')
 }catch{ $('status').textContent='Guest session · career storage unavailable' }
}
$('done').onclick=()=>$('shop').close()
$('garage').onclick=async()=>{await garage();if(profile)$('shop').showModal()}
garage()
async function post(path,data={}){
 let r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...session,...data})})
 let body=await r.json()
 if(!r.ok)throw Error(body)
 return body
}
function clear(){
 keys={};last={};ui.zoom=ui.flight=ui.scope=ui.tab=click=altClick=mineClick=bail=false
}
function menu(show){
 clear();$('menu').hidden=!show
 if(!show){hud.focus();return}
 let host=session.id===state.host
 $('settings').hidden=!host
 $('menuTitle').textContent=host?'Match settings':'Match menu'
 if(host)invite()
 $('role').textContent=host?'Host • '+state.players.length+(state.players.length===1?' pilot':' pilots'):'Pilot • host controls rounds'
 $('mode').selectedIndex=state.mode;$('map').selectedIndex=state.map
 $('bots').value=state.players.filter(p=>p.bot).length||0
 $('limit').value=state.limit
 $('rules').selectedIndex=state.career?1:0
}
let socket,sendTimer,retryTimer
function disconnect(e){
 generation++;clearInterval(sendTimer);clearTimeout(retryTimer)
 socket?.close();socket=null
 silence()
 clear();session=p=state=null
 $('home').hidden=false;$('menu').hidden=true;$('error').textContent=e.message
 render(null,null,ui)
 garage()
}
function controls(){
 return {w:keys.KeyW,s:keys.KeyS,a:keys.KeyA,d:keys.KeyD,fly:keys.Space&&!ui.flight,hold:ui.flight,brake:keys.ControlLeft||keys.ControlRight||keys.KeyB}
}
function connect(n,attempt=0){
 if(n!==generation)return
 const ws=socket=new WebSocket('ws://'+location.host+'/stream')
 ws.binaryType='arraybuffer'
 const gzip=typeof DecompressionStream==='function'
 let lastPacket=performance.now()
 const timeout=setTimeout(()=>ws.close(),3500)
 function send(){
  if(!document.hidden&&performance.now()-lastPacket>4000)return ws.close()
  if(n!==generation||ws!==socket||ws.readyState!==1||ws.bufferedAmount>4096)return
  const fire=click||keys.Mouse,alt=altClick||keys.KeyE,mine=mineClick||keys.KeyM
  ws.send(JSON.stringify({gzip,key:session.key,sent:performance.now(),input:{
   ...controls(),release:keys.KeyR,bail,fire:ui.slot?alt:fire,alt:ui.slot?fire:alt,mine,...aim}}))
  click=altClick=mineClick=bail=false
 }
 ws.onopen=()=>{if(n!==generation)return ws.close();send();sendTimer=setInterval(send,25)}
 let decoding=false,queued
 ws.onmessage=async e=>{
  if(decoding){queued=e;return}
  decoding=true
  try{
   do{
    const data=e.data
    if(typeof data==='string')receive(JSON.parse(data))
    else{
     const header=new DataView(data)
     const stream=new Blob([new Uint8Array(data,16)]).stream().pipeThrough(new DecompressionStream('gzip'))
     const next=await new Response(stream).json()
     next.echo=header.getFloat64(0,true)
     const wallet=header.getFloat64(8,true);next.wallet=wallet<0?null:wallet
     receive(next)
    }
    e=queued;queued=null
   }while(e)
  }catch(err){console.error(err);ws.close()}finally{decoding=false}
 }
 function receive(next){
  if(n!==generation||ws!==socket)return
  lastPacket=performance.now();clearTimeout(timeout);attempt=0
  received=performance.now();delay=Math.min(.06,Math.max(0,(received-next.echo)*.0005))
  next.shots=next.traces.map(([x,y,z,g,owner,life,a,b])=>({x,y,z,g,owner,life,a,b}))
  if(state&&state.round!==next.round)clear()
  const first=!state
  state=next;p=state.players.find(q=>q.id===session.id)
  mix(state,p)
  if(p.dead)ui.flight=false
  if(first)hud.focus()
  if(first&&session.id===state.host){menu(true);$('bots').value=3}
 }
 ws.onclose=()=>{
  clearTimeout(timeout)
  if(n!==generation||ws!==socket)return
  clearInterval(sendTimer);silence();clear()
  if(attempt>=4)return disconnect(Error('Lost connection. Enter again.'))
  retryTimer=setTimeout(()=>connect(n,attempt+1),250*(attempt+1))
 }
}
$('join').onsubmit=async e=>{
 sound()
 e.preventDefault();$('enter').disabled=true
 try{
  session=await post('join',{account,item:$('item').selectedIndex,name:$('pilot').value,frame:$('frame').selectedIndex,primary:$('primary').selectedIndex,secondary:$('secondary').selectedIndex,kit:$('kit').selectedIndex,armor:$('armor').selectedIndex})
  startTime=frames=cost=0;$('home').hidden=true;ui.slot=0;connect(++generation)
 }catch(e){disconnect(e)}finally{$('enter').disabled=false}
}
$('menu').onsubmit=async e=>{
 e.preventDefault()
 try{await post('setup',{career:$('rules').selectedIndex===1,mode:$('mode').selectedIndex,map:$('map').selectedIndex,bots:+$('bots').value,limit:+$('limit').value});menu(false)}catch(e){disconnect(e)}
}
$('back').onclick=()=>menu(false)
$('exit').onclick=()=>{post('leave').catch(()=>{});disconnect({message:''})}
onpagehide=()=>{if(session)fetch('/leave',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(session)})}
onkeydown=e=>{
 if(!p)return
 let k=e.code
 if(k==='Escape'&&!e.repeat){menu($('menu').hidden);return}
 if(!$('menu').hidden)return
 if(['Tab','Space','KeyW','KeyA','KeyS','KeyD','KeyE','KeyM','KeyB'].includes(k))e.preventDefault()
 if(e.repeat)return
 keys[k]=true
 if(k==='KeyE')altClick=true
 if(k==='KeyM')mineClick=true
 if(k==='KeyG'&&!p.dead)bail=true
 if(!p.hook&&!state.shots.some(s=>s.owner===p.id&&s.g===7)&&(k==='Digit1'||k==='Digit2'))ui.slot=+k.at(-1)-1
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
onmousedown=e=>{if(p&&$('menu').hidden&&e.target.tagName==='CANVAS'&&e.button===0)keys.Mouse=click=true}
onmouseup=()=>keys.Mouse=false
onresize=()=>{ui.x=innerWidth/2;ui.y=innerHeight/2;if(!p)render(null,null,ui)}
let lastFrame=0,frames=0,startTime=0,cost=0
function draw(now=0){
 if(p){
  ui.scope=ui.zoom||keys.ShiftLeft||keys.ShiftRight
  let before=performance.now()
  let view=motion.sample(state,(now-lastFrame)/1000,p.id,controls(),(before-received)/1000+delay)
  aim=render(view,view.players.find(q=>q.id===p.id),ui)
  frames++;cost+=performance.now()-before
  if(!startTime){startTime=now;frames=cost=0}
  if(now-startTime>=1000){
   if(!document.hidden&&now-startTime<1500)adapt(ui,frames*1000/(now-startTime))
   ui.mode=(socket?.readyState===1?'WS':'Retry')+' · '+(ui.backend||'Canvas')+' · '+['Low','Med','High'][ui.quality]+' '+Math.round(ui.scale*100)+'%'
   ui.stats=Math.round(frames*1000/(now-startTime))+' FPS · '+(cost/frames).toFixed(1)+' ms · '+ui.mode
   cost=frames=0;startTime=now
  }
 }
 lastFrame=now
 requestAnimationFrame(draw)
}
render(null,null,ui);draw()

