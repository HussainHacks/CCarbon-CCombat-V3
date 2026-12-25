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
function box(o,x,y,z,w,h,d,color,side='#334556',top='#58707b',taper=1){
 let ring=(dy,k)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>local(o,x+w*i*k,y+dy,z+d*j*k))
 let a=ring(0,1),b=ring(h,taper)
 for(let i=0;i<4;i++){
  let j=(i+1)%4
  face([a[i],a[j],b[j],b[i]],i%2?side:color)
 }
 face(b,top,-.03);face(a,side)
}
// Closed sections along the chassis, specified as z, half-width, sill and crown.
function shell(o,sections,color,x=0){
 let prev
 for(let [z,w,y,h] of sections){
  let ring=[[-.78,0],[.78,0],[1,.32],[.98,.76],[.73,.96],[0,1],[-.73,.96],[-.98,.76],[-1,.32]].map(([u,v])=>local(o,x+w*u,y+(h-y)*v,z))
  if(!prev)face(ring,color)
  else for(let i=0;i<ring.length;i++){
   let j=(i+1)%ring.length
   face([prev[i],prev[j],ring[j],ring[i]],color)
  }
  prev=ring
 }
 face(prev,color)
}
function tube(o,x,y,z,end,r,color,n=10){
 let ring=d=>Array.from({length:n},(_,i)=>local(o,x+r*cos(i*6.283185/n),y+r*sin(i*6.283185/n),d))
 let a=ring(z),b=ring(end)
 for(let i=0;i<n;i++){
  let j=(i+1)%n
  face([a[i],a[j],b[j],b[i]],color)
 }
 face(a,color);face(b,color)
}
let vents=[],stamp=0
function wheel(o,i,j,detailed){
 let f=o.deploy??+!!o.air,a=j>0?(o.steer||0)*(1-f):0
 let tilt=f*1.57,reach=1.41+f*.64,lift=-.54+f*.23+(1-f)*((o.suspension||0)-i*1.4*sin(o.roll||0))
 function rim(k,r,t){
  let z=sin(t)*r,y=cos(t)*r,x=i*(k*cos(tilt)+y*sin(tilt))
  return local(o,reach*i+x*cos(a)+z*sin(a),lift+y*cos(tilt)-k*sin(tilt),1.57*j+z*cos(a)-x*sin(a))
 }
 let n=detailed?20:8,ring=(k,r)=>Array.from({length:n},(_,l)=>rim(k,r,l*6.283185/n+(o.rpm||0)))
 let last=ring(-.32,.57)
 kind=5;face(last,'#14202b')
 for(let [k,r,col] of [[-.25,.66,'#181d24'],[.26,.66,'#151921'],[.34,.56,'#262c33'],[.34,.44,'#151920'],[.36,.39,'#a2b6be']]){
  let next=ring(k,r)
  if(k===.36)kind=6
  for(let l=0;l<n;l++){
   let m=(l+1)%n
   face([last[l],last[m],next[m],next[l]],col)
  }
  last=next
 }
 kind=f>.65?9:5
 face(last,f>.65?'#ffad54':'#091019')
 if(detailed&&f<.65){
  kind=6
  for(let l=0;l<5;l++){
   let t=l*1.256637+(o.rpm||0)
   face([rim(.38,.09,t),rim(.38,.4,t),rim(.38,.4,t+.31),rim(.38,.09,t+.9)],'#b0c2ce')
  }
  face(ring(.39,.12),'#ff9740')
 }
 if(f>.12&&detailed){
  kind=6
  face(ring(-.331,.48),'#849aa8')
  kind=5;face(ring(-.34,.39),'#172330')
  kind=6
  for(let j=0;j<8;j++){
   let a=j*.7854+stamp*.011*i
   face([rim(-.36,.12,a),rim(-.36,.37,a+.27),rim(-.36,.37,a+.56),rim(-.36,.12,a+.54)],'#8799a5')
  }
  kind=9;face(ring(-.38,.115),'#ff8626')
 }
 if(f>.25){
  const len=(o.boost?3.6:2.35)*f*(1+.09*sin(stamp*.036+i+j))
  const start=rim(.38,0,0),end=local(o,reach*i,lift-.35-len,1.57*j-len*(.21+(o.v||0)*.012))
  vents.push({o,start,end,r:.39})
 }
}
function car(o,color,map){
 const range=dist(o,eye),close=range<36
 // At long range use a low triangle-count silhouette, including deployed pods.
 if(range>58){
  kind=4
  box(o,0,-.64,0,1.57,.99,2.64,color,color,color,.91)
  box(o,0,.35,0,1.09,.72,1.64,'#122536','#122536',color,.63)
  box(o,0,1,0,.39,.46,.68,'#8395a2')
  for(let i of [-1,1])for(let j of [-1,1]){
   let x=i*(o.air?2:1.42),z=j*1.57
   box(o,x,o.air?-.64:-1.18,z,o.air?.65:.38,o.air?.61:1.2,.65,'#121a23','#0a101a','#293444',.86)
   if(o.air)vents.push({o,start:local(o,x,-.64,z),end:local(o,x,-2.95,z-.7),r:.4})
  }
  return
 }
 if(!gpu){
  const floor=terrain(map,o.x,o.z)
  face([[-2,-3],[2,-3],[2,3],[-2,3]].map(([x,z])=>{let v=local(o,x,0,z);v[1]=floor+.08;return v}),'#10212c99',1)
 }
 const heavy=o.frame===2,roof=heavy?1.24:o.frame===1?.87:1.07
 kind=5
 shell(o,[[-2.74,1.12,-.65,-.19],[-2.22,1.54,-.79,.1],[1.92,1.48,-.75,.08],[2.78,1.26,-.56,-.35]],'#202531')
 kind=4
 shell(o,[[-2.63,1.29,-.39,.22],[-2.22,1.63,-.42,.36],[-1.4,1.62,-.43,.43],[.39,1.42,-.41,.41],[1.74,1.55,-.39,.24],[2.61,1.32,-.46,.02],[2.76,1.05,-.42,-.2]],color)
 kind=7
 shell(o,[[-1.96,1.12,.26,.36],[-.89,1.05,.31,roof-.09],[-.49,1.01,.32,roof],[.38,.98,.31,roof-.04],[1.57,1.08,.2,.3]],'#102436')
 kind=4
 shell(o,[[-.98,.71,roof-.17,roof-.09],[-.61,.84,roof-.14,roof+.055],[.38,.8,roof-.12,roof+.02],[.55,.74,roof-.18,roof-.1]],color)
 kind=5
 box(o,0,-.39,-2.645,1.25,.49,.045,'#090f1b','#152433','#293748',.96)
 for(let i of [-1,1]){
  for(let j of [-1,1]){
   wheel(o,i,j,close)
   kind=4
   let z=1.57*j
   shell(o,[[z-.97,.26,-.1,.13],[z-.57,.41,-.05,.4],[z,.43,.07,.5],[z+.55,.4,-.05,.37],[z+.97,.25,-.19,.09]],color,i*1.33)
   if(o.deploy>.1){kind=6;box(o,i*1.62,-.42,z,.38,.19,.17,'#8a9da8')}
  }
  kind=5
  box(o,i*1.48,-.62,0,.11,heavy?.82:.3,.87,'#101820','#1a2631','#323941',.83)
  kind=9
  for(let y of [-.17,-.035]){
   face([[.48,y],[1.25,y+.06],[1.18,y+.16],[.65,y+.063]].map(([x,h])=>local(o,i*x,h,-2.699)),'#ff1e0a',-.2)
  }
  tube(o,i*.77,-.47,-2.82,-2.45,.19,'#ff8536')
  kind=6;tube(o,i*.77,-.47,-2.805,-2.49,.235,'#8b9daa')
  kind=9;box(o,i*.91,-.24,2.676,.34,.092,.045,'#cefaff','#cefaff','#cefaff')
  if(o.boost)vents.push({o,start:local(o,i*.77,-.47,-2.82),end:local(o,i*.77,-.53,-5.1),r:.21})
  if(close){
   kind=5
   for(let k=0;k<4;k++)box(o,i*(.11+k*.22),-.78,-2.69,.022,.26,.17,'#121a23')
   for(let k=0;k<4;k++)box(o,i*.64,.32+k*.062,-2.01+k*.11,.38,.038,.053,'#1d2633','#192333','#334859')
   box(o,i*1.11,.24,-2.32,.053,.37,.15,'#131a21')
  }
 }
 kind=5
 box(o,0,.57,-2.31,1.56,.085,.2,'#171f2b','#283442','#364659',1.04)
 kind=4
 if(o.kit===3)box(o,0,0,2.75,1.9,.16,.32,'#9effff','#6cf','#eaffff')
 // Independent stabilized cannon, tracking server aim.
 let [x,y,z]=local(o,0,roof+.04,-.2)
 let gun={x,y,z,yaw:o.az??o.yaw,pitch:clamp(o.el??0,-.32,1.36)}
 let end=2.13-(o.kick||0)*.38
 kind=6
 box(o,0,roof,-.2,.49,.23,.51,'#616d7b','#313d4c','#495262',.76)
 shell(gun,[[-.81,.3,.11,.44],[-.56,.46,.05,.66],[.35,.43,.09,.65],[.64,.29,.15,.57]],'#92a5b1')
 kind=5
 tube(gun,0,.37,.45,end,.162,'#293342')
 kind=6
 for(let k of [.64,.89,end-.31])tube(gun,0,.37,k,k+.18,.203,'#abb9c0')
 for(let i of [-1,1])box(gun,i*.44,.24,-.16,.06,.25,.44,color,'#343d4d','#7a8a97')
 kind=9
 box(gun,0,.24,-.824,.15,.059,.018,'#57deff')
 if(o.kick>.35)tube(gun,0,.37,end,end+.62*o.kick,.29*o.kick,'#ffac42')
}
function thrust(blocks){
 g.save();g.globalCompositeOperation='lighter'
 for(let {o,start,end,r} of vents){
  let [x,y,d]=project(...start),[u,v,e]=project(...end)
  if(d<1||e<1||obstruction(eye,o,blocks)<1)continue
  const length=hypot(u-x,v-y),radius=r*F/d
  g.save();g.translate(x,y);g.rotate(atan2(v-y,u-x))
  for(let [width,alpha,tint] of [[1.55,.23,'255,92,18'],[.88,.63,'255,139,42'],[.47,.94,'255,231,168']]){
   let w=radius*width,l=Math.max(w,length*(.48+.39*width))
   let grad=g.createLinearGradient(0,0,l,0)
   grad.addColorStop(0,'rgba('+tint+','+alpha+')');grad.addColorStop(1,'rgba('+tint+',0)')
   g.fillStyle=grad;g.beginPath();g.moveTo(0,-w);g.quadraticCurveTo(l*.48,-w*.72,l,0);g.quadraticCurveTo(l*.48,w*.72,0,w);g.fill()
  }
  g.restore()
 }
 g.restore()
}
function dot(x,y,r,color){
 g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()
}
function label(s,x,y,n=14,col='white',align='center'){
 g.font='bold '+n+'px monospace';g.textAlign=align
 g.fillStyle='#00111dc0';g.fillText(s,x+1,y+1)
 g.fillStyle=col;g.fillText(s,x,y)
}
function rect(x,y,w,h,col='#071827dc'){g.fillStyle=col;g.fillRect(x,y,w,h)}
function palm(x,z,h){
 let o={x,z,y:terrain(0,x,z),yaw:x}
 for(let j=0;j<6;j++)box(o,j*j*.045,h*j/6,0,.43-j*.027,h/6+.11,.43-j*.027,'#935531','#623826','#aa8658',.87)
 let [u,y,v]=local(o,1.16,h,0)
 for(let i=0;i<11;i++){
  let tree={x:u,y,z:v,yaw:i*2.4+x},l=4+i%4
  for(let j=0;j<5;j++){
   function blade(t,k){return local(tree,k*sin(t*3.14)*.8,l*((i%2?.93:.55)*t-1.07*t*t)-Math.abs(k)*.38,t*l)}
   for(let s of [-1,1])face([blade(j/5,0),blade((j+1)/5,0),blade((j+1)/5,s),blade(j/5,s)],s===1?'#57902f':i%2?'#19653b':'#285831')
  }
 }
}
function bunker(b){
 let o={...b,y:0},w=b.w,d=b.d,h=b.h
 kind=3
 box(o,0,-1,0,w,h*.28+1,d,'#283340','#253040','#60717b',.96)
 box(o,0,h*.26,0,w-.27,h*.73,d-.27,'#9faba9','#839296','#b3bbb0')
 box(o,0,h*.68,0,w-.12,h*.21,d-.12,'#142431','#142431','#485560')
 box(o,0,h-.84,0,w,.84,d,'#465660','#374857','#70838b',.95)
 for(let k=0;k<4;k++){
  o.yaw=k*Math.PI*.5
  let span=k%2?d:w,depth=k%2?w:d,n=Math.ceil(span/4)
  for(let i=0;i<=n;i++){
   let x=(i/n*2-1)*(span-.48)
   box(o,x,0,-depth+.43,.48,h-.3,.49,'#425363','#314053','#a1a99a',.9)
   box(o,x,h*.59,-depth+.12,.39,h*.07,.18,'#f68a1f','#d85a08','#ffd270')
   if(i===n)continue
   let mid=x+(span-.48)/n
   for(let j=0;j<4;j++)box(o,mid,h*.34+j*.53,-depth+.21,Math.min(1.66,span/n-.81),.23,.11,'#263741','#0e2434','#697677')
   kind=9
   box(o,mid,h*.79,-depth+.07,span/n*.54,.092,.09,b.z>0?'#38caff':'#ff571c')
   kind=3
  }
 }
}
function coast(map){
 kind=8
 for(let i=0;i<62;i++){
  const a=i*2.39996,d=197+sin(i*173)*23
  let o={x:sin(a)*d,z:cos(a)*d,y:-8,yaw:a}
  let h=23+17*sin(7*a)+8*cos(i*37),prev
  for(let j=0;j<4;j++){
   let ring=[]
   for(let k=0;k<9;k++){
    let r=(32-j*8)*(1+.21*sin(k*17+i)),t=k*6.283185/9
    ring.push(local(o,r*sin(t)+j*1.7,j*h*.33*(1+.13*cos(i+k*3)),r*cos(t)*.71))
   }
   if(prev)for(let k=0;k<9;k++){
    let l=(k+1)%9
    face([prev[k],prev[l],ring[l],ring[k]],map===1?'#98acbc':map===0&&j>1?'#527743':j===1?'#685449':'#997461')
   }
   prev=ring
  }
  face(prev,map===0?'#80a14b':map===1?'#e1eeee':'#bb9162')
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
 stamp=ui.stamp??performance.now();vents=[]
 let a=demo?0:ui.fixed||ui.scope?p.yaw:p.viewYaw??p.yaw
 C=cos(a);S=sin(a);X=W*(demo?.71:.5);Y=H*(demo?.39:ui.scope?.46:.31)
 F=demo?Math.min(W*.6,H*.96):minFocal()*(ui.scope?1.9:1)
 function minFocal(){return Math.min(W*.72,H*1.15)}
 let gap=demo?9:ui.scope?2:15
 if(!demo&&!ui.scope){
  let tilt=clamp((p.y-terrain(map,p.x,p.z)-2)/46,0,1)
  Y-=H*(ui.fixed?.27:.18)*tilt
  if(!ui.fixed)F*=1-.073*clamp(Math.abs(p.v)/45,0,1)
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
 if(map===3&&!demo&&gpu){
  for(let i of [-1,1]){
   for(let x of [10,70,90]){
    box({x:x*i,y:-.18,z:0},0,0,0,.08,2.18,30,'#56616a','#636975','#ded2ad')
   }
   for(let j of [-1,1])for(let x of [40,120])box({x:x*i,y:-.18,z:30*j},0,0,0,30,2.18,.08,'#666f77','#746652','#cfb991')
  }
 }
 for(let b of blocks)bunker(b)
 if(!demo){
  if(gpu)coast(map)
  kind=0
  if(!map)for(let s of [-1,1])for(let t of [-1,1]){
   palm(136*s,89*t,10);palm(143*s,82*t,14);palm(72*s,137*t,13)
   if(gpu)for(let i=0;i<6;i++){
    palm(153*s,(14+i*19)*t,12+4*sin(i))
    palm((12+16*i)*s,154*t,14+5*cos(i))
   }
  }
 }
 gpu?.commitStatic()
 }
 if(!demo){
  kind=0
  for(let pad of state.pads)if(!pad.wait){
   let col=pad.boost?'#ffbf3e':'#5dffd0'
   box(pad,0,-1,0,3,.35,3,col,col,col)
   let icon={...pad,yaw:stamp*.0017,y:pad.y+.21*sin(stamp*.004+pad.x)}
   if(pad.boost){
    for(let j=0;j<2;j++)for(let i of [-1,1])box({...icon,roll:-i*.62},i*.73,1+j*.93,0,.85,.35,.17,col,col,col)
   }else for(let i of [-1,1])box(icon,0,i===1?1:2,0,i===1?.35:1.3,i===1?2.6:.65,.3,col,col,col)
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
    for(let j=0;j<26;j++){
     let d=phase*(2+j%6),size=.1+s.life*(j%4===0?2.6:.9)
     kind=j%4===0?8:9
     let col=kind===8?'#41363a':j%3?'#ff6b21':'#ffe895'
     let piece={x:s.x+d*sin(j*2.4),y:s.y+d*cos(j*1.38)+phase*3,z:s.z+d*cos(j*2.4),yaw:j,pitch:j+phase*6}
     if(j%4===0)box(piece,0,0,0,size,size*1.5,size,col,col,col,.42)
     else tube(piece,0,0,-size,1.4,size*.45,col,5)
    }
    kind=9;continue
   }
   if(s.g===6){
    kind=5;box(s,0,-1.15,0,.88,.56,.88,'#243543','#292735','#394755',.7)
    kind=9
   }
   let col=s.g===6?(sin((ui.stamp??performance.now())*.012)>0?'#ff2233':'#501015'):s.g===0?'#68eeff':'#ffab32'
   if(s.g===6)box(s,0,-r,0,r,2*r,r,col,col,col,.68)
   else tube({...s,yaw:s.a,pitch:s.b},0,0,s.g===2?-3:-1,.12,s.g===2?.046:r,col,6)
  }
  gpu.draw({vents,W,H,F,X,Y,C,S,eye,ui,cars:demo?[p]:state.players.filter(q=>!q.dead),blocks,map})
 }
 if(!gpu)thrust(blocks)
 if(demo)return
 // Time-based dust and spray from the rear contact patches.
 if(ui.quality&&gpu){
  let cloud=ui.cloud??=[]
  const dt=clamp((stamp-(ui.lastDust??stamp))*.001,0,.08)
  if(ui.dustRound!==state.round||stamp-ui.lastDust>250)cloud.length=0
  ui.lastDust=stamp;ui.dustRound=state.round
  for(let q of state.players){
   if(q.dead||q.air||dist(eye,q)>50||Math.abs(q.v)<14)continue
   const wet=water(map,q.x,q.z)
   if(!wet&&Math.abs(q.steer||0)<.16&&!q.boost)continue
   if(Math.floor(stamp/43)===Math.floor((stamp-dt*1000)/43))continue
   for(let s of [-1,1]){
    const [x,y,z]=local(q,s*1.5,-.96,-1.75)
    cloud.push({x,y,z,wet,t:0,vx:s*cos(q.yaw)*3,vz:-s*sin(q.yaw)*3})
   }
  }
  ui.cloud=cloud.filter(a=>(a.t+=dt)<.53).slice(-56)
  for(let a of ui.cloud){
   a.x+=dt*a.vx;a.z+=dt*a.vz;a.y+=dt*(a.wet?5-13*a.t:1.7)
   let [x,y,d]=project(a.x,a.y,a.z)
   if(d<3||obstruction(eye,a,blocks)<1)continue
   let r=F*(.4+2.5*a.t)/d,fade=g.createRadialGradient(x,y,0,x,y,r)
   fade.addColorStop(0,a.wet?'#c9f9ffad':'#ecd5ad88');fade.addColorStop(1,'transparent')
   g.globalAlpha=1-a.t/.53;dot(x,y,r,fade)
  }
  g.globalAlpha=1
 }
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
 g.strokeStyle='#04131ecc';g.lineWidth=3.6;g.beginPath();g.arc(mx,my,12,0,7);g.stroke()
 g.strokeStyle=col;g.lineWidth=1.8;g.beginPath();g.arc(mx,my,12,0,7);g.stroke();dot(mx,my,2.2,col)
 if(p.lock)label('LOCK',mx,my-19,14,col)
 if(p.hurt>0){
  let edge='rgba(255,48,68,'+clamp(p.hurt*1.6,0,.45)+')'
  rect(0,0,W,8,edge);rect(0,H-8,W,8,edge);rect(0,0,8,H,edge);rect(W-8,0,8,H,edge)
 }
 const mid=W/2,t=Math.max(0,Math.ceil(state.time))
 rect(mid-126,0,252,69)
 label(state.mode===3?'FREEPLAY':Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),mid,31,25)
 label(p.team?'RED '+state.scores[1]+'  '+(state.mode===2?'CTF':'TDM')+'  BLUE '+state.scores[2]:state.mode===3?'UNTIMED':modes[state.mode]+'  /  '+p.k+' KOs',mid,54,14,'#82ffdc')
 rect(12,10,224,68,'#061523c4')
 label(maps[map].toUpperCase(),20,29,16,'white','left')
 label('ESC  MENU    TAB  SCORES',20,50,12,'white','left')
 label((state.career?'CAREER':'OPEN')+'  •  '+(state.wallet??0)+' cr',20,70,12,'#adffdf','left')
 label(ui.stats||'',W-16,54,12,'white','right')
 if(!ui.tab&&!state.end)for(let [index,event] of (state.feed||[]).slice(0,4).entries()){
  rect(W-256,66+index*22,240,19,'#061523b8')
  label(event.text,W-22,80+index*22,12,'#ffe0a3','right')
 }
 if(!ui.tab&&!state.end){
  let banner=p.hook?'TETHER • R RELEASE':p.stun?'SYSTEMS DISABLED':p.charge?'CHARGE '+Math.round(p.charge/1.1*100)+'%':p.barrier?'BARRIER':state.mode===2?(state.flags.includes(p.id)?'WEAPONS LOCKED':state.drops[p.team]?'RECOVER YOUR FLAG':state.flags[p.team]?'STOP THE CARRIER':'STEAL THE ENEMY FLAG'):''
  if(banner){rect(mid-130,98,260,24,'#061523c4');label(banner,mid,115)}
 }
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
 rect(16,H-164,218,44,'#061523ce')
 label(['Basic','Mend','Heavy','Light','Shock'][p.armor]+' • '+[0,35,45,10,20][p.armor]+'% ARMOR',24,H-147,13,'#a3f1fc','left')
 rect(30,H-83,275,6,'#334956');rect(30,H-83,275*p.hp/p.max,6,'#59f2d0')
 for(let i of [0,1]){
  let y=H-54+i*23,reload=!p.ammo[i]&&p.cd[i]>0
  label((ui.slot===i?'LMB ':' E  ')+guns[p.guns[i]]+'  '+(p.ammo[i]||'RELOAD'),30,y,15,ui.slot===i?'white':'#a4c7db','left')
  if(reload){rect(245,y-9,60,6,'#334956');rect(245,y-9,60*(1-clamp(p.cd[i]/2,0,1)),6,'#ffb84d')}
 }
 label('M  '+items[p.item]+' '+(p.mine?Math.ceil(p.mine)+'s':'✓'),24,H-127,13,'#ffc487','left')
 if(!ui.tab&&!state.end){
  let tags=[ui.flight?'FLIGHT LOCK':p.air?'AIR':'',p.y>=46.5&&p.air?'CEILING':'',ui.scope?'ZOOM':'',p.shield?'SHIELD':'',p.boost?'BOOST':'',p.drone?'SUPPORT':'',state.flags.includes(p.id)?'FLAG • RETURN HOME':''].filter(Boolean).join('   ')
  if(tags){rect(mid-170,74,340,22,'#061523b8');label(tags,mid,90,15,'#fff')}
 }
 if(p.dead)label((p.bail?'BAILED OUT • REDEPLOY  ':'RESPAWN  ')+Math.ceil(p.dead),mid,H*.4,30)
 if(ui.tab||state.end){
  let list=[...state.players].sort((a,b)=>b.k-a.k),line=Math.min(24,(H-170)/list.length),sw=Math.min(480,W-32)
  rect(mid-sw/2,84,sw,84+line*list.length)
  let result=p.team?(state.scores[1]===state.scores[2]?'Draw':state.scores[1]>state.scores[2]?'Red wins':'Blue wins'):list[1]?.k===list[0].k?'Draw':list[0].name+' wins'
  label(state.end?result+' • restart '+Math.ceil(state.end):modes[state.mode]+'  /  '+state.limit,mid,114,19)
  label('PILOT                KO   OUT   CREDITS',mid,142)
  list.forEach((q,i)=>label((q.name+(q.bot?' CPU':'')).padEnd(20)+String(q.k).padStart(3)+String(q.d).padStart(6)+String(q.credits).padStart(10),mid,164+i*line,14,colors[q.team]||'white'))
 }
 return aim
}

