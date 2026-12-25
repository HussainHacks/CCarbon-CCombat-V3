import {base,drive,layout,terrain,inside,clips,angle,dist,clamp,sin,cos,hypot,atan2,abs,min,max,bounds,ceiling,water} from './expanded/arena.mjs'
import {primary,secondary,items,maps,licensed,blocked,separate,surface,obstruction} from './expanded/arena.mjs'
const dt=1/40
const pick=(n,m)=>Number.isInteger(n)&&n>=0&&n<m?n:0
const heading=(a,b)=>atan2(b.x-a.x,b.z-a.z)
const pitch=(a,b)=>atan2(b.y-a.y,hypot(b.x-a.x,b.z-a.z))
export class Match{
 constructor(reward=()=>{}){
  this.navigation=new WeakMap()
  this.reward=reward;this.career=false;this.loadouts=new Map()
  this.players=[];this.seq=0;this.mode=0;this.map=0;this.limit=10;this.host=0;this.round=0
  this.reset()
 }
 reset(){
  this.blocks=layout(this.map);this.time=300;this.scores=[0,0,0];this.shots=[];this.effects=[]
  this.feed=[];this.flags=[null,0,0];this.drops=[null,null,null];this.first=true;this.end=0;this.round++
  this.pads=(this.map===6?[[0,140],[0,-140],[140,0],[-140,0],[176,176],[-176,-176],[176,-176],[-176,176],[64,196],[-64,-196],[-64,196],[64,-196]]:this.map===5?[[-120,0],[120,0],[0,140],[0,-140],[-200,-200],[200,200],[64,64],[-64,-64],[64,-64],[-64,64],[0,228],[0,-228]]:[[-60,0],[60,0],[0,70],[0,-70],[-100,-100],[100,100]]).map(([x,z],i)=>({x,z,y:terrain(this.map,x,z)+1,boost:i===2||i===3,wait:0}))
  this.players.forEach((p,i)=>{
   Object.assign(p,{team:this.team?1+i%2:0,k:0,d:0,credits:0})
   this.equip(p);this.spawn(p)
  })
 }
 get team(){return this.mode===1||this.mode===2}
 configure(o){
  this.career=o.career===true
  this.mode=pick(o.mode,4);this.map=pick(o.map,maps.length);this.limit=[5,10,20].includes(o.limit)?o.limit:10
  for(let p of this.players)if(p.bot)this.loadouts.delete(p.id)
  this.players=this.players.filter(p=>!p.bot)
  for(let i=0;i<pick(o.bots,10)&&this.players.length<20;i++)this.add({name:['Ion','Echo','Hex','Rook','Jett','Pike','Lynx','Vex','Lux'][i],frame:i%3},true)
  this.reset()
 }
 equip(p){
  const {options,profile}=this.loadouts.get(p.id)
  let o=this.career&&!p.bot?licensed(options,profile):options
  Object.assign(p,{kit:pick(o.kit,4),armor:pick(o.armor,5),frame:pick(o.frame,3),item:pick(o.item,items.length),
   guns:[primary[pick(o.primary,primary.length)],secondary[pick(o.secondary,secondary.length)]],tiers:o.tiers||[0,0]})
 }
 add(o,bot=false,profile=null){
  if(this.players.length>=20)throw Error('Arena full')
  let id=++this.seq
  let p={id,bot,name:String(o.name||'Pilot').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,14)||'Pilot',
   team:this.team?(this.players.filter(q=>q.team===1).length>this.players.length/2?2:1):0,
   k:0,d:0,credits:0,u:{}}
  const {kit,armor,frame,item,primary,secondary}=o
  this.loadouts.set(id,{options:{kit,armor,frame,item,primary,secondary},profile})
  this.equip(p)
  if(!bot&&!this.host)this.host=id
  this.spawn(p);this.players.push(p);return p
 }
 remove(id){
  this.drop(id)
  this.loadouts.delete(id)
  this.players=this.players.filter(p=>p.id!==id)
  if(this.host===id)this.host=this.players.find(p=>!p.bot)?.id||0
  if(!this.host){this.players=[];this.loadouts.clear();this.reset()}
 }
 drop(id){
  let p=this.players.find(q=>q.id===id)
  for(let t of [1,2])if(this.flags[t]===id&&p){
   this.flags[t]=0
   this.drops[t]={x:p.x,z:p.z,y:surface(this.map,this.blocks,p.x,p.z)+1.7}
  }
  for(let q of this.players)if(q.hook?.target===id)q.hook=null
 }
 award(p,amount,event){
  if(this.mode===3)return
  let n=min(700-p.credits,Math.round(amount))
  p.credits+=n
  if(!p.bot)this.reward(p.id,n,event)
 }
 flagStep(p){
  const own=p.team,other=3-own
  const near=f=>f&&dist(p,f)<7&&obstruction(p,f,this.blocks)===1
  if(near(this.drops[own]))this.drops[own]=null
  if(!this.flags[other]&&near(this.drops[other]||base(other,this.map))){
   this.flags[other]=p.id;this.drops[other]=null;p.hook=null;p.charge=0
   this.shots=this.shots.filter(s=>s.owner!==p.id||s.g!==7)
  }
  if(this.flags[other]===p.id&&near(base(own,this.map))){
   this.scores[own]++;this.flags[other]=0;this.award(p,100,'captures')
  }
 }
 spawn(p){
  // Pick the clearest unoccupied lane, including the chase camera's footprint.
  let x,z,a,best=-Infinity
  for(let i=0;i<96;i++){
   let theta=p.team?(p.team===1?Math.PI:0)+(i%32-16)*.018:i*Math.PI/48
   let r=(this.map>=5?248:136)-(p.team?8*Math.floor(i/32):0)
   let cx=sin(theta)*r,cz=cos(theta)*r
   let score=Math.random()*3-(water(this.map,cx,cz)?400:0)
   for(let q of this.players)if(q!==p&&!q.dead)score-=max(0,16-hypot(cx-q.x,cz-q.z))*5
   for(let b of this.blocks)for(let n=-15;n<58;n+=5){
    if(inside(b,{x:cx-n*sin(theta),z:cz-n*cos(theta),y:0},4))score-=n<8?200:6
   }
   if(score>best){best=score;x=cx;z=cz;a=theta}
  }
  Object.assign(p,{x,z,y:terrain(this.map,x,z)+2,yaw:angle(a+Math.PI),v:0,vy:0,air:false,
   hook:null,charge:0,stun:0,barrier:0,ram:0,safe:0,max:[100,80,135][p.frame],hp:[100,80,135][p.frame],shield:2,dead:0,boost:0,streak:0,mult:1,
   ammo:p.guns.map(g=>clips[g]),cd:[0,0],mine:0,hit:0,hurt:0,assist:{},drone:0,lock:0})
  this.navigation.delete(p)
  p.fired=[0,0];p.life=(p.life||0)+1;p.bail=0
 }
 enemy(p,q){return p.id!==q.id&&!q.dead&&(!this.team||p.team!==q.team)}
 ai(p){
  let q=this.players.filter(q=>this.enemy(p,q)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  let thief=this.players.find(x=>x.id===this.flags[p.team])
  let heal=p.hp<p.max*.45&&this.flags[3-p.team]!==p.id?this.pads.filter(d=>!d.wait&&!d.boost).sort((a,b)=>dist(p,a)-dist(p,b))[0]:null
  let goal=heal||(this.mode===2?(this.flags[3-p.team]===p.id?base(p.team,this.map):this.drops[p.team]||thief||this.drops[3-p.team]||base(3-p.team,this.map)):q)
  if(!goal)return {}
  let hit=ang=>this.blocks.some(b=>inside(b,{x:p.x+sin(ang)*10,y:p.y,z:p.z+cos(ang)*10},2.2))
  let a=angle(heading(p,goal)-p.yaw),r=dist(p,goal),wave=sin(this.time*1.8+p.id)
  // Detect lack of progress, including wheels spinning against another vehicle.
  let nav=this.navigation.get(p)
  if(!nav){nav={x:p.x,z:p.z,ticks:0,recover:0,sign:p.id%2?1:-1};this.navigation.set(p,nav)}
  if(++nav.ticks>=36){
   if(!nav.recover&&r>24&&hypot(p.x-nav.x,p.z-nav.z)<2.4){
    nav.recover=48;nav.sign=hit(p.yaw+.95)?-1:hit(p.yaw-.95)?1:-nav.sign
   }
   nav.x=p.x;nav.z=p.z;nav.ticks=0
  }
  if(nav.recover>0){
   const left=nav.recover--
   return {s:left>33,w:left<=26,d:left>18&&nav.sign===1,a:left>18&&nav.sign===-1,
    fly:p.y<36,yaw:q?heading(p,q):p.yaw,pitch:q?pitch(p,q):0}
  }
  let steer=a
  if(hit(p.yaw))steer=hit(p.yaw+.55)?-.9:.9
  let lead=q?dist(p,q)/140:0
  let aimAt=q?{x:q.x+sin(q.yaw)*q.v*lead,y:q.y+q.vy*lead*.4,z:q.z+cos(q.yaw)*q.v*lead}:null
  return {w:(r>24||this.mode===2||!!heal)&&abs(steer)<1.2,brake:abs(steer)>1.2&&!p.air,d:steer>.07,a:steer<-.07,s:r<14&&this.mode!==2&&!heal,
   fly:hit(p.yaw)&&p.y<ceiling(this.map)*.55||abs(p.v)<3&&r>30&&p.y<ceiling(this.map)*.5||goal.y>p.y+6,
   yaw:aimAt?heading(p,aimAt)+.05*wave:p.yaw,pitch:aimAt?pitch(p,aimAt):0,fire:q&&dist(p,q)<(this.map>=5?210:130)&&wave<.45,alt:q&&wave>.92}
 }
 damage(p,q,n){
  if(q.dead||q.shield>0)return
  q.safe=0;q.hook=null
  if(q.guns[1]===7){q.cd[1]=0;q.ammo[1]=1}
  n*=(q.kit===1?1.15:1)*[1,.65,.55,.9,.8][q.armor]*(q.barrier?.35:1)
  q.assist[p.id]=(q.assist[p.id]||0)+min(q.hp,n)
  q.hp=max(0,q.hp-n);p.hit=.16;q.hurt=.25
  if(q.hp)return
  this.effects.push({x:q.x,y:q.y,z:q.z,life:.65})
  q.dead=5;q.drone=0;this.drop(q.id)
  this.feed.unshift({text:p.name+'  ›  '+q.name,life:5});this.feed.length=Math.min(4,this.feed.length)
  if(this.mode===3)return
  q.d++;p.k++;p.streak++
  if(this.mode===1)this.scores[p.team]++
  for(let a of this.players){
   if(!q.assist[a.id])continue
   let kill=a===p
   this.award(a,35*(kill?a.mult:q.assist[a.id]/q.max),kill?'kills':null)
   a.mult=min(2,Math.round((a.mult+(kill?.3:.1))*10)/10)
  }
  if(this.first&&this.mode===1){this.award(p,100);this.first=false}
  if(p.streak===6)p.drone=12
 }
 fire(p,g,yaw,el,target=0){
  for(let i=0;i<(g===4?8:1);i++){
   let a=yaw+(g===4?(Math.random()-.5)*.22:0),b=el+(g===4?(Math.random()-.5)*.14:0)
   this.shots.push({x:p.x,y:p.y,z:p.z,a,b,g,owner:p.id,target,power:1+.05*(p.tiers[p.guns.indexOf(g)]||0),item:p.item,life:g===6?24:g===4?.45:g===10?.36:g===7?1:2.8})
  }
 }
 step(clockSeconds=dt){
  if(!this.host)return
  if(this.end){if((this.end-=clockSeconds)<=1e-8)this.reset();return}
  if(this.mode!==3)this.time=Math.max(0,this.time-clockSeconds)
  this.effects=this.effects.filter(e=>(e.life-=dt)>0)
  this.feed=this.feed.filter(e=>(e.life-=dt)>0)
  for(let pad of this.pads)pad.wait=max(0,pad.wait-dt)
  for(let p of this.players){
   if(p.dead){if((p.dead-=dt)<=0)this.spawn(p);continue}
   let u=p.bot?this.ai(p):p.u
   if(u.bail&&!p.bot){
    this.drop(p.id);p.hook=null;p.dead=4;p.bail=1;p.u={};p.drone=0
    if(this.mode!==3)p.d++
    this.feed.unshift({text:p.name+'  •  bailed out',life:4})
    this.shots=this.shots.filter(s=>s.owner!==p.id||s.g!==7)
    continue
   }
   for(let k of ['shield','hit','hurt','mine','boost','drone','stun','barrier','ram'])p[k]=max(0,p[k]-dt)
   if(p.stun)u={brake:true}
   p.safe+=dt
   if(p.armor===1&&p.safe>5)p.hp=min(p.max,p.hp+p.max*.01*dt)
   drive(p,u,this.map,this.blocks,dt)
   if(p.hook){
    let anchor=p.hook.target?this.players.find(q=>q.id===p.hook.target):p.hook
    if(!anchor||u.release||dist(p,anchor)<4||p.stun)p.hook=null
    else{
     let k=dt*46/dist(p,anchor)
     let to={x:p.x+(anchor.x-p.x)*k,z:p.z+(anchor.z-p.z)*k,y:p.y+(anchor.y-p.y)*k}
     if(abs(to.x)>bounds(this.map)||abs(to.z)>bounds(this.map)||this.blocks.some(b=>blocked({...to,kit:p.kit},b)))p.hook=null
     else{Object.assign(p,to);p.y=clamp(p.y,terrain(this.map,p.x,p.z)+1.2,ceiling(this.map));p.vy=0}
    }
   }
   for(let pad of this.pads)if(!pad.wait&&dist(p,pad)<6){
    if(pad.boost)p.boost=3
    else if(p.hp<p.max)p.hp=Math.ceil((p.hp+p.max)/2)
    else continue
    pad.wait=9
   }
   if(this.mode===2)this.flagStep(p)
   if(this.flags.includes(p.id)||p.hook||p.stun){p.lock=0;continue}
   let a=Number.isFinite(u.yaw)?angle(u.yaw):p.yaw,b=Number.isFinite(u.pitch)?clamp(u.pitch,-1.5,1.5):0
   p.az=Math.round(a*100)/100;p.el=Math.round(b*100)/100
   let foes=this.players.filter(q=>this.enemy(p,q)).sort((x,y)=>dist(p,x)-dist(p,y))
   if(p.kit===3&&!p.ram&&p.v>12&&foes[0]&&dist(p,foes[0])<7.6&&abs(angle(heading(p,foes[0])-p.yaw))<.8){
    this.damage(p,foes[0],p.v*1.6);p.ram=1
   }
   if(this.shots.some(s=>s.owner===p.id&&s.g===7))continue
   p.lock=p.guns.includes(3)?foes.find(q=>abs(angle(heading(p,q)-a))<.105&&abs(pitch(p,q)-b)<.105&&obstruction(p,q,this.blocks)===1)?.id||0:0
   if(p.drone>0&&foes.length&&Math.floor(p.drone*3)!==Math.floor((p.drone+dt)*3))this.fire(p,0,heading(p,foes[0]),pitch(p,foes[0]))
   for(let i of [0,1]){
    let g=p.guns[i]
    p.cd[i]=max(0,p.cd[i]-dt)
    if(p.cd[i])continue
    if(!p.ammo[i])p.ammo[i]=clips[g]
    if(!(i?u.alt:u.fire)){if(g===11)p.charge=0;continue}
    if(g===11&&(p.charge+=dt)<1.1)continue
    p.charge=0
    this.fire(p,g,a,b,g===3?p.lock:0)
    p.fired[i]++
    p.cd[i]=--p.ammo[i]?[.16,.82,.065,.9,.58,1.1,0,0,.85,.62,.05,1][g]:2
    p.shield=0
   }
   if(u.mine&&!p.mine&&(!p.air||[2,3].includes(p.item))){
    p.mine=8
    if(p.item===2)p.boost=3
    else if(p.item===3)p.barrier=4
    else this.fire(p,6,0,0)
   }
  }
  separate(this.players,this.blocks,this.map)
  this.shots=this.shots.filter(s=>{
   let p=this.players.find(x=>x.id===s.owner)
   if(!p||(s.life-=dt)<=0)return false
   let q=this.players.find(x=>x.id===s.target&&!x.dead)
   if(q){
    s.a+=clamp(angle(heading(s,q)-s.a),-.085,.085)
    s.b+=clamp(pitch(s,q)-s.b,-.085,.085)
   }
   if(s.g===7&&(p.dead||p.ammo[1]||p.hook))return false
   if(s.g===8||s.g===9)s.b-=dt*.42
   let speed=[145,86,195,74,150,400,0,120,75,82,79,460][s.g]
   for(let j=0;j<5;j++){
    let d=speed*dt/5
    s.x+=sin(s.a)*cos(s.b)*d;s.z+=cos(s.a)*cos(s.b)*d;s.y+=sin(s.b)*d
    if(abs(s.x)>bounds(this.map)+15||abs(s.z)>bounds(this.map)+15||s.y>ceiling(this.map)+40)return false
    let hit=this.players.find(x=>this.enemy(p,x)&&dist(s,x)<(s.g===6?5:2.5))
    if(hit||s.y<terrain(this.map,s.x,s.z)||this.blocks.some(b=>inside(b,s))){
     if(s.g===7){
      p.hook={x:s.x,y:s.y,z:s.z,target:hit?.id||0}
      return false
     }
     let splash=[1,3,6,8,9].includes(s.g)
     if(splash)this.effects.push({x:s.x,y:s.y,z:s.z,life:.5})
     for(let x of this.players)if(this.enemy(p,x)&&(hit===x||splash&&dist(x,s)<12)){
      if(s.g===8||s.g===6&&s.item===1){if(!x.shield)x.stun=(x.armor===4?.35:1.4)*s.power;continue}
      if(s.g===6&&s.item===4&&x.armor!==4){x.vy=30;x.v=-35}
      this.damage(p,x,[13,48,6,35,8,65,68,0,0,52,5,115][s.g]*s.power*(hit===x?1:1-dist(x,s)/12))
     }
     return false
    }
    if(!speed)break
   }
   return true
  })
  if(this.mode!==3&&(this.time<=1e-8||(this.team?max(...this.scores):max(...this.players.map(p=>p.k)))>=this.limit)){
   this.end=8
   for(let p of this.players){
    let win=this.team?this.scores[p.team]>this.scores[3-p.team]:this.players.every(q=>p===q||p.k>q.k)
    if(win)this.award(p,30,'wins')
    if(this.mode===1&&p.k&&p===this.players.filter(q=>q.team===p.team).sort((a,b)=>b.k-a.k)[0])this.award(p,50)
   }
  }
 }
 snapshot(){
  let {mode,map,limit,round,host,players,time,end,pads,shots,effects,flags,scores}=this
  return {mode,map,limit,round,host,feed:this.feed,career:this.career,drops:this.drops,players:players.map(({u,assist,...p})=>p),time,end,pads,shots,effects,flags,scores}
 }
}



