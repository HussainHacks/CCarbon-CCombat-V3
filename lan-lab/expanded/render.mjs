import {sin,cos,atan2,hypot,terrain,layout,base,dist,clamp,modes,maps,guns,water,items,bounds,ceiling} from './arena.mjs'
import {obstruction} from './arena.mjs'
import {fleet} from './fleet.mjs'
import {metrics} from './display.mjs'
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
  shell(o,[[-2.61,1.22,-.55,.24],[-1.52,1.62,-.64,.39],[1.45,1.52,-.61,.34],[2.64,1.15,-.39,-.02]],color)
  kind=7
  shell(o,[[-1.79,1,.28,.37],[-.53,.89,.3,1.03],[.37,.83,.33,.95],[1.56,1,.31,.38]],'#122536')
  kind=4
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
 const model=gpu&&fleet&&range<42?fleet[o.frame??0]:null
 const heavy=o.frame===2,roof=heavy?1.24:o.frame===1?.87:1.07
 kind=5
 if(model)gpu.hull(model,o,color)
 else{
 shell(o,[[-2.74,1.12,-.65,-.19],[-2.22,1.54,-.79,.1],[1.92,1.48,-.75,.08],[2.78,1.26,-.56,-.35]],'#202531')
 kind=4
 shell(o,[[-2.63,1.29,-.39,.22],[-2.22,1.63,-.42,.36],[-1.4,1.62,-.43,.43],[.39,1.42,-.41,.41],[1.74,1.55,-.39,.24],[2.61,1.32,-.46,.02],[2.76,1.05,-.42,-.2]],color)
 kind=7
 shell(o,[[-1.96,1.12,.26,.36],[-.89,1.05,.31,roof-.09],[-.49,1.01,.32,roof],[.38,.98,.31,roof-.04],[1.57,1.08,.2,.3]],'#102436')
 kind=4
 shell(o,[[-.98,.71,roof-.17,roof-.09],[-.61,.84,roof-.14,roof+.055],[.38,.8,roof-.12,roof+.02],[.55,.74,roof-.18,roof-.1]],color)
 }
 kind=5
 box(o,0,-.39,-2.645,1.25,.49,.045,'#090f1b','#152433','#293748',.96)
 for(let i of [-1,1]){
  for(let j of [-1,1]){
   wheel(o,i,j,close)
   kind=4
   let z=1.57*j
   if(!model)shell(o,[[z-.97,.26,-.1,.13],[z-.57,.41,-.05,.4],[z,.43,.07,.5],[z+.55,.4,-.05,.37],[z+.97,.25,-.19,.09]],color,i*1.33)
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
   if(!model)for(let k=0;k<4;k++)box(o,i*.64,.32+k*.062,-2.01+k*.11,.38,.038,.053,'#1d2633','#192333','#334859')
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

// Neon Dubai v4 renderer: cyberpunk neon + sand arena; original procedural geometry, no copied assets.
// Buildings sit on the heightfield (b.y0 seat, b.bh own height) on stone
// podiums with a coherent facade system per district: ground-floor lobby
// with doors/canopy/sign band, floor slab lines every 3.2 units, window
// grids (lit/unlit, deterministic), balconies on residential districts,
// parapets, rooftop AC/helipads/pools/tanks and beacons. Scenery: graded
// segmented highways with sidewalks/crosswalks/signs/parked cars, creek
// and lake shores, hedges, denser palms/canopy/cypress trees, boats.
const dubaiPalettes={
 downtown:[['#2e6f8e','#1d4a63','#7fd4e8'],['#3b7fa6','#26536e','#a8e6f5'],['#b06a3b','#7d4626','#ffd9a0'],['#4a6e8e','#314c63','#b8d8f0'],['#8e5aa8','#5d3a73','#e0b8ff'],['#2e8e7a','#1d6354','#a8f0dc']],
 marina:[['#e8e4da','#b8b2a2','#ffffff'],['#dfe9ee','#aebfc8','#ffffff'],['#e6d9c8','#bfae94','#fff6e0'],['#cfdde8','#9ab2c4','#eaf6ff']],
 palm:[['#e8dcc4','#c2b096','#fff6e0'],['#dfe9ee','#aebfc8','#ffffff'],['#e6cdb0','#bfa07e','#ffe8c8']],
 park:[['#c9a86a','#96793f','#fff0c0'],['#7a9e6e','#52704a','#d8f0c8'],['#b08a5e','#7d5f3e','#f0dcb8']],
 souk:[['#b08254','#82603a','#e0bc84'],['#c09a68','#8f6e44','#f0d4a0'],['#a87a4e','#77552f','#e8c898']],
 villa:[['#e8dcc4','#c2b096','#fff6e0'],['#f0e2cc','#cbb694','#fffaf0'],['#e2cfae','#b89e78','#ffefce']],
 neon:[['#1c2340','#121830','#22e6ff'],['#241a3e','#160f2c','#ff2ea6'],['#14283e','#0d1a2c','#ffb02e'],['#1a2e2a','#0f201c','#3dff9e']],
 raffles:[['#2a4a6e','#1a3049','#7fd4e8'],['#3a2a5e','#241a3e','#ff9ad8'],['#1e4a4a','#123030','#5ff2d0']],
 cqglass:[['#24506e','#16334a','#7fd4e8'],['#4a2a5e','#2e1a3e','#e0b8ff'],['#1e5e52','#123e36','#8ff0dc'],['#6e3a2a','#47241a','#ffc27a']],
 cliff:[['#8a5a3a','#5e3c26','#ffca7a'],['#7a4a34','#4e2e20','#ffb02e'],['#96684a','#66452e','#ffe2ae']],
 oldtown:[['#9a7a5a','#6b5238','#f0d4a0'],['#8a6a52','#5d4634','#e8c898'],['#a88868','#75604a','#fff0c0']],
 hillside:[['#5a6e7a','#3c4c56','#b8d2e0'],['#6e5a6e','#4a3c4a','#e0b8e8'],['#4a6e5e','#2e4a3e','#a8f0c8']],
 port:[['#4a5a66','#303e48','#9ab2c4'],['#6e4a3a','#472e24','#ffb08a'],['#3a5e6e','#243e4a','#7fd4e8']],
 sand:[['#c99a5e','#9a713e','#ffe0ae'],['#bd8a52','#8a6238','#ffd9a0'],['#d4a868','#a67c46','#ffecbe']]}
const dubaiNeon=['#22e6ff','#ff2ea6','#ffb02e','#3dff9e','#8a5cff','#ff5a3c']
const neonOf=b=>dubaiNeon[Math.abs(Math.round(b.x*3+b.z*7+b.tint*2))%dubaiNeon.length]
const dhash=(a,b,c)=>{let n=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return n-Math.floor(n)}
function prism(o,y,h,w,d,n,taper,cols){
 let ring=(dy,k)=>Array.from({length:n},(_,i)=>{let a=i*6.283185/n;return local(o,cos(a)*w*k,y+dy,sin(a)*d*k)})
 let a=ring(0,1),b=ring(h,taper)
 for(let i=0;i<n;i++){let j=(i+1)%n;face([a[i],a[j],b[j],b[i]],i%2?cols[1]:cols[0])}
 face(b,cols[2]);face(a,cols[1])
}
function dubaiBands(o,b,cols,n=5){
 kind=9
 for(let i=1;i<=n;i++){
  let f=i/(n+1),y=b.h*f,k=.96-.12*f
  let nc=neonOf(b)
  if(b.shape==='cyl'||b.shape==='spire')prism(o,y,.5,b.w*k,b.d*k,10,1,[nc,nc,nc])
  else box(o,0,y,0,b.w*k,.45,b.d*k,nc,nc,nc)
 }
 kind=3
}
// Thin vertical band wrapped around a rectangle (floor slab line/parapet).
function dubaiRing(o,y,w,d,color,th=.22){
 kind=3
 for(let s of [-1,1]){
  face([[-w,y,s*d],[w,y,s*d],[w,y+th,s*d],[-w,y+th,s*d]].map(v=>local(o,...v)),color)
  face([[s*w,y,-d],[s*w,y,d],[s*w,y+th,d],[s*w,y+th,-d]].map(v=>local(o,...v)),color)
 }
}
function dubaiGroundFloor(o,b,cols,detail,dist){
 // Stone podium/foundation filling from below the seat to a raised
 // ground floor, so hillside buildings never float or sink.
 kind=3
 box(o,0,b.cq?-16:-4,0,b.w+1.7,b.cq?16.7:4.7,b.d+1.7,b.cq?'#5d5648':'#8a7a62',b.cq?'#403c32':'#6b5d49','#c9b896',.98) // cliff foundation
 box(o,0,.55,0,b.w+2.3,.35,b.d+2.3,'#a89878','#84755c','#d8c8a4') // sidewalk slab
 // Lobby: taller glazed ground floor with mullions.
 box(o,0,.7,0,b.w+.32,2.9,b.d+.32,'#17384a','#102a3a','#3d7a96',.99)
 if(detail<2&&dist>190)return
 for(let s of [-1,1]){
  let z=s*(b.d+.36)
  // Double doors + side glass, canopy, lit sign band (generic, no text).
  kind=3
  for(let dx of [-.62,.62])
   face([[dx-.55,.75,z],[dx+.55,.75,z],[dx+.55,3.15,z],[dx-.55,3.15,z]].map(v=>local(o,...v)),'#0e2a38')
  kind=9
  face([[-.06,.75,z],[.06,.75,z],[.06,3.15,z],[-.06,3.15,z]].map(v=>local(o,...v)),'#ffca7a')
  box(o,0,3.3,s*(b.d+1.05),Math.min(b.w,3.4),.22,1.05,'#5a4a36','#453826','#8a7350')
  kind=9;let nc=neonOf(b);box(o,0,3.62,s*(b.d+.4),Math.min(b.w*.8,3),.42,.1,nc,nc,nc)
  box(o,0,3.28,s*(b.d+.38),2.6,.16,.08,nc,nc,nc);kind=3
  // Steps down from the lobby to the sidewalk.
  box(o,0,.32,s*(b.d+1.55),1.9,.3,.75,'#9a8a6e','#7a6c54','#c4b28e')
  if(b.district==='souk'||b.district==='villa') // awning over the door
   box(o,0,3.05,s*(b.d+.95),Math.min(b.w*.9,2.8),.14,.85,'#8e3b2e','#6e2c22','#c46a52')
 }
 if(detail<2&&dist>120)return
 // Corner planters with hedges.
 for(let i of [-1,1])for(let j of [-1,1]){
  box(o,i*(b.w+1.35),.8,j*(b.d+1.35),.85,.55,.85,'#7a6a52','#5d5040','#a08c6a')
  box(o,i*(b.w+1.35),1.32,j*(b.d+1.35),.95,.75,.95,'#2e6e3e','#1f522c','#4a9e5c',.8)
 }
}
function dubaiWindows(o,b,cols,detail,dist){
 // Window grid on the rectangular shafts; curved/twisted shapes rely on
 // floor bands here and the WebGL shader grid. Deterministic lit pattern.
 const rect={step:.86,slab:1,twin:.94,frame:.8,arch:.72,souk:1,villa:.7,dome:.58,terrace:.92,cliffhouse:.9,mono:.9,pagoda:.66}
 if(!(b.shape in rect))return
 if(detail<2&&dist>175)return
 let floors=b.floors||Math.max(2,Math.round(b.h/3.2))
 let stepF=b.h>62&&!b.cq?2:1,nx=Math.max(2,Math.min(detail<2?5:10,Math.round(b.w/(b.cq?.78:1.05))))
 for(let f=1;f<floors;f+=stepF){
  let y=f*(b.cq?2.9:3.2),frac=y/b.h
  if(frac>rect[b.shape])break
  let k=1,xoff=0,dk=1
  if(b.shape==='step'){k=frac<.52?1:frac<.84?.72:.48;xoff=frac<.52?0:frac<.84?b.w*.18:-b.w*.1;dk=frac<.52?1:.78}
  if(b.shape==='slab')dk=.62
  if(b.shape==='frame'&&frac>.3&&frac<.82)continue // hollow centre
  // Floor slab line.
  if(detail>=2?f%2===0:true)dubaiRing({...o,x:o.x+xoff*Math.cos(o.yaw||0),z:o.z-xoff*Math.sin(o.yaw||0)},y-.12,b.w*k+.09,b.d*dk+.09,'#d8cdb4',.2)
  for(let s of [-1,1]){
   let z=s*(b.d*dk+.08)
   let towers=b.shape==='twin'?[-b.w*.52,b.w*.52]:[xoff]
   for(let tx of towers){
    let tw=b.shape==='twin'?b.w*.46:b.w*k
    for(let c=0;c<nx;c++){
     let cx=tx+(nx===1?0:(c/(nx-1)*2-1)*tw*.72),ww=Math.min(.62,tw/nx*.58)
     let lit=dhash(b.x*3+s,b.z*3+f*7,c*13+f)<.36
     kind=lit?9:3
     face([[cx-ww,y+.45,z],[cx+ww,y+.45,z],[cx+ww,y+2.05,z],[cx-ww,y+2.05,z]].map(v=>local(o,...v)),
      lit?['#ffd9a0','#7df3ff','#ff9ad8','#ffe2ae'][Math.floor(dhash(c,f,b.tint)*4)]:'#0d1626')
    }
   }
   if(b.cq&&detail>=2&&dist<210){ // AC units + mullions (finer facade resolution)
    kind=3
    for(let c=0;c<nx;c++)if(dhash(b.x+c*3,b.z+f,c)<.42)
     box(o,xoff+(nx===1?0:(c/(nx-1)*2-1)*b.w*k*.72),y-.28,s*(b.d*dk+.42),.42,.5,.34,'#aeb8be','#7e8a92','#d8e2e8',.9)
    for(let c=0;c<=nx;c++)box(o,xoff+(c/nx*2-1)*b.w*k*.86,y+1.2,s*(b.d*dk+.1),.07,2.2,.06,'#2c343c','#20262e','#4a565f')
   }
   // Balconies on residential districts every third floor.
   if((b.district==='marina'||b.district==='palm'||b.district==='park'||b.cq)&&f%(b.cq?2:3)===0&&b.h>13){
    kind=3
    box(o,xoff,y+.25,s*(b.d*dk+.62),b.w*k*.66,.18,.62,'#e8e2d2','#b8b0a0','#ffffff')
    box(o,xoff,y+.95,s*(b.d*dk+1.2),b.w*k*.66,.5,.07,'#7a94a4','#5a7484','#b8d2e0')
    if(b.cq)for(let rI=-3;rI<=3;rI++)box(o,xoff+rI*b.w*k*.2,y+.62,s*(b.d*dk+1.2),.05,.72,.05,'#c8d4dc','#94a4ae','#eef4f8')
   }
  }
 }
 kind=3
}
function dubaiRoof(o,b,cols,detail,dist){
 kind=3
 let flat={slab:1,souk:1,villa:.7,frame:1}
 if(b.shape==='step')dubaiRing({...o,x:o.x-b.w*.1*Math.cos(o.yaw||0),z:o.z+b.w*.1*Math.sin(o.yaw||0)},b.h-.55,b.w*.48+.1,b.d*.55+.1,'#cbbfa4',.55)
 else if(b.shape==='twin')for(let s of [-1,1])
  dubaiRing({...o,x:o.x+s*b.w*.52*Math.cos(o.yaw||0),z:o.z-s*b.w*.52*Math.sin(o.yaw||0)},b.h-.55,b.w*.46+.1,b.d+.1,'#cbbfa4',.55)
 else if(flat[b.shape])dubaiRing(o,b.h*flat[b.shape]-.55,b.w+.1,b.d*(b.shape==='slab'?.62:1)+.1,'#cbbfa4',.55)
 if(detail<2&&dist>200)return
 let ry=b.shape==='villa'?b.h*.7:b.h
 if(flat[b.shape]||b.shape==='step'||b.shape==='twin'){
  // Rooftop AC units / vents, deterministic placement.
  for(let i=0;i<3;i++){
   let ax=(dhash(b.x,b.z,i*7)-.5)*b.w*1.1,az=(dhash(b.z,b.x,i*11)-.5)*b.d*1.1
   box(o,ax,ry,az,.75,.8,.75,'#9aa4ac','#747e88','#c8d2da',.9)
  }
  if(b.h>34&&dhash(b.x*5,b.z*5,3)<.45){ // helipad
   prism(o,ry+.02,.14,Math.min(b.w,b.d)*.62,Math.min(b.w,b.d)*.62,16,1,['#2c343c','#222a32','#3c464f'])
   kind=9
   box(o,-.55,ry+.18,0,.22,.06,1.7,'#ffe9a8','#ffe9a8','#fff6d8')
   box(o,.55,ry+.18,0,.22,.06,1.7,'#ffe9a8','#ffe9a8','#fff6d8')
   box(o,0,ry+.18,0,.55,.06,.22,'#ffe9a8','#ffe9a8','#fff6d8')
   kind=3
  }
 }
 if(b.shape==='villa'){ // roof pool + pergola
  box(o,b.w*.3,ry+.05,0,b.w*.42,.3,b.d*.5,'#1f8fa8','#17758e','#7fd4e8')
  for(let i of [-1,1])for(let j of [-1,1])box(o,-b.w*.45+i*.9,ry,j*b.d*.45,.14,1.7,.14,'#8a6a4a','#6b4f36','#b08c60')
  box(o,-b.w*.45,ry+1.7,0,1.15,.16,b.d*.55,'#a85a3b','#7d4028','#d98a5e')
 }
 if(b.shape==='souk')prism(o,b.h,1.6,.85,.85,8,.92,['#8a9aa6','#667684','#c2d2dc']) // water tank
 if(b.h>40){kind=9;box(o,0,b.h+.4,0,.32,.7,.32,'#ff5a4d','#ff5a4d','#ffc0b8');kind=3} // beacon
}
function dubaiTower(b,detail=1){
 dubaiDetail=detail
 b={...b,h:b.bh??b.h}
 let o={x:b.x,z:b.z,y:b.y0||0,yaw:b.yaw||0}
 let pal=dubaiPalettes[b.district]||dubaiPalettes.downtown
 let cols=pal[b.tint%pal.length],[fc,sc,lc]=cols
 let distEye=hypot(b.x-eye.x,b.z-eye.z)
 if(distEye>400&&b.h<26)return
 if(detail<2&&distEye>340&&b.h<20)return
 kind=3
 if(detail<2&&distEye>245){ // far LOD: seated silhouette + lit bands
  box(o,0,-3,0,b.w,b.h+3,b.d,fc,sc,lc,.78);dubaiBands(o,b,cols,3);return
 }
 dubaiGroundFloor(o,b,cols,detail,distEye)
 kind=3
 switch(b.shape){
 case 'spire':{
  box(o,0,.4,0,17,2.4,17,'#8a6a4a','#6b4f36','#c9a06a',.95)
  let tiers=[[9,26,.86],[7.4,24,.8],[5.6,22,.72],[4,18,.6],[2.4,12,.42]],y=1.2
  for(let [w,h,t] of tiers){prism(o,y,h,w,w,8,t,cols);y+=h}
  // Stepped buttress wings spiralling up the needle (3 wings, neon tips).
  for(let wing=0;wing<3;wing++)for(let k=0;k<6;k++){
   let a=wing*2.094+k*.32,r=8.6-k*1.05,wy=2+k*11
   box({...o,yaw:a},r,wy,0,3.4-k*.34,11.5,1.5,fc,sc,lc,.9)
   kind=9;box({...o,yaw:a},r+3.2-k*.3,wy+5.4,0,.34,2.2,.5,neonOf(b),neonOf(b),'#ffffff');kind=3
  }
  kind=9;for(let ry of [30,56,82])prism(o,ry,.65,10.6-ry*.075,10.6-ry*.075,16,1,[neonOf(b),neonOf(b),neonOf(b)]);kind=3
  kind=9;prism(o,y,7,.8,.8,6,.08,[lc,lc,lc]);kind=3
  dubaiBands(o,{...b,h:88},cols,8);break}
 case 'step':{
  box(o,0,-1,0,b.w,b.h*.55+1,b.d,fc,sc,lc,.94)
  box(o,b.w*.18,b.h*.52,0,b.w*.72,b.h*.34,b.d*.78,fc,sc,lc,.9)
  box(o,-b.w*.1,b.h*.84,0,b.w*.48,b.h*.17,b.d*.55,sc,sc,lc,.82)
  break}
 case 'twist':{
  let n=6
  for(let i=0;i<n;i++){
   let t={...o,yaw:o.yaw+i*.15},k=1-i*.07
   box(t,0,-1+b.h*i/n,0,b.w*k,b.h/n+1,b.d*k,i%2?sc:fc,sc,lc,.96)
  }
  kind=9;box({...o,yaw:o.yaw+.9},0,b.h,0,b.w*.4,.6,b.d*.4,lc,lc,lc);kind=3
  dubaiBands(o,b,cols,5);break}
 case 'cyl':{
  prism(o,-1,b.h+1,b.w,b.d,12,.82,cols)
  prism(o,b.h-1.5,2,b.w*.86,b.d*.86,12,.7,[sc,sc,lc])
  dubaiBands(o,b,cols,6);break}
 case 'sail':{
  let n=9
  for(let i=0;i<n;i++){
   let f=i/n,k=Math.sin(Math.PI*(.1+.78*f))*(1-f*.32)
   box(o,Math.sin(f*2.4)*b.w*.42-b.w*.18,-1+b.h*f,0,Math.max(.6,b.w*k),b.h/n+1,b.d*(1-f*.6),i%2?sc:fc,sc,lc,.94)
  }
  // Curved mast spine + neon sail edge.
  for(let i=0;i<7;i++){
   let f=i/7
   box(o,Math.sin(f*2.4)*b.w*.42-b.w*.18+b.w*.52,-1+b.h*f,0,.42,b.h/7+1,.42,sc,sc,lc)
   kind=9;box(o,Math.sin(f*2.4)*b.w*.42-b.w*.18-b.w*.55,-1+b.h*f,0,.3,b.h/7+1,.3,neonOf(b),neonOf(b),'#ffffff');kind=3
  }
  kind=9;box(o,Math.sin(2.2)*b.w*.34,b.h*.98,0,.35,3.4,.35,lc,lc,lc,.2);kind=3
  dubaiBands(o,b,cols,4);break}
 case 'frame':{
  for(let s of [-1,1])box(o,s*b.w*.68,-1,0,b.w*.3,b.h+1,b.d,fc,sc,lc,.92)
  box(o,0,b.h*.82,0,b.w,b.h*.19,b.d,fc,sc,lc,.96)
  box(o,0,b.h*.3,0,b.w*.42,b.h*.5,b.d*.5,sc,sc,lc,.98)
  kind=9;box(o,0,b.h*.9,0,b.w*.8,.55,b.d+.15,lc,lc,lc)
  for(let s of [-1,1])box(o,s*b.w*.5,b.h*.55,0,.4,b.h*.62,b.d+.18,neonOf(b),neonOf(b),'#ffffff')
  box(o,0,b.h*.24,0,b.w*.62,.45,b.d+.18,neonOf(b),neonOf(b),'#ffffff');kind=3;break}
 case 'arch':{
  for(let s of [-1,1])box(o,s*b.w*.7,-1,0,b.w*.28,b.h*.78+1,b.d,fc,sc,lc,.9)
  for(let i=0;i<5;i++){
   let f=i/4,a=Math.PI*f
   box({...o,roll:(f-.5)*1.1},cos(a)*b.w*.7,b.h*(.74+.24*Math.sin(a)),0,b.w*.34,b.h*.09,b.d,i%2?sc:fc,sc,lc)
  }
  kind=9;box(o,0,b.h*.97,0,b.w*.3,.6,b.d+.15,lc,lc,lc);kind=3;break}
 case 'twin':{
  for(let s of [-1,1]){
   box(o,s*b.w*.52,-1,0,b.w*.46,b.h+1,b.d,fc,sc,lc,.86)
   box(o,s*b.w*.52,b.h-1,b.w*.4,1.6,b.d*.8,sc,sc,lc,.7)
  }
  box(o,0,b.h*.72,0,b.w*.6,b.h*.1,b.d*.7,sc,sc,lc)
  break}
 case 'dome':{
  box(o,0,-1,0,b.w,b.h*.62+1,b.d,fc,sc,lc,.96)
  prism(o,b.h*.6,b.h*.2,b.w*.92,b.d*.92,10,.78,cols)
  prism(o,b.h*.78,b.h*.17,b.w*.7,b.d*.7,10,.45,[lc,sc,lc])
  kind=9;box(o,0,b.h*.95,0,.3,b.h*.14,.3,lc,lc,lc,.15);kind=3;break}
 case 'slab':{
  box(o,0,-1,0,b.w,b.h+1,b.d*.62,fc,sc,lc,.92)
  for(let i=-2;i<=2;i++)box(o,i*b.w*.38,0,b.d*.34,.32,b.h,b.d*.2,sc,sc,lc,.95)
  break}
 case 'souk':{
  box(o,0,-1,0,b.w,b.h+1,b.d,'#b08254','#82603a','#e0bc84',.97)
  box(o,0,b.h-.5,0,b.w+.35,.65,b.d+.35,'#5d8a7a','#44685c','#8fb8a6',.98)
  if(b.tint%2)prism(o,b.h,b.h*.32,b.w*.5,b.d*.5,8,.25,['#4a9e8f','#2f6e62','#b8ffe8'])
  kind=9;box(o,0,b.h*.45,0,b.w+.12,.45,b.d+.12,'#ffca7a','#ffca7a','#ffe2ae');kind=3
  // Wind tower (barjeel) with open slots, old-town silhouette.
  box(o,b.w*.42,b.h,0,1.15,b.h*.52,1.15,'#c09a68','#8f6e44','#f0d4a0',.96)
  kind=9;for(let s of [-1,1])box(o,b.w*.42,b.h*1.38,s*.6,.8,b.h*.2,.12,neonOf(b),neonOf(b),'#ffffff');kind=3
  break}
 case 'villa':{
  box(o,0,-1,0,b.w,b.h*.72+1,b.d,'#e8dcc4','#c2b096','#fff6e0',.98)
  box(o,0,b.h*.7,0,b.w+.3,b.h*.34,b.d+.3,'#a85a3b','#7d4028','#d98a5e',.08)
  kind=9;box(o,0,b.h*.38,0,b.w+.1,.4,b.d+.1,'#ffe2ae','#ffe2ae','#fff0c0');kind=3;break}
 case 'minaret':{
  prism(o,-1,b.h*.78,b.w,b.d,10,.8,cols)
  prism(o,b.h*.76,b.h*.1,b.w*1.5,b.d*1.5,10,.9,[sc,sc,lc]) // balcony ring
  prism(o,b.h*.85,b.h*.15,b.w*.85,b.d*.85,10,.12,['#2e8e7a','#1d6354','#a8f0dc']) // cap
  kind=9;box(o,0,b.h*.99,0,.26,1.6,.26,neonOf(b),neonOf(b),'#ffffff');kind=3;break}
 case 'control':{
  prism(o,-1,b.h*.8,b.w*.62,b.d*.62,10,.72,cols)
  box(o,0,b.h*.8,0,b.w*1.25,b.h*.14,b.d*1.25,'#17384a','#102a3a','#7fd4e8',.55) // glass cab
  kind=9;box(o,0,b.h*.87,0,b.w*1.3,.45,b.d*1.3,neonOf(b),neonOf(b),'#ffffff')
  box(o,0,b.h*.95,0,.24,b.h*.12,.24,'#ff5a4d','#ff5a4d','#ffc0b8');kind=3;break}
 case 'terrace':{ // stacked cliffside tiers, each with lit edge + roof
  let n=6
  for(let i=0;i<n;i++){
   let f=i/n,k=1-f*.34
   box(o,(i%2?.7:-.7),-1+b.h*f,0,b.w*k,b.h/n+1,b.d*k,i%2?sc:fc,sc,lc,.96)
   kind=9;box(o,(i%2?.7:-.7),b.h*(f+1/n)-.35,b.d*k+.12,b.w*k,.34,.14,neonOf(b),neonOf(b),'#ffffff')
   box(o,(i%2?.7:-.7),b.h*(f+1/n)-.35,-b.d*k-.12,b.w*k,.34,.14,'#ffb02e','#ffb02e','#ffe2ae');kind=3
   box(o,(i%2?.7:-.7),b.h*(f+1/n)-.1,0,b.w*k+.3,.28,b.d*k+.3,'#3a2e26','#2a201a','#5d4a3a',.98) // tiled tier roof
  }
  break}
 case 'cliffhouse':{
  box(o,0,-1,0,b.w,b.h*.72+1,b.d,fc,sc,lc,.97)
  box(o,b.w*.24,b.h*.7,0,b.w*.72,b.h*.32,b.d*.8,sc,sc,lc,.94)
  box(o,0,b.h*.7,0,b.w+.4,.5,b.d+.4,'#4a3a30','#342820','#6e5848',.98)
  box(o,b.w*.24,b.h,0,b.w*.8,.5,b.d*.88,'#3a2e26','#2a201a','#5d4a3a',.98)
  kind=9;box(o,0,b.h*.42,b.d+.14,b.w*.8,.4,.12,neonOf(b),neonOf(b),'#ffffff');kind=3;break}
 case 'mono':{ // tower with a monorail slot punched through at mid-height
  box(o,0,-1,0,b.w,b.h*.44+1,b.d,fc,sc,lc,.94)
  for(let s of [-1,1])box(o,s*b.w*.72,b.h*.43,0,b.w*.28,b.h*.17,b.d,fc,sc,lc,.94)
  box(o,0,b.h*.6,0,b.w,b.h*.41,b.d,fc,sc,lc,.9)
  kind=9;box(o,0,b.h*.435,0,b.w+.16,.5,b.d+.16,neonOf(b),neonOf(b),'#ffffff')
  box(o,0,b.h*.6,0,b.w+.16,.5,b.d+.16,'#ffb02e','#ffb02e','#ffe2ae');kind=3
  dubaiBands(o,b,cols,5);break}
 case 'pagoda':{
  let n=5
  for(let i=0;i<n;i++){
   let f=i/n,k=1-f*.42
   box(o,0,-1+b.h*f,0,b.w*k,b.h/n*.82+1,b.d*k,i%2?sc:fc,sc,lc,.96)
   box(o,0,b.h*(f+.82/n),0,b.w*k+.9,b.h/n*.2,b.d*k+.9,'#6e2e2e','#4e2020','#a85a4a',.12) // upturned eave tier
   kind=9;box(o,0,b.h*(f+.82/n)-.3,b.d*k+.95,b.w*k+.9,.3,.14,'#ffb02e','#ffb02e','#ffe2ae');kind=3
  }
  kind=9;box(o,0,b.h,0,.3,3.2,.3,neonOf(b),neonOf(b),'#ffffff');kind=3;break}
 default:{
  box(o,0,-1,0,b.w,b.h+1,b.d,fc,sc,lc,.86)
  box(o,0,b.h-1.2,0,b.w*.8,1.4,b.d*.8,sc,sc,lc,.7)}
 }
 dubaiWindows(o,b,cols,detail,distEye)
 dubaiRoof(o,b,cols,detail,distEye)
 // Holographic billboard (generic glyph bars, no text/brands) on tall towers.
 if(b.h>27&&distEye<300&&dhash(b.x,b.z,99)<.55){
  let nc=neonOf(b),s=dhash(b.z,b.x,7)<.5?-1:1,by=b.h*(.55+dhash(b.x,b.z,5)*.25)
  kind=9
  box(o,0,by,s*(b.d+.55),Math.min(b.w*1.15,6.5),4.6,.16,nc,nc,nc)
  box(o,0,by,s*(b.d+.66),Math.min(b.w*.92,5.2),3.7,.1,'#0a1024','#0a1024','#141c3c')
  for(let r=0;r<3;r++)box(o,(dhash(b.x,r,3)-.5)*2,by+1.1-r*1.05,s*(b.d+.74),
   1.6+dhash(b.z,r,9)*2.6,.42,.07,r?nc:'#ffffff',r?nc:'#ffffff','#ffffff')
  kind=3
 }
 if(b.cq&&b.h>18&&distEye<330){ // vertical neon sign panel + corner edge trim
  let nc=neonOf(b),s=dhash(b.z,b.x,17)<.5?-1:1
  kind=9
  box(o,s*(b.w+.42),b.h*.34,0,.18,b.h*.52,1.15,nc,nc,'#ffffff')
  box(o,s*(b.w+.55),b.h*.34,0,.1,b.h*.44,.8,'#0a1024','#0a1024','#141c3c')
  for(let r=0;r<6;r++)box(o,s*(b.w+.62),b.h*(.16+r*.075),0,.07,.85,.5,r%2?nc:'#ffffff',r%2?nc:'#ffffff','#ffffff')
  for(let i of [-1,1])for(let j of [-1,1])box(o,i*b.w,b.h*.06,j*b.d,.16,b.h*.88,.16,nc,nc,'#ffffff')
  kind=3
 }
 // Sand drift banked against the podium (deterministic side, Dubai only).
 if(!b.cq&&distEye<260&&dhash(b.x*7,b.z*7,4)<.6){
  kind=8;let s=dhash(b.z,b.x,11)<.5?-1:1
  prism({...o,x:o.x+s*(b.w+2.6)*cos(o.yaw),z:o.z-s*(b.w+2.6)*sin(o.yaw),y:-.6,yaw:o.yaw+s*.4},
   0,1.6+dhash(b.x,b.z,6)*1.8,3.6,b.d*.95,7,.08,['#d9a05e','#bd8550','#eec27e']);kind=3
 }
}
let dubaiDetail=1
// type: 0 palm, 1 canopy, 2 cypress, 3 hedge (true kept as canopy).
function dubaiTree(x,z,h,type=0,map=5){
 if(dubaiDetail<2&&hypot(x-eye.x,z-eye.z)>300)return
 if(water(map,x,z))return
 let y=terrain(map,x,z),o={x,z,y:y-.3,yaw:x*.37+z*.19}
 kind=0
 if(type===true)type=1
 if(type===3){box(o,0,0,0,2.6,1.15,.85,'#2e6e3e','#1f522c','#4a9e5c',.85);return}
 box(o,0,0,0,.34,h,.34,'#7a4a28','#5d3820','#96603a',.62)
 if(type===1){
  box(o,0,h*.68,0,2.6,h*.52,2.6,'#2e7d46','#1f5c33','#57a864',.55)
  box(o,0,h*1.02,0,1.8,h*.44,1.8,'#3a9e57','#287a42','#74c98a',.35)
 }else if(type===2){
  prism(o,h*.25,h*.95,1.15,1.15,7,.12,['#1f5c33','#17452a','#3a8a52'])
 }else for(let i=0;i<8;i++){
  let t={...o,yaw:i*6.283/8+x}
  face([[0,h,0],[-1.3,h+1.1,3.2],[0,h-1.2,6.4],[1.3,h+1,3.2]].map(v=>local(t,...v)),i%2?'#1b7252':'#35a05e')
 }
}
function dubaiBoat(x,z,yaw,s=1){
 if(dubaiDetail<2&&hypot(x-eye.x,z-eye.z)>330)return
 let o={x,z,y:-1.35,yaw}
 kind=0
 box(o,0,0,0,1.5*s,1.1*s,4.6*s,'#e8eef2','#9fb4c0','#ffffff',.55)
 box(o,0,.9*s,-.6*s,1.1*s,1*s,2.2*s,'#2e6f8e','#1d4a63','#7fd4e8',.8)
 box(o,0,1*s,1.2*s,.14*s,7*s,.14*s,'#c9b896','#a08c66','#e8dcc0')
 face([local(o,0,7.8*s,1.2*s),local(o,0,1.6*s,1.2*s),local(o,0,1.6*s,4.6*s)],'#fff6e0')
 kind=9;box(o,0,.55*s,-4.4*s,1*s,.3*s,.3*s,'#ffca7a','#ffca7a','#ffe2ae');kind=0
}
function dubaiParked(x,z,yaw,color,map=5){
 if(dubaiDetail<2&&hypot(x-eye.x,z-eye.z)>240)return
 let o={x,z,y:terrain(map,x,z)+.55,yaw}
 kind=0
 box(o,0,0,0,1.05,.62,2.5,color,color,color,.9)
 box(o,0,.55,-.15,.88,.55,1.35,'#16283a','#101e2e','#4a7a96',.8)
 for(let i of [-1,1])for(let j of [-1,1])box(o,i*.95,-.55,j*1.55,.28,.62,.5,'#14181e','#0c0f14','#2c343e',.85)
 kind=9;box(o,0,.12,-2.52,.8,.2,.07,'#fff2c8','#fff2c8','#fffbe8');kind=0
}
function dubaiSign(x,z,yaw,map=5){
 if(dubaiDetail<2&&hypot(x-eye.x,z-eye.z)>280)return
 let o={x,z,y:terrain(map,x,z),yaw}
 kind=0
 box(o,0,0,0,.18,5.4,.18,'#6a7884','#4a5560','#94a4b2')
 box(o,0,4.1,0,2.6,1.25,.14,'#1d6e4a','#155238','#2e8e62')
 kind=9;box(o,0,4.55,-.1,2.1,.22,.06,'#ffffff','#ffffff','#ffffff')
 box(o,-.5,3.95,-.1,1.1,.18,.06,'#ffe9a8','#ffe9a8','#fff6d8');kind=0
}

// --- v4 cyberpunk arena layer: avenues + elevated ring/diagonal
// expressways with neon light trails, enclosing sandstone arena wall
// with road gates, neon arches, plaza combat rings, sand lots/drifts.
// Visual only (collision blocks are the pillars/grandstands/buildings);
// distance-culled so Canvas2D stays sane, WebGL gets the full glow.
function dubaiCyber(detail=1){
 const neon=dubaiNeon,far=(x,z,d)=>detail<2&&hypot(x-eye.x,z-eye.z)>d
 const tNow=(typeof performance!=='undefined'?performance.now():0)/1000
 // Ground avenues flanking downtown (x=+-64) + cross avenues (z=+-64).
 kind=1
 for(let s of [-1,1])for(let z=-276;z<276;z+=24){
  if(far(64*s,z+12,430))continue
  box({x:64*s,y:terrain(5,64*s,z+12)-.3,z:z+12},0,0,0,7.5,.32,12.4,'#23242e','#1b1c26','#30323e')
 }
 for(let t of [-1,1])for(let x=-96;x<96;x+=24){
  if(far(x+12,64*t,430))continue
  box({x:x+12,y:terrain(5,x+12,64*t)-.3,z:64*t},0,0,0,12.4,.32,7.5,'#23242e','#1b1c26','#30323e')
 }
 // Neon lane lines + moving light trails on highways and avenues.
 kind=9
 for(let s of [-1,1])for(let z=-280;z<=280;z+=20){
  if(far(64*s,z,380))continue
  box({x:64*s-7.2,y:terrain(5,64*s,z)+.08,z},0,0,0,.26,.09,6,neon[0],neon[0],neon[0])
  box({x:64*s+7.2,y:terrain(5,64*s,z)+.08,z},0,0,0,.26,.09,6,neon[1],neon[1],neon[1])
 }
 for(let i=0;i<26;i++){ // light trails streaming down the main highway
  let z=((i*47+tNow*46)%560)-280,s=i%2?1:-1
  if(far(8*s,z,420))continue
  box({x:8*s,y:terrain(5,0,z)+.35,z},0,0,0,.5,.22,7,s>0?neon[0]:neon[1],s>0?neon[0]:neon[1],'#ffffff')
 }
 for(let i=0;i<18;i++){
  let z=((i*61+tNow*38)%552)-276,s=i%2?1:-1
  if(far(64*s,z,420))continue
  box({x:64*s,y:terrain(5,64*s,z)+.35,z},0,0,0,.45,.2,6,s>0?neon[2]:neon[3],s>0?neon[2]:neon[3],'#ffffff')
 }
 // Elevated ring expressway (r=132, deck y~21) + diagonal expressways
 // from the arena plaza to the corners, on neon-lit pylons.
 kind=3
 for(let i=0;i<48;i++){
  let a=i*Math.PI/24,x=cos(a)*132,z=sin(a)*132
  if(far(x,z,520))continue
  let o={x,y:20.6+2.4*sin(a*2),z,yaw:-a}
  box(o,0,0,0,5.2,.7,8.8,'#2a2c3a','#1e202c','#3c3f52')
  kind=9
  box(o,-5.1,.45,0,.3,.3,8.8,neon[i%2],neon[i%2],neon[i%2])
  box(o,5.1,.45,0,.3,.3,8.8,neon[(i+1)%2],neon[(i+1)%2],neon[(i+1)%2])
  kind=3
  if(i%4===0&&!far(x,z,360)){
   let gy=water(5,x,z)?-1.5:terrain(5,x,z)
   box({x,y:gy,z},0,0,0,1.5,o.y-gy,1.5,'#4a4258','#38304a','#665c7c')
   kind=9;box({x,y:gy+3,z},0,0,0,1.7,.5,1.7,neon[4],neon[4],neon[4]);kind=3
  }
 }
 for(let s of [-1,1])for(let t of [-1,1])for(let k=0;k<9;k++){
  let d=58+k*21,x=s*d*.707,z=t*d*.707
  if(far(x,z,520))continue
  let o={x,y:17+k*1.15,z,yaw:s*t*.785}
  box(o,0,0,0,4.6,.65,10.6,'#2a2c3a','#1e202c','#3c3f52')
  kind=9;box(o,-4.5,.42,0,.28,.28,10.6,neon[k%2],neon[k%2],neon[k%2])
  box(o,4.5,.42,0,.28,.28,10.6,neon[(k+1)%2],neon[(k+1)%2],neon[(k+1)%2]);kind=3
  if(k%3===1&&!far(x,z,340)){
   let gy=water(5,x,z)?-1.5:terrain(5,x,z)
   box({x,y:gy,z},0,0,0,1.4,o.y-gy,1.4,'#4a4258','#38304a','#665c7c')
  }
 }
 // Neon arches over the highways (combat-lane gates / choke markers).
 for(let z of [-196,-72,72,196]){
  if(far(0,z,460))continue
  let y=terrain(5,0,z)
  for(let s of [-1,1]){
   box({x:20*s,y,z},0,0,0,1.1,17,1.1,'#3a3450','#2a2640','#544c70')
   kind=9;box({x:20*s,y:y+8,z},0,0,0,1.3,15,.5,neon[0],neon[0],neon[0]);kind=3
  }
  box({x:0,y:y+16.4,z},0,0,0,21,1.15,1.15,'#3a3450','#2a2640','#544c70')
  kind=9;box({x:0,y:y+15.6,z},0,0,0,20,.5,.5,neon[1],neon[1],neon[1])
  box({x:0,y:y+17.8,z},0,0,0,3.2,1.5,.4,neon[2],neon[2],'#ffffff');kind=3
 }
 // Enclosing sandstone arena wall with neon crown + road gates.
 for(let side=0;side<4;side++)for(let i=-11;i<12;i++){
  let c=i*25,x=side<2?c:(side===2?-286:286),z=side<2?(side===0?-286:286):c
  let gate=side<2?Math.abs(c)<30:Math.abs(Math.abs(c)-150)<30
  if(gate)continue
  let gy=water(5,x,z)?-1.5:terrain(5,x,z),o={x,y:gy-1,z,yaw:side<2?0:Math.PI/2}
  if(!far(x,z,560))box(o,0,0,0,12.6,10.5,2.2,'#a87c4c','#84603a','#cfa468',.92)
  kind=9;box(o,0,10.6,0,12.6,.55,2.5,neon[(i+side)%2],neon[(i+side)%2],neon[(i+side)%2]);kind=3
 }
 for(let [gx,gz] of [[0,-286],[0,286],[-286,-150],[-286,150],[286,-150],[286,150]]){
  if(far(gx,gz,560))continue
  let gy=water(5,gx,gz)?-1.5:terrain(5,gx,gz),alongX=gz===286||gz===-286
  for(let s of [-1,1]){
   let x=alongX?gx+26*s:gx,z=alongX?gz:gz+26*s
   box({x,y:gy-1,z},0,0,0,3,21,3,'#8a653e','#6b4e30','#b8905c')
   kind=9;box({x,y:gy+20.4,z},0,0,0,3.4,1.1,3.4,neon[2],neon[2],'#ffffff');kind=3
  }
 }
 // Central arena plaza: neon combat rings around the spire.
 kind=9
 for(let [r,nc] of [[30,neon[0]],[38,neon[1]],[46,neon[2]]])
  prism({x:0,z:0,y:terrain(5,0,0)+.32,yaw:0},0,.28,r,r,36,.985,[nc,nc,nc])
 kind=3
 // Sand lots and drift fields in the sand/park districts.
 kind=8
 for(let s of [1,-1])for(let i=0;i<16;i++){
  let x=s*(140+((i*53)%128)),z=s*(140+((i*71)%128))
  if(water(5,x,z)||far(x,z,400))continue
  prism({x,z,y:terrain(5,x,z)-.5,yaw:i*2.3},0,2.2+(i%4)*1.3,13+(i%3)*5,8+(i%4)*3,7,.05,
   ['#dfa963','#c48c4e','#f2cd8a'])
 }
 for(let i=0;i<14;i++)for(let t of [-1,1]){
  let x=-252+i*39,z=262*t
  if(far(x,z,460))continue
  prism({x,z,y:terrain(5,x,z)-.8,yaw:i*1.3},0,4.5+(i%3)*2,17,10,7,.05,
   ['#dfa963','#c48c4e','#f2cd8a'])
 }
 kind=0
}

// --- v4 iconic Dubai layer (original procedural interpretations):
// fountain plaza jets, sail-hotel causeways, palm frond/crescent sand
// readable from above, eye bridges over the creek, elevated metro with
// stations + moving train, airport runway. Visual only, LOD-culled.
function dubaiIcons(detail=1){
 const neon=dubaiNeon,far=(x,z,d)=>detail<2&&hypot(x-eye.x,z-eye.z)>d
 const tNow=(typeof performance!=='undefined'?performance.now():0)/1000
 // Fountain plaza: concentric jet rings around the spire.
 kind=9
 for(let ring=0;ring<3;ring++){
  let r=13+ring*5.5,n=14+ring*6
  for(let i=0;i<n;i++){
   let a=i*6.283/n+ring*.4,x=cos(a)*r,z=sin(a)*r
   if(far(x,z,320))continue
   let hgt=3.2+2.6*Math.abs(sin(tNow*1.4+i*.7+ring))
   box({x,y:terrain(5,0,0)+.4,z,yaw:-a},0,0,0,.32,hgt,.32,
    ring%2?neon[1]:neon[0],ring%2?neon[1]:neon[0],'#ffffff')
  }
 }
 kind=3
 // Sail-hotel causeways: road decks over the lagoon to each palm island,
 // neon-edged, on pylons; island sand apron under the sail tower.
 for(let s of [-1,1]){
  for(let x=104;x<188;x+=14){
   if(far(s*x,0,480))continue
   box({x:s*x,y:2.2,z:0},0,0,0,7.2,.6,6.4,'#2a2c3a','#1e202c','#3c3f52')
   kind=9;box({x:s*x,y:2.85,z:-6.2},0,0,0,7.2,.3,.3,neon[0],neon[0],neon[0])
   box({x:s*x,y:2.85,z:6.2},0,0,0,7.2,.3,.3,neon[1],neon[1],neon[1]);kind=3
   if(x%28===20)box({x:s*x,y:-1.5,z:0},0,0,0,1.4,3.8,1.4,'#4a4258','#38304a','#665c7c')
  }
  kind=8;prism({x:188*s,z:0,y:.2,yaw:0},0,1.1,17,17,20,.97,['#e2bc7e','#c9a05e','#f2d49c']);kind=3
  // Palm fronds + crescent in sand, clear from above.
  kind=8
  for(let f=0;f<5;f++){
   let a=(f-2)*.52
   for(let k=1;k<=4;k++){
    let r=13+k*10.5,x=188*s-s*cos(a+(k-1)*.13)*r,z=sin(a+(k-1)*.13)*r
    if(far(x,z,520))continue
    prism({x,z,y:.1,yaw:-a},0,.9,7.5,4.6,8,.94,['#e2bc7e','#c9a05e','#f2d49c'])
   }
  }
  for(let i=0;i<16;i++){
   let a=(i/15-.5)*2.3,x=188*s+s*cos(a)*80,z=sin(a)*80
   if(far(x,z,560))continue
   prism({x,z,y:.1,yaw:-a},0,1,8.6,5,8,.94,['#e2bc7e','#c9a05e','#f2d49c'])
  }
  kind=3
 }
 // Eye bridges over the creek: vertical neon ring + deck (rotational pair).
 for(let s of [-1,1]){
  let cx=122*s,cz=26*sin(cx*.011)+8*sin(cx*.027)
  if(far(cx,cz,560))continue
  box({x:cx,y:1.6,z:cz},0,0,0,4.6,.7,21,'#2a2c3a','#1e202c','#3c3f52')
  for(let i=0;i<20;i++){
   let a=i*Math.PI/10,x=cx+cos(a)*17,y=19+sin(a)*17
   kind=i%2?9:3
   box({x,y,z:cz,yaw:0,roll:a},0,0,0,5.6,1.15,1.15,
    i%2?neon[0]:'#3a3450',i%2?neon[0]:'#2a2640',i%2?'#ffffff':'#544c70')
  }
  kind=3
  for(let t of [-1,1])box({x:cx+15*t,y:-1.5,z:cz},0,0,0,1.8,7,1.8,'#4a4258','#38304a','#665c7c')
 }
 // Elevated metro along the highway (x=29): track, pylons, stations
 // with canopies, and a moving neon-window train.
 kind=3
 for(let z=-272;z<272;z+=16){
  if(far(29,z+8,500))continue
  box({x:29,y:13.6,z:z+8},0,0,0,2.6,.55,8.2,'#33364a','#262838','#4a4e66')
  kind=9;box({x:26.3,y:14.1,z:z+8},0,0,0,.24,.24,8.2,neon[0],neon[0],neon[0]);kind=3
  if(z%48===0&&!far(29,z,380))box({x:29,y:terrain(5,29,z),z},0,0,0,1.3,13.6-terrain(5,29,z),1.3,'#4a4258','#38304a','#665c7c')
 }
 for(let z of [-196,-64,64,196]){
  if(far(29,z,500))continue
  let y=terrain(5,29,z)
  box({x:29,y:12.2,z},0,0,0,5.4,.7,17,'#8a7a62','#6b5d49','#c9b896') // platform
  for(let s of [-1,1])box({x:29+4.6*s,y:12.8,z},0,0,0,.5,5.4,.5,'#3a3450','#2a2640','#544c70')
  box({x:29,y:18,z},0,0,0,6.4,.5,18,'#2c2a44','#201e34','#464266') // canopy
  kind=9;box({x:29,y:17.4,z},0,0,0,6.6,.4,18.2,neon[1],neon[1],neon[1])
  box({x:29,y:15.6,z},0,0,0,.3,1.6,7,neon[2],neon[2],'#ffffff');kind=3 // station sign band
 }
 { // train: sleek cars streaming the line, wraps at the gates
  let tz=((tNow*34)%544)-272
  if(!far(29,tz,560)){
   for(let c=0;c<4;c++){
    let o={x:29,y:14.6,z:tz-c*13}
    box(o,0,0,0,2.1,2.5,6,'#dfe6ee','#aebcc8','#ffffff',.72)
    kind=9;box(o,0,1.5,0,2.2,.85,5.8,neon[0],neon[0],'#ffffff')
    box(o,0,.35,0,2.2,.4,5.8,neon[1],neon[1],neon[1]);kind=3
   }
  }
 }
 // Airport runway in the sand district (rotational pair) + threshold lights.
 for(let s of [1,-1]){
  let cx=224*s,cz=158*s
  if(far(cx,cz,560)||water(5,cx,cz))continue
  let o={x:cx,y:terrain(5,cx,cz)+.15,z:cz,yaw:s*.6}
  kind=1;box(o,0,0,0,7,.3,42,'#23242e','#1b1c26','#30323e');kind=9
  for(let i=-5;i<=5;i++)for(let e of [-1,1])
   box(o,6.8*e,.35,i*8,.4,.3,2.2,neon[2],neon[2],'#ffffff')
  for(let i=-4;i<=4;i++)box(o,0,.35,i*9.5,.55,.3,4.4,'#ffffff','#ffffff','#ffffff')
  kind=3
 }
 kind=0
}
function dubaiScenery(detail=1){
 dubaiDetail=detail
 // Graded segmented highways following the terrain (bridge over creek),
 // with sidewalks, lane dashes, crosswalks and signs.
 kind=1
 for(let z=-288;z<288;z+=24){
  let y=terrain(5,0,z+12)
  box({x:0,y:y-.32,z:z+12},0,0,0,17,.34,12.4,'#2c2f3a','#23262f','#3a3e4a')
  for(let s of [-1,1])box({x:19.6*s,y:terrain(5,19.6*s,z+12)-.14,z:z+12},0,0,0,2.4,.3,12.4,'#b8a888','#97876a','#d8c8a4')
 }
 for(let t of [-1,1])for(let x=-216;x<216;x+=24){
  let y=terrain(5,x+12,150*t)
  box({x:x+12,y:y-.32,z:150*t},0,0,0,12.4,.34,16,'#2c2f3a','#23262f','#3a3e4a')
  for(let s of [-1,1])box({x:x+12,y:terrain(5,x+12,150*t+18.6*s)-.14,z:150*t+18.6*s},0,0,0,12.4,.3,2.4,'#b8a888','#97876a','#d8c8a4')
 }
 for(let t of [-1,1])for(let q=0;q<4;q++)for(let i=0;i<5;i++){
  let a=q*Math.PI/2+i*.22,x=cos(a)*36,z=150*t+sin(a)*36
  box({x,y:terrain(5,x,z)-.1+i*.12,z,yaw:-a},0,0,0,4.6,.35,7,'#333743','#282c36','#454b5a')
 }
 kind=9
 for(let z=-280;z<=280;z+=16)for(let s of [-1,1])
  box({x:8.5*s,y:terrain(5,0,z)+.06,z},0,0,0,.28,.08,3.4,'#ffe9a8','#ffe9a8','#fff6d8')
 for(let x=-208;x<=208;x+=16)for(let t of [-1,1])if(Math.abs(x)>22)
  box({x,y:terrain(5,x,150*t)+.06,z:150*t},0,0,0,3.4,.08,.28,'#ffe9a8','#ffe9a8','#fff6d8')
 // Crosswalks at both interchanges.
 for(let t of [-1,1])for(let i=-3;i<=3;i++){
  box({x:i*4.4,y:terrain(5,0,150*t-24)+.07,z:150*t-24},0,0,0,1.5,.07,3.2,'#f2f2ea','#f2f2ea','#ffffff')
  box({x:i*4.4,y:terrain(5,0,150*t+24)+.07,z:150*t+24},0,0,0,1.5,.07,3.2,'#f2f2ea','#f2f2ea','#ffffff')
 }
 kind=0
 for(let z=-264;z<=264;z+=36)for(let s of [-1,1]){
  if(Math.abs(Math.abs(z)-150)<24||detail<2&&hypot(18*s-eye.x,z-eye.z)>300)continue
  let y=terrain(5,18*s,z)
  box({x:18*s,y,z},0,0,0,.22,7,.22,'#4a5560','#37424c','#6a7884')
  kind=9;box({x:18*s,y:y+7,z},0,0,0,.65,.4,.65,'#ffca7a','#ffca7a','#ffe2ae');kind=0
 }
 for(let t of [-1,1]){dubaiSign(23,150*t-34,0);dubaiSign(-23,150*t+34,Math.PI)}
 dubaiSign(23,-96,0);dubaiSign(-23,96,Math.PI)
 // Parked cars along the downtown side streets.
 const carCols=['#c8ccd2','#8e2f2f','#2e4a6e','#3a3f46','#d8d2c4','#5e7a8a','#a86a2e']
 for(let z=-252;z<=252;z+=42)for(let s of [-1,1]){
  if(Math.abs(Math.abs(z)-150)<30||Math.abs(z)<34)continue
  dubaiParked(25.5*s,z+(s>0?13:0),s>0?0:Math.PI,carCols[Math.abs(z/42+s*3)%7|0])
 }
 // Creek bridge rails and pylons on the main highway.
 kind=3
 let bridgeY=terrain(5,0,0)
 for(let s of [-1,1]){
  box({x:17.4*s,y:bridgeY+.2,z:0},0,0,0,.4,1.6,24,'#8a9aa6','#667684','#c2d2dc')
  box({x:12*s,y:-1.6,z:0},0,0,0,2.2,bridgeY+1.8,3,'#7a8a96','#5a6a76','#aabcc6',.85)
 }
 // Plaza pool ring around the spire.
 kind=2
 prism({x:0,z:0,y:terrain(5,0,0)+.04,yaw:0},0,.22,24,24,24,.99,['#1f8fa8','#1b7f96','#ffb347'])
 kind=1
 prism({x:0,z:0,y:terrain(5,0,0)+.12,yaw:0},0,.2,19,19,24,.99,['#c9a86a','#a8874f','#e8d0a0'])
 // Sunset reflection streaks on creek, lakes, lagoons and marina basins.
 kind=9
 for(let x=-250;x<=250;x+=22){
  if(Math.abs(x)<26)continue
  let cz=26*sin(x*.011)+8*sin(x*.027)
  box({x,y:-1.28,z:cz+((x*7)%9)-4,yaw:.3*sin(x)},0,0,0,5.5,.07,.55,x%44?'#22e6ff':'#ff2ea6',x%44?'#22e6ff':'#ff2ea6','#ffffff')
 }
 for(let s of [-1,1])for(let i=0;i<10;i++){
  let a=i*6.283/10+s
  box({x:188*s+cos(a)*70,y:-1.28,z:sin(a)*70,yaw:-a},0,0,0,6,.07,.6,'#ff9a4d','#ff9a4d','#ffc27a')
 }
 for(let [cx,cz] of [[-198,198],[198,-198],[168,-84],[-168,84]])for(let i=0;i<8;i++){
  let a=i*6.283/8
  box({x:cx+cos(a)*26,y:-1.28,z:cz+sin(a)*26,yaw:-a},0,0,0,5,.07,.55,'#ff9a4d','#ff9a4d','#ffc27a')
 }
 kind=0
 // Trees, denser and varied: highway palms + cypress, creek banks, lake
 // shores, palm islands, marina, park hills, souk, hedges.
 for(let z=-268;z<=268;z+=15)for(let s of [-1,1])
  if(Math.abs(Math.abs(z)-150)>23)dubaiTree(22.5*s,z+(s>0?7:0),7.5+((z*13)%3),((z/15|0)%5===0)?2:0)
 for(let x=-248;x<=248;x+=17){
  if(Math.abs(x)<30)continue
  let cz=26*sin(x*.011)+8*sin(x*.027)
  for(let t of [-1,1])if(!water(5,x,cz+23*t))dubaiTree(x,cz+23*t,7+((x*7)%3),t>0?1:0)
 }
 for(let [lx,lz] of [[168,-84],[-168,84]]){
  for(let i=0;i<22;i++){
   let a=i*6.283/22,r=41+(i%3)*4
   dubaiTree(lx+cos(a)*r,lz+sin(a)*r,7+(i%4),i%3===0?1:i%5===0?2:0)
  }
  for(let i=0;i<10;i++){
   let a=i*6.283/10+.4
   dubaiTree(lx+cos(a)*54,lz+sin(a)*54,6.5,3)
  }
 }
 for(let s of [-1,1]){
  for(let i=0;i<20;i++){let a=i*6.283/20;dubaiTree(188*s+cos(a)*47,sin(a)*47,8+(i%3),i%3===0?1:0)}
  for(let i=0;i<14;i++){let a=(i/13-.5)*2.1;dubaiTree(188*s+s*cos(a)*72,sin(a)*72,7.5+(i%4),0)}
  for(let f=0;f<5;f++)for(let k=0;k<3;k++){
   let a=(f-2)*.52+k*.1,r=22+k*11
   dubaiTree(188*s-s*cos(a)*r+4,sin(a)*r+4,6.5,0)
  }
 }
 for(let [cx,cz] of [[-198,198],[198,-198]])for(let i=0;i<18;i++){
  let a=-1.6+i*.19
  dubaiTree(cx+cos(a)*60,cz+sin(a)*60,7.5+(i%3),i%4===0?1:i%6===0?2:0)
 }
 for(let s of [1,-1])for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  let x=s*(146+i*18+((i*31+j*17)%9)),z=s*(146+j*18+((i*13+j*29)%9))
  if(Math.abs(x)<282&&Math.abs(z)<282&&!water(5,x,z))
   dubaiTree(x,z,7+((i+j)%4),(i+j)%5===0?2:1)
 }
 for(let sx of [-1,1])for(let sz of [-1,1])for(let i=0;i<8;i++)
  dubaiTree(sx*(88+i*8),sz*(54+(i%3)*17),6.5,i%3===0?3:i%2)
 for(let i=0;i<16;i++){let a=i*6.283/16;dubaiTree(cos(a)*27,sin(a)*27,6.5,i%2?3:0)} // plaza ring
 // Boats: marina basins, lagoons, lakes, creek.
 for(let [cx,cz] of [[-198,198],[198,-198]])for(let i=0;i<9;i++){
  let a=i*6.283/9+cx
  dubaiBoat(cx+cos(a)*(24+(i%3)*9),cz+sin(a)*(24+(i%3)*9),-a+1.57,.9+(i%3)*.25)
 }
 for(let s of [-1,1])for(let i=0;i<6;i++){
  let a=i*6.283/6+s*2
  dubaiBoat(188*s+cos(a)*70,sin(a)*70,-a+1.57,1)
 }
 for(let [lx,lz] of [[168,-84],[-168,84]])for(let i=0;i<5;i++){
  let a=i*6.283/5+lx
  dubaiBoat(lx+cos(a)*17,lz+sin(a)*17,-a+1.57,.8)
 }
 for(let x of [-150,-70,70,150])dubaiBoat(x,26*sin(x*.011)+8*sin(x*.027),x>0?1.57:-1.57,.85)
 // Desert dune ridges on park corners and outer rims, seated on terrain.
 kind=8
 for(let s of [1,-1])for(let i=0;i<12;i++){
  let x=s*(196+((i*47)%82)),z=s*(196+((i*61)%82))
  if(!water(5,x,z))prism({x,z,y:terrain(5,x,z)-1,yaw:i*1.7},0,7+(i%4)*2.4,17+(i%3)*6,11+(i%4)*4,7,.06,
   ['#d9a05e','#bd8550','#eec27e'])
 }
 for(let i=0;i<10;i++)for(let t of [-1,1]){
  let x=-240+i*53,z=278*t
  prism({x,z,y:terrain(5,x,z)-1,yaw:i},0,8+(i%3)*3,24,13,7,.06,['#d9a05e','#bd8550','#eec27e'])
 }
 kind=0
 dubaiCyber(detail)
 dubaiIcons(detail)
}

// --- Neon Chongqing scenery (original procedural): converging-river
// bridges (arch / suspension / double-deck), sky bridges, monorail through
// buildings, cable cars, switchback cliff roads, stair terraces, port
// cranes/docks, mist banks, vertical signs, trees, boats. Visual only.
function cqScenery(detail=1){
 dubaiDetail=detail
 const neon=dubaiNeon,far=(x,z,d)=>detail<2&&hypot(x-eye.x,z-eye.z)>d
 const tNow=(typeof performance!=='undefined'?performance.now():0)/1000
 const deck=(x,y,z,w,d,yaw=0,col='#2a2c3a')=>{kind=3;box({x,y,z,yaw},0,0,0,w,.7,d,col,'#1e202c','#454a66')}
 const pylon=(x,z,top)=>{let gy=water(6,x,z)?-2:terrain(6,x,z);kind=3;box({x,y:gy,z},0,0,0,1.6,top-gy,1.6,'#4a4258','#38304a','#665c7c')}
 // Avenue + ring + outer-ring road decks following graded terrain.
 kind=1
 for(let z=-288;z<288;z+=24){let y=terrain(6,0,z+12);box({x:0,y:y-.32,z:z+12},0,0,0,15,.34,12.4,'#262833','#1c1e28','#363a48')}
 for(let x=-288;x<288;x+=24){let y=terrain(6,x+12,0);box({x:x+12,y:y-.32,z:0},0,0,0,12.4,.34,15,'#262833','#1c1e28','#363a48')}
 for(let i=0;i<64;i++){
  let a=i*Math.PI/32,x=cos(a)*150,z=sin(a)*150
  if(far(x,z,540))continue
  deck(x,terrain(6,x,z)-.3,z,7.6,15,-a)
  kind=9;box({x,y:terrain(6,x,z)+.25,z,yaw:-a},-7.4,0,0,.3,.3,15,neon[i%2],neon[i%2],neon[i%2])
  box({x,y:terrain(6,x,z)+.25,z,yaw:-a},7.4,0,0,.3,.3,15,neon[(i+1)%2],neon[(i+1)%2],neon[(i+1)%2]);kind=3
  if(i%8===0)pylon(x,z,terrain(6,x,z))
 }
 for(let i=0;i<72;i++){
  let a=i*Math.PI/36,x=cos(a)*228,z=sin(a)*228
  if(far(x,z,560))continue
  deck(x,terrain(6,x,z)-.3,z,6.4,20,-a)
  if(i%9===0)pylon(x,z,terrain(6,x,z))
 }
 // Bridges over the river arms: arch, suspension and double-deck types.
 const bridge=(cx,cz,yaw,type)=>{
  if(far(cx,cz,580))return
  let y=26
  deck(cx,y,cz,5.5,34,yaw)
  if(type===2)deck(cx,y+7,cz,4.6,34,yaw,'#33364a') // double deck
  kind=9
  box({x:cx,y:y+.7,z:cz,yaw},-5.4,0,0,.32,.32,34,neon[0],neon[0],neon[0])
  box({x:cx,y:y+.7,z:cz,yaw},5.4,0,0,.32,.32,34,neon[1],neon[1],neon[1]);kind=3
  if(type===0){ // arch ribs
   for(let i=0;i<13;i++){
    let f=i/12,off=(f-.5)*62,ay=y-4+Math.sin(f*Math.PI)*17
    for(let s of [-1,1])box({x:cx+sin(yaw)*off+cos(yaw)*5.6*s,y:ay,z:cz+cos(yaw)*off-sin(yaw)*5.6*s,yaw,roll:(f-.5)*1.5},0,0,0,.8,1.1,6.4,i%2?'#ff5a3c':'#c23a2e','#8e2a20','#ff9a7a')
   }
  }else{ // suspension towers + cables
   for(let e of [-1,1])for(let s of [-1,1]){
    let tx=cx+sin(yaw)*26*e+cos(yaw)*6*s,tz=cz+cos(yaw)*26*e-sin(yaw)*6*s
    box({x:tx,y:-2,z:tz},0,0,0,1.7,y+24,1.7,'#3a3450','#2a2640','#5d5480')
    kind=9;box({x:tx,y:y+22,z:tz},0,0,0,2,.8,2,neon[2],neon[2],'#ffffff');kind=3
   }
   kind=9
   for(let i=0;i<=16;i++){
    let f=i/16,off=(f-.5)*52,cy=y+3+Math.pow(Math.abs(f-.5)*2,2)*19
    for(let s of [-1,1])box({x:cx+sin(yaw)*off+cos(yaw)*6*s,y:cy,z:cz+cos(yaw)*off-sin(yaw)*6*s,yaw},0,0,0,.22,.22,3.4,neon[0],neon[0],'#ffffff')
   }
   kind=3
  }
  pylon(cx+sin(yaw)*30,cz+cos(yaw)*30,y);pylon(cx-sin(yaw)*30,cz-cos(yaw)*30,y)
 }
 // River arms run along z=+-.55x; bridges cross them perpendicular-ish.
 for(let s of [-1,1])for(let t of [-1,1]){
  bridge(150*s,82.5*s*t,Math.atan2(1,.55*t)+(s<0?Math.PI:0),s*t>0?0:1)
  bridge(228*s,125.4*s*t,Math.atan2(1,.55*t)+(s<0?Math.PI:0),2)
  bridge(96*s,52.8*s*t,Math.atan2(1,.55*t)+(s<0?Math.PI:0),1)
 }
 // Sky bridges: horizontal decks linking the central towers + clusters.
 const skyBridge=(x1,z1,x2,z2,y)=>{
  let mx=(x1+x2)/2,mz=(z1+z2)/2,len=hypot(x2-x1,z2-z1),yaw=Math.atan2(x2-x1,z2-z1)
  if(far(mx,mz,560))return
  deck(mx,y,mz,3.2,len/2,yaw,'#2e3a4e')
  kind=9
  box({x:mx,y:y+.8,z:mz,yaw},-3.1,0,0,.3,.5,len/2,neon[0],neon[0],'#ffffff')
  box({x:mx,y:y+.8,z:mz,yaw},3.1,0,0,.3,.5,len/2,neon[1],neon[1],'#ffffff')
  for(let f=-.4;f<=.41;f+=.2)box({x:mx+sin(yaw)*len*f,y:y+1.6,z:mz+cos(yaw)*len*f,yaw},0,0,0,2.6,1.7,.18,'#7df3ff','#7df3ff','#ffffff')
  kind=3
 }
 skyBridge(42,42,42,-42,86);skyBridge(-42,42,-42,-42,86)
 skyBridge(42,42,-42,42,80);skyBridge(42,-42,-42,-42,80)
 skyBridge(42,42,68,34,70);skyBridge(-42,-42,-68,-34,70)
 skyBridge(176,196,128,128,92);skyBridge(-176,-196,-128,-128,92)
 skyBridge(196,-150,150,-104,88);skyBridge(-196,150,-150,104,88)
 // Monorail: elevated loop through the mono towers, moving train.
 kind=3
 for(let i=0;i<72;i++){
  let a=i*Math.PI/36,x=cos(a)*186,z=sin(a)*186,y=58+9*sin(a*2)
  if(far(x,z,560))continue
  box({x,y,z,yaw:-a},0,0,0,2.4,.55,16.4,'#33364a','#262838','#4a4e66')
  kind=9;box({x,y:y+.55,z,yaw:-a},-2.3,0,0,.24,.24,16.4,neon[3],neon[3],neon[3]);kind=3
  if(i%9===0)pylon(x,z,y)
 }
 {let a=(tNow*.045)%6.283,x=cos(a)*186,z=sin(a)*186,y=58+9*sin(a*2)+2.2
  if(!far(x,z,580))for(let c=0;c<4;c++){
   let aa=a-c*.07,o={x:cos(aa)*186,y:58+9*sin(aa*2)+2.2,z:sin(aa)*186,yaw:-aa}
   box(o,0,0,0,2.1,2.5,6,'#dfe6ee','#aebcc8','#ffffff',.72)
   kind=9;box(o,0,1.5,0,2.2,.85,5.8,neon[0],neon[0],'#ffffff')
   box(o,0,.35,0,2.2,.4,5.8,neon[1],neon[1],neon[1]);kind=3
  }}
 // Cable cars across the rivers (two lines, moving cabins).
 for(let [x1,z1,x2,z2] of [[70,120,150,40],[-70,-120,-150,-40],[120,-70,40,-150],[-120,70,-40,150]]){
  let y1=terrain(6,x1,z1)+26,y2=terrain(6,x2,z2)+26
  for(let [tx,tz,ty] of [[x1,z1,y1],[x2,z2,y2]]){
   if(far(tx,tz,540))continue
   box({x:tx,y:terrain(6,tx,tz),z:tz},0,0,0,1.2,ty-terrain(6,tx,tz),1.2,'#4a4258','#38304a','#665c7c')
   kind=9;box({x:tx,y:ty,z:tz},0,0,0,2.6,.7,2.6,neon[2],neon[2],'#ffffff');kind=3
  }
  kind=9
  for(let i=0;i<=14;i++){
   let f=i/14,x=x1+(x2-x1)*f,z=z1+(z2-z1)*f,y=y1+(y2-y1)*f-Math.sin(f*Math.PI)*5
   if(!far(x,z,540))box({x,y,z},0,0,0,.18,.18,.18,'#cfe8f2','#cfe8f2','#ffffff')
  }
  kind=3
  for(let c=0;c<3;c++){
   let f=((tNow*.03+c/3)%1),x=x1+(x2-x1)*f,z=z1+(z2-z1)*f,y=y1+(y2-y1)*f-Math.sin(f*Math.PI)*5-4.4
   if(far(x,z,540))continue
   box({x,y,z},0,0,0,1.9,2.3,1.9,'#e84a6e','#b83252','#ffb8c8',.86)
   kind=9;box({x,y:y+1.1,z},0,0,0,2,.7,2,neon[0],neon[0],'#ffffff');kind=3
   box({x,y:y+2.3,z},0,0,0,.24,2.2,.24,'#8a94a0','#646e78','#c2ccd4')
  }
 }
 // Switchback cliff roads + stair/escalator terraces on the mountains.
 for(let s of [1,-1])for(let k=0;k<7;k++){
  let x=s*(128+k*13),z=s*(196-k*9),y=terrain(6,x,z)
  if(far(x,z,480))continue
  deck(x,y+.4,z,5,13,s*.7)
  kind=9;box({x,y:y+1.1,z,yaw:s*.7},-4.8,0,0,.28,.28,13,neon[2],neon[2],neon[2]);kind=3
  let x2=s*(196-k*9),z2=s*(-128-k*13),y2=terrain(6,x2,z2)
  if(!far(x2,z2,480))deck(x2,y2+.4,z2,5,13,-s*.7)
 }
 for(let s of [1,-1])for(let k=0;k<9;k++){ // glowing stair terraces
  let x=s*(74+k*7),z=s*(104+k*5),y=terrain(6,x,z)
  if(far(x,z,440))continue
  box({x,y:y-.4,z,yaw:s*.6},0,0,0,6.5,.8,3.4,'#6b5a48','#4e4034','#9a8468')
  kind=9;box({x,y:y+.15,z,yaw:s*.6},0,0,1.6,6.5,.3,.3,neon[4],neon[4],'#ffffff');kind=3
 }
 // Port: cranes, container stacks, docks on the bay.
 for(let s of [-1,1])for(let z of [-160,-80,0,80,160]){
  let x=258*s
  if(far(x,z,560))continue
  deck(x,3.2,z,10,22,0,'#3c4652')
  for(let e of [-1,1])box({x:x+6*e,y:3,z:z-14},0,0,0,1.1,26,1.1,'#c86a2e','#96501f','#ffb27a')
  box({x,y:28.6,z:z-14},0,0,0,11,1.4,1.6,'#c86a2e','#96501f','#ffb27a')
  box({x:x+16*s,y:28.6,z:z-14},0,0,0,16,.9,.9,'#c86a2e','#96501f','#ffb27a')
  kind=9;box({x:x+24*s,y:20,z:z-14},0,0,0,.22,16,.22,neon[2],neon[2],'#ffffff');kind=3
  const cc=['#c23a3a','#2e6ea8','#2ea86e','#c88a2e','#6e4aa8']
  for(let i=0;i<6;i++)box({x:x-4+(i%3)*5.4,y:3.8+Math.floor(i/3)*2.7,z:z+8},0,0,0,2.5,2.6,6,cc[(i+z/80+8)%5],cc[(i+z/80+8)%5],cc[(i+z/80+8)%5])
 }
 // Mist banks over rivers/bay + neon reflections.
 kind=8
 for(let i=0;i<22;i++){
  let a=i*2.4,r=86+(i%5)*36,x=cos(a)*r,z=sin(a)*r
  if(far(x,z,520))continue
  prism({x,z,y:2+(i%3)*3.4,yaw:a},0,1.5,30+(i%4)*9,11+(i%3)*5,10,.96,['#b8d4de','#9ab8c6','#e2f0f4'])
 }
 kind=9
 for(let x=-250;x<=250;x+=24)for(let t of [-1,1]){
  if(Math.abs(x)<28)continue
  box({x,y:-1.55,z:.55*x*t+((x*7)%9)-4,yaw:.5*t},0,0,0,6,.07,.6,x%48?neon[0]:neon[1],x%48?neon[0]:neon[1],'#ffffff')
 }
 kind=0
 // Trees on hillsides/riverbanks, boats on rivers/bay, signs, parked cars.
 for(let i=0;i<130;i++){
  let a=i*2.39996,r=58+((i*67)%216),x=cos(a)*r,z=sin(a)*r
  if(!water(6,x,z))dubaiTree(x,z,6.5+(i%4),i%3===0?1:i%5===0?2:i%7===0?3:0,6)
 }
 for(let s of [-1,1])for(let i=0;i<7;i++){
  let x=s*(86+i*28)
  dubaiBoat(x,.55*x,-1.07,1.15);dubaiBoat(x,-.55*x,1.07,1)
  dubaiBoat(276*s,-180+i*58,s>0?0:Math.PI,1.5)
 }
 for(let z=-224;z<=224;z+=56)for(let s of [-1,1]){
  dubaiSign(19*s,z,0,6);dubaiSign(z,19*s,Math.PI/2,6)
  if(Math.abs(z)>40)dubaiParked(17.5*s,z+18,s>0?0:Math.PI,['#c8ccd2','#8e2f2f','#2e4a6e','#d8d2c4'][Math.abs(z/56)%4],6)
 }
 // Arena rim: cliff wall segments with neon crown at the bounds.
 for(let side=0;side<4;side++)for(let i=-11;i<12;i++){
  let c=i*25,x=side<2?c:(side===2?-286:286),z=side<2?(side===0?-286:286):c
  if(side<2?Math.abs(c)<30:Math.abs(c)<30)continue
  let gy=water(6,x,z)?-2:terrain(6,x,z),o={x,y:gy-2,z,yaw:side<2?0:Math.PI/2}
  if(!far(x,z,580))box(o,0,0,0,12.6,15,2.6,'#4e4a56','#383440','#6e687c',.9)
  kind=9;box(o,0,15.2,0,12.6,.55,2.9,neon[(i+side)%2],neon[(i+side)%2],neon[(i+side)%2]);kind=3
 }
 kind=0
}
function cqGround(x,z,i,j){
 if(Math.abs(x)<16||Math.abs(z)<16)return (i+j)%2?'#262833':'#2e303c'
 let h=terrain(6,x,z),r=hypot(x,z)
 if(Math.abs(r-150)<12||Math.abs(r-228)<10)return (i+j)%2?'#262833':'#30323e'
 let nearWater=water(6,x+11,z)||water(6,x-11,z)||water(6,x,z+11)||water(6,x,z-11)
 if(nearWater&&h<4)return '#8a7a62' // gorge shore / dock edge
 if(h>38)return ['#4e5e52','#42524a','#5a6c5c'][(i*7+j*17)%3] // misty mountain green
 if(h>26)return ['#3e5e46','#35523e','#486c50'][(i*7+j*17+i*j)%3]
 if(h>16)return ['#5a6e4e','#4e6244','#667a56'][(i*7+j*17)%3]
 if(r<46)return (i+j)%2?'#3a4054':'#454c62' // confluence plaza
 if(Math.abs(x)>240)return ['#5d5648','#4e483e','#6b6354'][(i*7+j*17)%3] // port concrete
 return ['#4a4e5c','#424654','#525664','#3c404e'][(i*7+j*17+i*j)%4] // city pavement
}

function dubaiGround(x,z,i,j){
 if(Math.abs(x)<19||Math.abs(Math.abs(z)-150)<18||Math.abs(Math.abs(x)-64)<9||(Math.abs(Math.abs(z)-64)<9&&Math.abs(x)<104))return (i+j)%2?'#23242e':'#2a2b36'
 let h=terrain(5,x,z)
 let nearWater=water(5,x+11,z)||water(5,x-11,z)||water(5,x,z+11)||water(5,x,z-11)
 if(nearWater&&h<2.2)return '#e8cf9e' // beach / shore
 if(h>11)return ['#b89a62','#a8895a','#c4a86e'][(i*7+j*17)%3] // sandy hilltop rock
 if(h>7)return ['#7d9e58','#8aa862','#72924e'][(i*7+j*17+i*j)%3] // sand-green hillside
 for(let s of [-1,1])if(hypot(x-188*s,z)<56)return (i+j)%2?'#69a85e':'#7ab86a'
 if(x*z>0&&Math.abs(x)>138&&Math.abs(z)>138)
  return Math.abs(x)>238||Math.abs(z)>238?['#d9a05e','#c98f57','#e2ac68'][(i*7+j*17)%3]
   :['#5d9e52','#6cae5e','#548f4a'][(i*7+j*17+i*j)%3]
 if(Math.abs(x)>246||Math.abs(z)>246)return ['#d9a05e','#c98f57','#e2ac68'][(i*7+j*17)%3]
 if(hypot(x,z)<30)return (i+j)%2?'#c9a86a':'#d9ba7e'
 // Creek valley banks green; downtown pavement blocks; souk sand.
 let cz=26*sin(x*.011)+8*sin(x*.027)
 if(Math.abs(z-cz)<34&&Math.abs(x)>24)return ['#6a9e58','#5d8f4e','#77aa62'][(i*7+j*17)%3]
 if(Math.abs(x)<128&&Math.abs(z)<262)return ['#a8906c','#9c8462','#b49c74','#8f7a58'][(i*7+j*17+i*j)%4]
 return ['#cfa468','#dda95e','#c29558','#d8b078'][(i*7+j*17+i*j)%4] // sand districts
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
 if(map===6){grad.addColorStop(0,'#050a1e');grad.addColorStop(.45,'#14284a');grad.addColorStop(.78,'#5e2a52');grad.addColorStop(1,'#ff6a4d')}
 else if(map===5){grad.addColorStop(0,'#070b26');grad.addColorStop(.5,'#2c1850');grad.addColorStop(.82,'#8e2a5e');grad.addColorStop(1,'#ff7a3c')}
 else{grad.addColorStop(0,['#236298','#456397','#642d60'][map]);grad.addColorStop(.68,'#79c4d8');grad.addColorStop(1,'#ffdda0')}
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
 W=innerWidth;H=innerHeight
 const screen=metrics(W,H,window.devicePixelRatio||1)
 if(c.width!==screen.width||c.height!==screen.height){c.width=screen.width;c.height=screen.height}
 g.setTransform(c.width/W,0,0,c.height/H,0,0)
 let demo=!p,map=state?.map||0
 if(demo)p={frame:ui.frame??0,x:0,y:1.2,z:0,yaw:-.84,team:0}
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
 else sky(map>=5?map:map%3)
 faces=[]
 function flush(){faces.sort((a,b)=>b[0]-a[0]);for(let [,v,col]of faces)polygon(v,col);faces=[]}
 if(!gpu?.useStatic(map+':'+demo+':'+ui.quality)){
 let pal=[['#55865e','#609363','#6e9a62'],['#8ab6c6','#9bc6d5','#b0d1db'],['#a45e47','#b9704e','#cd8459']][map]
 let grid=[]
 const step=demo?10:gpu&&ui.quality!==0?(map>=5?7:5):map>=5?13:10
 const extent=demo?150:bounds(map)+14
 for(let x=-extent;x<=extent;x+=step){
  let row=[]
  for(let z=-extent;z<=extent;z+=step)row.push([x,demo?0:terrain(map,x,z),z])
  grid.push(row)
 }
 for(let i=0;i<grid.length-1;i++)for(let j=0;j<grid.length-1;j++){
  let v=[grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]]
  let wet=water(map,v[0][0]+step/2,v[0][2]+step/2)
  kind=wet?2:1
  if(map===3&&gpu)v=v.map(([x,y,z])=>[x,wet?0:2,z])
  face(v,demo?((i+j)%2?'#31495a':'#344d5c'):wet?((i+j)%2?'#17758e':'#1c8299'):map===6&&!demo?cqGround(v[0][0]+step/2,v[0][2]+step/2,i,j):map===5&&!demo?dubaiGround(v[0][0]+step/2,v[0][2]+step/2,i,j):(pal||['#a25d45','#bc744e','#cc8959'])[(i*7+j*17+i*j)%3])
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
 for(let b of blocks)map>=5?dubaiTower(b,gpu?2:1):bunker(b)
 if(!demo){
  if(gpu&&map<5)coast(map)
  kind=0
  if(map===5)dubaiScenery(gpu?2:1);if(map===6)cqScenery(gpu?2:1)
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
   let o=state.players.find(x=>x.id===state.flags[t])||state.drops[t]||base(t,map)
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
 let range=dy<-.01?clamp((eye.y-terrain(map,p.x,p.z)-1.2)/(-dy),gap+3,map>=5?340:170):map>=5?260:125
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
 g.save()
 const screenW=W,screenH=H
 g.scale(screen.scale,screen.scale);W/=screen.scale;H/=screen.scale
 const mid=W/2,t=Math.max(0,Math.ceil(state.time))
 rect(mid-126,0,252,69)
 label(state.mode===3?'FREEPLAY':Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),mid,31,25)
 label(p.team?'RED '+state.scores[1]+'  '+(state.mode===2?'CTF':'TDM')+'  BLUE '+state.scores[2]:state.mode===3?'UNTIMED':modes[state.mode]+'  /  '+p.k+' KOs',mid,54,14,'#82ffdc')
 if(!screen.small){
 rect(12,10,224,68,'#061523c4')
 label(maps[map].toUpperCase(),20,29,16,'white','left')
 label('ESC  MENU    TAB  SCORES',20,50,12,'white','left')
 label((state.career?'CAREER':'OPEN')+'  •  '+(state.wallet??0)+' cr',20,70,12,'#adffdf','left')
 }
 if(screen.small){
  label(maps[map].toUpperCase(),10,19,13,'white','left')
  label('ESC  SETTINGS',10,38,12,'white','left')
  label((ui.stats||'').split(' · ')[0],W-10,20,13,'white','right')
  label((state.wallet??0)+' cr',W-10,38,12,'#adffdf','right')
 }else label(ui.stats||'',W-12,56,screen.compact?10:11,'white','right')
 if(!ui.tab&&!state.end)for(let [index,event] of (state.feed||[]).slice(0,screen.small?2:4).entries()){
  g.save();if(screen.small)g.translate(0,65)
  rect(W-256,66+index*22,240,19,'#061523b8')
  label(event.text,W-22,80+index*22,Math.min(12,358/event.text.length),'#ffe0a3','right');g.restore()
 }
 if(!ui.tab&&!state.end){
  let banner=p.hook?'TETHER • R RELEASE':p.stun?'SYSTEMS DISABLED':p.charge?'CHARGE '+Math.round(p.charge/1.1*100)+'%':p.barrier?'BARRIER':state.mode===2?(state.flags.includes(p.id)?'WEAPONS LOCKED':state.drops[p.team]?'RECOVER YOUR FLAG':state.flags[p.team]?'STOP THE CARRIER':'STEAL THE ENEMY FLAG'):''
  if(banner){rect(mid-130,98,260,24,'#061523c4');label(banner,mid,115)}
 }
 let rx=W-95,ry=H-95
 dot(rx,ry,78,'#061523ce');g.strokeStyle='#b4efeb';g.beginPath();g.arc(rx,ry,78,0,7);g.stroke()
 function radar(q,color,r){
  let x=q.x-p.x,z=q.z-p.z,k=Math.min(map>=5?.24:.48,71/(hypot(x,z)||1))
  dot(rx+(x*C-z*S)*k,ry-(x*S+z*C)*k,r,color)
 }
 for(let pad of state.pads)if(!pad.wait)radar(pad,pad.boost?'orange':'#69ffad',2)
 if(state.mode===2)for(let t of [1,2]){
  radar(base(t,map),colors[t],7)
  radar(state.players.find(q=>q.id===state.flags[t])||state.drops[t]||base(t,map),'white',3)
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
  let tags=[ui.flight?'FLIGHT LOCK':p.air?'AIR':'',p.y>=ceiling(map)-1.5&&p.air?'CEILING':'',ui.scope?'ZOOM':'',p.shield?'SHIELD':'',p.boost?'BOOST':'',p.drone?'SUPPORT':'',state.flags.includes(p.id)?'FLAG • RETURN HOME':''].filter(Boolean).join('   ')
  if(tags){rect(mid-130,74,260,22,'#061523b8');label(tags,mid,90,Math.min(15,411/tags.length),'#fff')}
 }
 if(p.dead&&!ui.tab&&!state.end)label((p.bail?'BAILED OUT • REDEPLOY  ':'RESPAWN  ')+Math.ceil(p.dead),mid,H*.4,30)
 if(ui.tab||state.end){
  rect(0,72,W,H-72,'#041320f5')
  let list=[...state.players].sort((a,b)=>b.k-a.k),line=Math.min(24,(H-176)/list.length),sw=Math.min(480,W-32)
  rect(mid-sw/2,84,sw,84+line*list.length)
  let result=p.team?(state.scores[1]===state.scores[2]?'Draw':state.scores[1]>state.scores[2]?'Red wins':'Blue wins'):list[1]?.k===list[0].k?'Draw':list[0].name+' wins'
  label(state.end?result+' • restart '+Math.ceil(state.end):modes[state.mode]+'  /  '+state.limit,mid,114,19)
  label('PILOT                KO   OUT   CREDITS',mid,142)
  list.forEach((q,i)=>label((q.name+(q.bot?' CPU':'')).padEnd(20)+String(q.k).padStart(3)+String(q.d).padStart(6)+String(q.credits).padStart(10),mid,164+i*line,14,colors[q.team]||'white'))
 }
 W=screenW;H=screenH;g.restore()
 return aim
}

