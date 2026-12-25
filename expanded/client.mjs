import {render} from './render.mjs'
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
 keys={};last={};ui.zoom=ui.flight=ui.scope=ui.tab=click=altClick=mineClick=false
}
function menu(show){
 clear();$('menu').hidden=!show
 if(!show){document.querySelector('canvas').focus();return}
 let host=session.id===state.host
 $('settings').hidden=!host
 $('menuTitle').textContent=host?'Match settings':'Match menu'
 $('role').textContent=host?'Host • '+state.players.length+(state.players.length===1?' pilot':' pilots'):'Pilot • host controls rounds'
 $('mode').selectedIndex=state.mode;$('map').selectedIndex=state.map
 $('bots').value=state.players.filter(p=>p.bot).length||0
 $('limit').value=state.limit
 $('rules').selectedIndex=state.career?1:0
}
function disconnect(e){
 silence()
 generation++;clear();session=p=state=null
 $('home').hidden=false;$('menu').hidden=true;$('error').textContent=e.message
 render(null,null,ui)
 garage()
}
async function poll(n){
 if(n!==generation)return
 try{
  let fire=click||keys.Mouse,alt=altClick||keys.KeyE,mine=mineClick||keys.KeyM
  click=altClick=mineClick=false
  let next=await post('play',{input:{release:keys.KeyR,w:keys.KeyW,s:keys.KeyS,a:keys.KeyA,d:keys.KeyD,
   fly:ui.flight||keys.Space,brake:keys.ControlLeft||keys.ControlRight||keys.KeyB,
   fire:ui.slot?alt:fire,alt:ui.slot?fire:alt,mine,...aim}})
  if(n!==generation)return
  let first=!state
  state=next;p=state.players.find(q=>q.id===session.id)
  mix(state,p)
  if(first)document.querySelector('canvas').focus()
  if(first&&session.id===state.host){menu(true);$('bots').value=3}
  setTimeout(()=>poll(n),32)
 }catch(e){if(n===generation)disconnect(e)}
}
$('join').onsubmit=async e=>{
 sound()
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
 if(k==='KeyE')altClick=true
 if(k==='KeyM')mineClick=true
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
onresize=()=>{if(!p)render(null,null,ui)}
let lastFrame=0,frames=0,startTime=0,cost=0
function draw(now=0){
 if(p){
  ui.scope=ui.zoom||keys.ShiftLeft||keys.ShiftRight
  let before=performance.now()
  let view=motion.sample(state,(now-lastFrame)/1000)
  aim=render(view,view.players.find(q=>q.id===p.id),ui)
  frames++;cost+=performance.now()-before
  if(now-startTime>=1000){
   ui.stats=Math.round(frames*1000/(now-startTime))+' FPS · '+(cost/frames).toFixed(1)+' ms draw'
   cost=frames=0;startTime=now
  }
 }
 lastFrame=now
 requestAnimationFrame(draw)
}
render(null,null,ui);draw()

