import {sin,cos,atan2,hypot,terrain,layout,base,dist,clamp,modes,maps,guns,water,items} from './arena.mjs'
import {obstruction} from './arena.mjs'
import {initGPU} from './gpu.mjs'
const c=document.querySelector('canvas'),g=c.getContext('2d')
let gpu,kind=0
try{gpu=initGPU(c)}catch(error){console.error(error)}
const colors=['#ff6925','#ff424c','#34bcff']
let W,H,X,Y,F,C,S,eye,faces=[]
function project(x,y,z){
 let dx=x-eye.x,dz=z-eye.z,d=dx*S+dz*C
 return [X+(dx*C-dz*S)*F/d,Y-(y-eye.y)*F/d,d]
}
function polygon(pts,color){
 g.beginPath()
 for(let p of pts)g.lineTo(p[0],p[1])
 g.closePath();g.fillStyle=color;g.fill();g.strokeStyle=color;g.lineWidth=.6;g.stroke()
}
function face(v,color,bias=0){
 if(gpu){gpu.face(v,color,kind);return}
 let pts=[]
 for(let i=0;i<v.length;i++){
  let a=v[i],b=v[(i+1)%v.length],d=project(...a)[2],e=project(...b)[2]
  if(d>=.5)pts.push(project(...a))
  if((d>=.5)!==(e>=.5))pts.push(project(...a.map((n,j)=>n+(b[j]-n)*(.5-d)/(e-d))))
 }
 if(pts.length<3||pts.every(p=>p[0]<0)||pts.every(p=>p[0]>W)||pts.every(p=>p[1]>H)||pts.every(p=>p[1]<0))return
 faces.push([pts.reduce((s,p)=>s+p[2],0)/pts.length+bias,pts,color])
}
function local(o,x,y,z){
 let a=o.yaw||0,b=o.pitch||0,r=o.roll||0
 let u=x*cos(r)-y*sin(r),v=x*sin(r)+y*cos(r),w=z*cos(b)-v*sin(b)
 return [o.x+u*cos(a)+w*sin(a),o.y+v*cos(b)+z*sin(b),o.z+w*cos(a)-u*sin(a)]
}
function wheel(o,i,j){
 let a=j>0?o.steer||0:0
 function rim(k,r,t){
  let z=sin(t)*r
  return local(o,1.42*i+i*k*cos(a)+z*sin(a),-.5+cos(t)*r,1.64*j+z*cos(a)-i*k*sin(a))
 }
 let plate=[]
 for(let n=0;n<12;n++){
  let t=n*Math.PI/6+(o.rpm||0),e=t+Math.PI/6
  plate.push(rim(.39,.68,t))
  face([rim(.38,.68,t),rim(.38,.68,e),rim(-.32,.68,e),rim(-.32,.68,t)],n%2?'#101c25':'#1c2934')
  face([rim(.41,.44,t),rim(.41,.44,e),rim(.41,.13,e),rim(.41,.13,t)],n%2?'#8395a2':'#324256',-.14)
 }
 face(plate,'#0c1620')
}
function box(o,x,y,z,w,h,d,color,side='#334556',top='#58707b',taper=1){
 let ring=(dy,k)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>local(o,x+w*i*k,y+dy,z+d*j*k))
 let a=ring(0,1),b=ring(h,taper)
 for(let i=0;i<4;i++){
  let j=(i+1)%4
  face([a[i],a[j],b[j],b[i]],i%2?side:color)
 }
 face(b,top,-.03);face(a,side)
}
function car(o,color,map){
 kind=4
 let floor=terrain(map,o.x,o.z)
 face([[-2,-3],[2,-3],[2,3],[-2,3]].map(([x,z])=>{let v=local(o,x,0,z);v[1]=floor+.08;return v}),'#10212c99',1)
 box(o,0,-.66,0,1.48,.66,2.64,'#162435','#25303b','#192233')
 box(o,0,-.22,0,1.5,.64,2.54,color,color,color,.9)
 box(o,0,.4,.05,1.24,.74,1.55,'#122536','#203951','#88c5d7',.65)
 box(o,0,1.12,.05,.84,.09,1.04,color,color,color)
 for(let i of [-1,1]){
  for(let j of [-1,1]){
   if(hypot(o.x-eye.x,o.z-eye.z)<42)wheel(o,i,j)
   else box(o,i*1.39,-1,j*1.65,.39,1.18,.66,'#121a23','#0a101a','#293444',.88)
   box(o,i*1.42,.14,j*1.65,.42,.26,.85,color,color,color,.8)
   if(o.air){
    let len=(o.boost?3.2:1.5)+.33*sin(performance.now()*.039+i+j)
    for(let k of [-1,1])face([local(o,i*1.34-.28,-.92,j*1.65+k*.2),local(o,i*1.34+.28,-.92,j*1.65+k*.2),local(o,i*1.34,-1-len,j*1.65-len*.7)],k>0?'#46dcffaa':'#d1ffff')
   }
  }
  box(o,i*.91,.01,-2.61,.41,.16,.09,'#ff335b','#ff5335','#fff7c2')
  box(o,i*.91,.01,2.61,.41,.16,.09,'#fff7c2','#cefaff','#fff7c2')
  box(o,i*.6,-.57,-2.68,.25,.25,.08,'#83ffff','#5293cd','#cefaff')
  if(o.air||o.boost)face([local(o,i*.6-.24,-.5,-2.78),local(o,i*.6+.24,-.5,-2.78),local(o,i*.6,-.63,-3.4-(o.boost?2:.6)-.24*sin(performance.now()*.05))],'#5feaffbb',-.25)
  box(o,i*1.08,.32,-2.06,.07,.46,.18,'#142031')
  box(o,i*.34,.43,1.99,.11,.04,.54,'#152433','#152433','#152433')
 }
 box(o,0,.76,-2.1,1.68,.12,.28,'#122136','#233342','#465668')
 box(o,0,1.21,.16,.46,.29,.51,'#2a3c51','#223245','#668197',.76)
 box(o,0,1.31,1.1-(o.kick||0)*.36,.13,.14,.73,'#182030','#172f3a','#95aeb7')
 if(o.kick>.4){kind=9;box(o,0,1.32,2,.19,.37,.48,'#ff9e2e','#ffcc6a','#fff7c2')}
 kind=4
 if(o.kit===3)box(o,0,0,2.75,1.9,.16,.32,'#9effff','#6cf','#eaffff')
}
function dot(x,y,r,color){
 g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()
}
function label(s,x,y,n=14,col='white',align='center'){
 g.font='bold '+n+'px monospace';g.fillStyle=col;g.textAlign=align;g.shadowColor='#00111d';g.shadowBlur=5;g.fillText(s,x,y);g.shadowBlur=0
}
function rect(x,y,w,h,col='#071827dc'){g.fillStyle=col;g.fillRect(x,y,w,h)}
function palm(x,z,h){
 let o={x,z,y:terrain(0,x,z)}
 box(o,0,0,0,.52,h,.52,'#864928','#633323','#926039',.6)
 for(let i=0;i<7;i++){
  o.yaw=i*6.283/7
  face([[0,h,0],[-1.5,h+1,3],[0,h-1,6],[1.5,h+.9,3]].map(v=>local(o,...v)),i%2?'#1b7252':'#309254')
 }
}
function sky(map){
 let grad=g.createLinearGradient(0,0,0,Y)
 grad.addColorStop(0,['#236298','#456397','#642d60'][map]);grad.addColorStop(.68,'#79c4d8');grad.addColorStop(1,'#ffdda0')
 rect(0,0,W,H,grad);dot(.76*W,.54*Y,Y*.23,'#fff4c4')
 for(let j=0;j<2;j++){
  let pts=[[0,Y+3]]
  for(let x=0;x<=W+50;x+=45)pts.push([x,Y-Y*(.12+.09*sin(x*.015+j)+.06*cos(x*.057+j))*(1.4-j*.63)])
  polygon([...pts,[W,Y+3]],j?'#427687':'#7297a4')
 }
 rect(0,Y,W,H,'#188ba3')
 for(let i=0;i<65;i++)rect((i*173)%W,Y+3+i*i*.045,15+i,1,'#86e7df70')
}
export function render(state,p,ui){
 if(c.width!==innerWidth||c.height!==innerHeight){c.width=innerWidth;c.height=innerHeight}
 W=c.width;H=c.height
 let demo=!p,map=state?.map||0
 if(demo)p={x:0,y:1.2,z:0,yaw:-.84,team:0}
 let a=demo?0:p.yaw
 C=cos(a);S=sin(a);X=W*(demo?.71:.5);Y=H*(demo?.39:ui.scope?.46:.31)
 F=demo?Math.min(W*.6,H*.96):minFocal()*(ui.scope?1.9:1)
 function minFocal(){return Math.min(W*.72,H*1.15)}
 let gap=demo?9:ui.scope?2:15
 if(!demo&&!ui.scope){
  let tilt=clamp((p.y-terrain(map,p.x,p.z)-2)/46,0,1)
  Y-=H*.27*tilt
  gap-=tilt*.45
 }
 eye={x:p.x-gap*S,y:p.y+(demo?2.25:ui.scope?1:5.5+clamp((p.y-terrain(map,p.x,p.z)-2)/46,0,1)*2.2),z:p.z-gap*C}
 const blocks=layout(map)
 let closeView=false
 if(!demo){
  const hit=obstruction(p,eye,blocks)
  if(hit<1){
   const ratio=Math.max(.05,hit-.05)
   gap*=ratio
   for(let k of ['x','y','z'])eye[k]=p[k]+(eye[k]-p[k])*ratio
   closeView=gap<9
  }
 }
 if(gpu)g.clearRect(0,0,W,H)
 else sky(map%3)
 faces=[]
 function flush(){faces.sort((a,b)=>b[0]-a[0]);for(let [,v,col]of faces)polygon(v,col);faces=[]}
 if(!gpu?.useStatic(map+':'+demo+':'+ui.quality)){
 let pal=[['#55865e','#609363','#6e9a62'],['#8ab6c6','#9bc6d5','#b0d1db'],['#a45e47','#b9704e','#cd8459']][map]
 let grid=[]
 const step=gpu&&!demo&&ui.quality!==0?5:10
 for(let x=-150;x<=150;x+=step){
  let row=[]
  for(let z=-150;z<=150;z+=step)row.push([x,demo?0:terrain(map,x,z),z])
  grid.push(row)
 }
 for(let i=0;i<grid.length-1;i++)for(let j=0;j<grid.length-1;j++){
  let v=[grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]]
  let wet=water(map,v[0][0]+step/2,v[0][2]+step/2)
  kind=wet?2:1
  if(map===3&&gpu)v=v.map(([x,y,z])=>[x,wet?0:2,z])
  face(v,demo?((i+j)%2?'#31495a':'#344d5c'):wet?((i+j)%2?'#217d9e':'#2084a4'):(pal||['#a25d45','#bc744e','#cc8959'])[(i*7+j*17+i*j)%3])
 }
 flush()
 if(demo){
  for(let i=-5;i<6;i++)box(p,0,-1.19,i*6,35,.01,.035,'#fff','#fff','#86abbb')
  for(let x of [-3,3])box(p,x,-1.18,0,.09,.01,28,'#fc7','#fc7','#ff7936')
  flush()
 }
 kind=3
 for(let b of blocks){
  let o={...b,y:-1}
  box(o,0,0,0,b.w,b.h+1,b.d,'#365064','#24394f','#82a1a8')
  box(o,0,b.h-.8,0,b.w+.1,.55,b.d+.1,'#ffb341','#ff7929','#e6bb70')
 }
 if(!demo){
  kind=8
  if(gpu)for(let i=0;i<42;i++){
   const a=i*2.39996,o={x:Math.sin(a)*226,z:Math.cos(a)*226,y:-7,yaw:a}
   box(o,0,0,0,22,18+11*Math.sin(8*a),23,'#93634b','#785448','#bc9474',.29)
  }
  kind=0
  if(!map)for(let s of [-1,1])for(let t of [-1,1]){
   palm(136*s,89*t,10);palm(143*s,82*t,14);palm(72*s,137*t,13)
  }
 }
 gpu?.commitStatic()
 }
 if(!demo){
  kind=0
  for(let pad of state.pads)if(!pad.wait){
   let col=pad.boost?'#ffbf3e':'#5dffd0'
   box(pad,0,-1,0,3,.35,3,col,col,col)
   for(let i of [-1,1])box(pad,0,i===1?1:2,0,i===1?.35:1.3,i===1?2.6:.65,.3,col,col,col)
  }
  if(state.mode===2)for(let t of [1,2]){
   let o=state.players.find(x=>x.id===state.flags[t])||state.drops[t]||base(t)
   box(o,0,0,0,.12,8,.12,'white');box(o,1.6,6,0,1.6,2,.1,colors[t],colors[t],colors[t])
  }
  for(let q of state.players)if(!q.dead&&q!==p)car(q,colors[q.team]||'#eb405f',map)
 }
 flush()
 if(!p.dead&&!ui.scope&&!closeView){car(p,colors[p.team],map);flush()}
 if(gpu){
  kind=9
  for(let s of [...state?.shots||[],...state?.effects||[]]){
   let r=s.g===undefined?(1-s.life)*3:s.g===6?.58:.16
   if(s.g===undefined){
    let phase=1-s.life/.65
    for(let j=0;j<18;j++){
     let d=phase*(2+j%6),size=.1+s.life*(j%4===0?2.6:.9)
     kind=j%4===0?8:9
     let col=kind===8?'#41363a':j%3?'#ff6b21':'#ffe895'
     box(s,d*sin(j*2.4),d*cos(j*1.38)+phase*2,d*cos(j*2.4),size,size*1.8,size,col,col,col,.42)
    }
    kind=9;continue
   }
   if(s.g===6){
    kind=5;box(s,0,-1.15,0,.88,.56,.88,'#243543','#292735','#394755',.7)
    kind=9
   }
   let col=s.g===6?(sin((ui.stamp??performance.now())*.012)>0?'#ff2233':'#501015'):s.g===0?'#68eeff':'#ffab32'
   box(s,0,-r,0,r,2*r,r,col,col,col,.68)
  }
  gpu.draw({W,H,F,X,Y,C,S,eye,ui,cars:demo?[p]:state.players.filter(q=>!q.dead),blocks,map})
 }
 if(demo)return
 for(let q of state.players)if(q.hook){
  let to=state.players.find(x=>x.id===q.hook.target)||q.hook
  let u=project(q.x,q.y+1.5,q.z),v=project(to.x,to.y,to.z)
  if(u[2]>0&&v[2]>0){g.strokeStyle='#8dffed';g.lineWidth=3;g.beginPath();g.moveTo(u[0],u[1]);g.lineTo(v[0],v[1]);g.stroke()}
 }
 for(let s of [...state.shots,...state.effects]){
  if(gpu||obstruction(eye,s,blocks)<1)continue
  let [x,y,d]=project(s.x,s.y,s.z)
  if(d<1)continue
  let r=clamp(F/d*(s.g===undefined?(1-s.life)*7:s.g===6?1:.23),2,180)
  dot(x,y,r*1.6,'#ff803880');dot(x,y,r,s.g===0?'#61faff':s.g===6?'#ff2354':'#fff0a1')
  if(s.g===undefined)for(let i=0;i<15;i++){
   let t=1-s.life/.65,l=2*r
   dot(x+l*sin(i*5.4),y+l*cos(i*5.4)-t*r,Math.max(1,r*.24),i%3?'#ffad49ba':'#34394088')
  }
 }
 let mx=ui.x,my=ui.y,best=40
 let dx=(mx-X)/F,dy=(Y-my)/F
 let range=dy<-.01?clamp((eye.y-terrain(map,p.x,p.z)-1.2)/(-dy),gap+3,170):125
 let aim={yaw:a+atan2(dx*range,range-gap),pitch:atan2(dy*range+eye.y-p.y,hypot(dx*range,range-gap))}
 for(let q of state.players){
  if(q===p||q.dead||obstruction(eye,q,blocks)<1||obstruction(p,q,blocks)<1)continue
  let [x,y,d]=project(q.x,q.y,q.z)
  if(d<1)continue
  let ally=p.team&&p.team===q.team
  let h=y-20-F*1.5/d
  label(q.name,x,h,13,ally?'#84fbff':'#fff')
  rect(x-24,h+5,48,4);rect(x-24,h+5,48*q.hp/q.max,4,ally?'#55ffff':'#ff4752')
  let r=hypot(mx-x,my-y)
  if(!ally&&r<best){
   best=r;aim={yaw:atan2(q.x-p.x,q.z-p.z),pitch:atan2(q.y-p.y,hypot(q.x-p.x,q.z-p.z))}
  }
 }
 const col=p.lock?'#ff163c':p.hit?'#ffbc36':'white'
 g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.arc(mx,my,12,0,7);g.stroke();dot(mx,my,2,col)
 if(p.lock)label('LOCK',mx,my-19,14,col)
 const mid=W/2,t=Math.max(0,Math.ceil(state.time))
 rect(mid-126,0,252,69)
 label(state.mode===3?'FREEPLAY':Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),mid,31,25)
 label(p.team?'RED '+state.scores[1]+'  '+(state.mode===2?'CTF':'TDM')+'  BLUE '+state.scores[2]:state.mode===3?'UNTIMED':modes[state.mode]+'  /  '+p.k+' KOs',mid,54,14,'#82ffdc')
 label(maps[map].toUpperCase(),20,29,16,'white','left')
 label('ESC  MENU    TAB  SCORES',20,50,12,'white','left')
 label((state.career?'CAREER':'OPEN')+'  •  '+(state.wallet??0)+' cr',20,70,12,'#adffdf','left')
 label(ui.stats||'',W-16,22,12,'white','right')
 for(let [index,event] of (state.feed||[]).slice(0,4).entries())label(event.text,W-20,98+index*21,14,'#ffe0a3','right')
 label(p.hook?'TETHER • R RELEASE':p.stun?'SYSTEMS DISABLED':p.charge?'CHARGE '+Math.round(p.charge/1.1*100)+'%':p.barrier?'BARRIER':state.mode===2?(state.flags.includes(p.id)?'WEAPONS LOCKED':state.drops[p.team]?'RECOVER YOUR FLAG':state.flags[p.team]?'STOP THE CARRIER':'STEAL THE ENEMY FLAG'):'',mid,116)
 let rx=W-95,ry=H-95
 dot(rx,ry,78,'#061523ce');g.strokeStyle='#b4efeb';g.beginPath();g.arc(rx,ry,78,0,7);g.stroke()
 function radar(q,color,r){
  let x=q.x-p.x,z=q.z-p.z,k=Math.min(.48,71/(hypot(x,z)||1))
  dot(rx+(x*C-z*S)*k,ry-(x*S+z*C)*k,r,color)
 }
 for(let pad of state.pads)if(!pad.wait)radar(pad,pad.boost?'orange':'#69ffad',2)
 if(state.mode===2)for(let t of [1,2]){
  radar(base(t),colors[t],7)
  radar(state.players.find(q=>q.id===state.flags[t])||state.drops[t]||base(t),'white',3)
 }
 for(let q of state.players)if(!q.dead)radar(q,q===p?'white':colors[q.team]||'#ff4c50',4)
 polygon([[rx,ry-9],[rx-4,ry],[rx+4,ry]],'white')
 rect(16,H-117,307,101)
 label('HP '+p.hp.toFixed(0)+'/'+p.max+'   '+Math.max(0,Math.round(p.y-terrain(map,p.x,p.z)-1.2))+' m   '+Math.round(Math.abs(p.v)*3.6*(p.boost?1.65:1))+' km/h',30,H-94,15,'white','left')
 label(['Basic','Mend','Heavy','Light','Shock'][p.armor]+' • '+[0,35,45,10,20][p.armor]+'% ARMOR',22,H-147,13,'#a3f1fc','left')
 rect(30,H-83,275,6,'#334956');rect(30,H-83,275*p.hp/p.max,6,'#59f2d0')
 for(let i of [0,1])label((ui.slot===i?'LMB ':' E  ')+guns[p.guns[i]]+'  '+(p.ammo[i]||'RELOAD'),30,H-54+i*23,15,ui.slot===i?'white':'#a4c7db','left')
 label('M  '+items[p.item]+' '+(p.mine?Math.ceil(p.mine):'✓'),22,H-127,13,'#ffc487','left')
 label([ui.flight?'FLIGHT LOCK':p.air?'AIR':'',ui.scope?'ZOOM':'',p.shield?'SHIELD':'',p.boost?'BOOST':'',p.drone?'SUPPORT':'',state.flags.includes(p.id)?'FLAG • RETURN HOME':''].filter(Boolean).join('   '),mid,92,16,'#fff')
 if(p.dead)label((p.bail?'BAILED OUT • REDEPLOY  ':'RESPAWN  ')+Math.ceil(p.dead),mid,H*.4,30)
 if(ui.tab||state.end){
  let list=[...state.players].sort((a,b)=>b.k-a.k),line=Math.min(24,(H-140)/list.length)
  rect(mid-240,70,480,84+line*list.length)
  let result=p.team?(state.scores[1]===state.scores[2]?'Draw':state.scores[1]>state.scores[2]?'Red wins':'Blue wins'):list[1]?.k===list[0].k?'Draw':list[0].name+' wins'
  label(state.end?result+' • restart '+Math.ceil(state.end):modes[state.mode]+'  /  '+state.limit,mid,100,19)
  label('PILOT                KO   OUT   CREDITS',mid,128)
  list.forEach((q,i)=>label((q.name+(q.bot?' CPU':'')).padEnd(20)+String(q.k).padStart(3)+String(q.d).padStart(6)+String(q.credits).padStart(10),mid,150+i*line,14,colors[q.team]||'white'))
 }
 return aim
}

