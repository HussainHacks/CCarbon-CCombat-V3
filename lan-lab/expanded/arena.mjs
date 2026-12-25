export const modes=['Deathmatch','Team Deathmatch','Capture the Flag','Freeplay']
export const maps=['Sunbreak Basin','Polar Relay','Ember Works','Tidecross','Split Mesa','Neon Dubai','Neon Chongqing']
export const frames=['Kestrel','Needle','Heavy']
export const guns=['Plasma','Rocket','Minigun','Missile','Shotgun','Rail','Mine','Grapple','EMP','Grenade','Flame','Laser']
export const clips=[25,6,150,4,8,3,1,1,4,5,60,1]
export const primary=[0,2,4,10,11],secondary=[1,3,5,7,8,9]
export const items=['Proximity Mine','Pulse mine','Overdrive','Barrier','Concussion Mine']
export const catalog=[
 ['primary',1,'Minigun',1000],['primary',2,'Shotgun',6000],['primary',3,'Flamethrower',650],['primary',4,'Laser cannon',1750],
 ['secondary',1,'Missile launcher',1300],['secondary',2,'Railgun',1400],['secondary',3,'Grappling hook',350],['secondary',4,'EMP grenade launcher',750],['secondary',5,'Grenade launcher',500],
 ['frame',1,'Needle',900],['frame',2,'Heavy',800],['kit',1,'Slipstream',3500],['kit',2,'Hydrofoil',300],['kit',3,'Prow cutter',850],
 ['armor',1,'Mend plating',4000],['armor',2,'Heavy Armor',950],['armor',3,'Light Armor',400],['armor',4,'Shock Armor',600],
 ...items.slice(1).map((name,i)=>['item',i+1,name,250+i*100])
].map(([field,index,name,price])=>({field,index,name,price,id:field+index,tunable:['primary','secondary'].includes(field)&&name!=='Grappling hook'}))
export function licensed(options,profile){
 let loadout={...options,tiers:[0,0]}
 for(let item of catalog)if(options[item.field]===item.index){
  if(!profile?.owned.includes(item.id))loadout[item.field]=0
  else if(item.tunable)loadout.tiers[item.field==='primary'?0:1]=profile.levels[item.id]||0
 }
 return loadout
}
export const {sin,cos,hypot,atan2,min,max,abs}=Math
export const clamp=(v,l,h)=>max(l,min(h,v))
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z,(a.y||0)-(b.y||0))
export const angle=a=>atan2(sin(a),cos(a))
export const bounds=map=>map>=5?290:147
export const ceiling=map=>map===6?142:map===5?112:48
export const base=(t,map=0)=>({x:0,y:map>=5?terrain(map,0,(t===1?-1:1)*248)+1.2:2,z:(t===1?-1:1)*(map>=5?248:123)})
export function terrain(map,x,z){
 if(map===1)return 0
 if(map===3)return water(map,x,z)?0:2
 if(map===4)return 10*Math.sin(x*.039)**2*(.6+.4*Math.cos(z*.08))
 if(map===6){
  // Neon Chongqing (original, procedural): mountain-city heightfield.
  // Rotationally symmetric (terrain(x,z)==terrain(-x,-z)) for fair CTF.
  // Two rivers converge in an X around the central island arena, a bay
  // opens east/west, and steep terraced hills carry cliff districts at
  // wildly different base heights. Avenues (x=0,z=0) and the ring road
  // (r=150) are graded bridge decks; water sits below y=0.
  const gauss=(cx,cz,sig)=>Math.exp(-((x-cx)**2+(z-cz)**2)/(sig*sig))
  if(water(map,x,z))return -2
  let h=7+1.6*sin(x*.017)*sin(z*.015)+1.1*cos((x-z)*.011)
  h+=44*(gauss(188,188,86)+gauss(-188,-188,86))        // great NE/SW mountains
  h+=34*(gauss(196,-168,78)+gauss(-196,168,78))        // SE/NW mountains
  h+=27*(gauss(92,232,64)+gauss(-92,-232,64))          // north/south shoulders
  h+=24*(gauss(232,92,64)+gauss(-232,-92,64))          // east/west shoulders
  h+=16*(gauss(118,118,58)+gauss(-118,-118,58))        // inner cliff benches
  h+=13*(gauss(128,-96,54)+gauss(-128,96,54))
  h+=7*(gauss(64,196,48)+gauss(-64,-196,48)+gauss(196,64,48)+gauss(-196,-64,48))
  // Terraced benches on the steep slopes (mountain-city platforms).
  if(h>14)h=h*.68+(Math.round(h/6.5)*6.5)*.32
  let dRiver=min(abs(z-.55*x),abs(z+.55*x))/1.141
  if(dRiver<46&&hypot(x,z)>44)h-=(46-dRiver)*.42        // river gorges
  if(abs(x)>248)h-=(abs(x)-248)*.5                      // bay shore slope
  h=max(1.2,h)
  // Graded decks: avenues and ring road blend land up to road height.
  let roadZ=17+13*(abs(z)/290)**2,roadX=17+13*(abs(x)/290)**2
  let blend=(d,w,target)=>{if(d<w){let t=max(0,1-d/w);t=t*t*(3-2*t);h=h*(1-t)+target*t}}
  blend(abs(x),34,roadZ);blend(abs(z),34,roadX)
  let r=hypot(x,z);blend(abs(r-150),30,25+5*sin(2*atan2(z,x)))
  blend(abs(r-228),24,30+6*sin(2*atan2(z,x)))           // outer cliff ring road
  if(r<44)h=h*.35+15*.65                                 // central island arena
  return h
 }
 if(map===5){
  // Neon Dubai v4 (original, procedural): real heightfield over the
  // 580x580 plate. Rotationally symmetric (terrain(x,z)==terrain(-x,-z))
  // so CTF stays fair: park hill + plateau district on one diagonal,
  // marina hill + lake valley on the other, a creek valley winding
  // through downtown, lake basins, beach slopes to the sea, dune rims.
  // Highways are graded decks (bridges over the creek valley); land
  // blends up to road height near them. Water sits in depressions
  // below y=0; dry land never drops below y=0.35.
  const gauss=(cx,cz,sig)=>Math.exp(-((x-cx)**2+(z-cz)**2)/(sig*sig))
  const roadH=3+2.1*(max(abs(x),abs(z))/290)**2
  if(water(map,x,z))return -1.5
  let cz=26*sin(x*.011)+8*sin(x*.027)
  let h=3+.7*sin(x*.021)*sin(z*.019)+.45*cos((x+z)*.013)
  h+=18*(gauss(198,198,78)+gauss(-198,-198,78))       // park hills
  h+=11*(gauss(118,232,66)+gauss(-118,-232,66))        // plateau district
  h+=11*(gauss(232,-118,62)+gauss(-232,118,62))      // marina hills
  h+=5*(gauss(96,-196,58)+gauss(-96,196,58))          // south/north rise
  h-=2.7*Math.exp(-(((z-cz)/27)**2))                    // creek valley
  for(let [lx,lz] of [[168,-84],[-168,84]])h-=4.2*Math.exp(-((hypot(x-lx,z-lz)/46)**2)) // lake basins
  for(let [mx,mz] of [[-198,198],[198,-198]])h-=2.4*Math.exp(-((hypot(x-mx,z-mz)/64)**2)) // marina bowls
  h+=2.7*(gauss(188,0,54)+gauss(-188,0,54))          // palm island plateaus
  let dune=max(0,(abs(x)+abs(z)-410)/120),rim=max(0,abs(z)-256)/34
  h+=11*dune*dune*(.7+.3*cos(z*.05+x*.03))+6*rim*rim // desert dunes / arena rim
  h+=3.2*(gauss(150,150,70)+gauss(-150,-150,70)+gauss(150,-150,70)+gauss(-150,150,70)) // sand-district swells
  let edge=max(abs(x),abs(z)) // enclosing sand arena rim, gates on the roads
  if(edge>260&&abs(x)>26&&abs(abs(z)-150)>26)h+=(edge-260)*.22
  if(abs(x)>238)h-=(abs(x)-238)*.055                  // beach slope
  h=max(.35,h)
  let dRoad=min(abs(x),abs(abs(z)-150))
  if(dRoad<36){let t=max(0,1-dRoad/36);t=t*t*(3-2*t);h=h*(1-t)+roadH*t}
  return h
 }
 return (map===2?3:9)*sin(x*.045)**2*cos(z*.041)**2
}
// Tidecross channel, plus Dubai v3 water: two lakes, east/west sea, a winding creek,
// twin palm lagoons (dry island + crescent inside a water annulus) and two
// rotational marina basins. Highway decks stay dry as bridges.
export function water(map,x,z){
 if(map===3)return abs(z)<30&&abs(x)>10&&abs(abs(x)-80)>10
 if(map===6){
  if(abs(x)<15||abs(z)<15)return false                 // avenue bridge decks
  let r=hypot(x,z)
  if(r<44||abs(r-150)<11||abs(r-228)<9)return false     // island + ring decks
  if(abs(x)>264)return true                            // east/west bay (ocean edge)
  let wig=7*sin(x*.02)+4*sin(z*.026)
  return min(abs(z-.55*x+wig),abs(z+.55*x-wig))/1.141<17 // two converging rivers
 }
 if(map!==5)return false
 if(abs(x)<19)return false
 if(abs(abs(z)-150)<17&&abs(x)<215)return false
 for(let s of [-1,1]){
  let dx=x-188*s,r=hypot(dx,z)
  if(r<54)return false
  if(r<90)return !(dx*s>30&&r>68)
 }
 if(abs(x)>272)return true
 for(let [cx,cz] of [[-198,198],[198,-198]])if(hypot(x-cx,z-cz)<54)return true
 for(let [lx,lz] of [[168,-84],[-168,84]])if(hypot(x-lx,z-lz)<34)return true
 let cz=26*sin(x*.011)+8*sin(x*.027)
 return abs(z-cz)<15
}
// Neon Dubai v4: cyberpunk sand-arena skyline, original procedural on a heightfield, no copied models or assets.
// Much larger than the other arenas (580x580, 112 flight ceiling) with
// districts: needle spire + plaza, varied highway-canyon towers, second
// business row, cross-highway rows, dense low souk old town, marina-basin
// towers, park/desert corners and twin palm islands with crescent towers.
// Heights, footprints, shapes, tints and slight yaws all vary (seeded, so
// every client builds the identical city). Rotationally symmetric so both
// CTF bases play fair; highways, creek, pads and bases are kept clear.
// Block fields: shape drives the renderer ('spire'|'step'|'twist'|'cyl'|
// 'sail'|'frame'|'arch'|'slab'|'twin'|'dome'|'souk'|'villa'), tint indexes
// the sunset palette, yaw is a small visual rotation inside the footprint.
function dubaiLayout(){
 let seed=20261225
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const pick=a=>a[Math.floor(rnd()*a.length)]
 const shapes=['step','twist','cyl','sail','slab','frame','twin','arch','step','cyl']
 let blocks=[]
 const add=(x,z,w,d,h,shape,tint,yaw=0,districtOverride)=>{
  // Seat on the heightfield: y0 is the lowest terrain under the
  // footprint (foundation/podium fills the rest), h stays the absolute
  // roof height so collision/surface/obstruction logic is unchanged,
  // bh is the building's own height. District drives the coherent
  // palette/facade treatment in the renderer.
  let seat=(sx,sz)=>water(5,sx,sz)?.35:terrain(5,sx,sz)
  let y0=Math.min(seat(x,z),seat(x-w/2,z-d/2),seat(x+w/2,z-d/2),seat(x-w/2,z+d/2),seat(x+w/2,z+d/2))-.4
  let district=districtOverride||(shape==='souk'?'souk':shape==='villa'?'villa':
   (hypot(abs(x)-198,abs(z)-198)<95&&x*z<0)?'marina':
   hypot(abs(x)-188,z)<92?'palm':(x*z>0&&abs(x)>138&&abs(z)>138)?'park':'downtown')
  blocks.push({x,z,w:w/2,d:d/2,h:y0+h,bh:h,y0,floors:Math.max(2,Math.round(h/3.2)),district,kind:shape,shape,tint,yaw})
 }
 const rot=(x,z,w,d,h,shape,tint,yaw=0)=>{add(x,z,w,d,h,shape,tint,yaw);add(-x,-z,w,d,h,shape,tint,yaw)}
 const quad=(x,z,w,d,h,shape,tint,yaw=0)=>{for(let s of [-1,1])for(let t of [-1,1])add(s*x,t*z,w,d,h,shape,tint,s*t*yaw)}
 // Centre: needle spire and plaza pavilions.
 add(0,0,10,10,104,'spire',0)
 quad(34,34,9,9,11,'dome',5)
 // Highway canyon: tall varied towers flanking the north-south road.
 for(let z of [56,88,120,178,210,240])for(let s of [-1,1])for(let t of [-1,1]){
  let h=36+rnd()*42,w=7+rnd()*6,d=10+rnd()*8
  add(s*(42+rnd()*7),t*(z+rnd()*6-3),w,d,h,pick(shapes),Math.floor(rnd()*8),(rnd()-.5)*.16)
 }
 // Second business row, set back and staggered.
 for(let z of [52,76,106,196,228])for(let s of [-1,1])for(let t of [-1,1]){
  let h=22+rnd()*36,w=8+rnd()*8,d=8+rnd()*8
  add(s*(80+rnd()*8),t*(z+rnd()*6-3),w,d,h,pick(shapes),Math.floor(rnd()*8),(rnd()-.5)*.2)
 }
 // Cross-highway rows (roads at z=+-150), avoiding palm/marina water.
 for(let x of [62,102])for(let s of [-1,1])for(let t of [-1,1]){
  add(s*x,t*112,8+rnd()*6,8+rnd()*5,20+rnd()*30,pick(shapes),Math.floor(rnd()*8),(rnd()-.5)*.18)
  if(x<70)add(s*x,t*190,8+rnd()*6,8+rnd()*5,18+rnd()*28,pick(shapes),Math.floor(rnd()*8),(rnd()-.5)*.18)
 }
 // Creek-side mid-rise, clear of the winding water and the pads.
 for(let x of [58,96])for(let s of [-1,1]){
  let cz=26*sin(s*x*.011)+8*sin(s*x*.027)
  rot(s*x,cz+31,6+rnd()*3,7+rnd()*4,13+rnd()*15,pick(['step','slab','cyl','souk']),Math.floor(rnd()*8))
 }
 // Souk old town: dense low varied blocks in four quadrants.
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  quad(102+i*22+(rnd()-.5)*5,70+j*25+(rnd()-.5)*5,6+rnd()*5,6+rnd()*5,7+rnd()*12,
   pick(['souk','souk','dome','villa','step']),Math.floor(rnd()*8),(rnd()-.5)*.3)
 }
 // Marina basins (rotational pair): towers arc around the water.
 for(let i=0;i<7;i++){
  let a=-1.45+i*.26,r=74+rnd()*10
  rot(-198+cos(a)*r,198+sin(a)*r,8+rnd()*6,8+rnd()*6,30+rnd()*38,
   pick(['cyl','sail','twist','step','frame']),Math.floor(rnd()*8),(rnd()-.5)*.4)
 }
 rot(-140,238,10,8,16,'souk',4);rot(-238,140,8,10,14,'souk',6)
 // Park / desert corners (the other rotational pair).
 rot(172,172,11,11,46,'arch',3)
 rot(214,150,9,9,19,'dome',5)
 rot(150,214,12,8,12,'villa',7)
 rot(232,214,8,8,15,'step',2)
 rot(214,232,8,12,10,'villa',1)
 // Twin palm islands: centre sail tower, frond villas, crescent towers.
 for(let s of [-1,1]){
  add(188*s,0,12,12,54,'sail',1)
  for(let f=0;f<5;f++){
   let a=(f-2)*.52
   for(let k=1;k<=3;k++){
    let r=15+k*11,curve=(k-1)*.14
    add(188*s-s*cos(a+curve)*r,sin(a+curve)*r,5+rnd()*2,5+rnd()*2,7+rnd()*6,'villa',Math.floor(rnd()*8),a)
   }
  }
  for(let i=0;i<7;i++){
   let a=(i/6-.5)*2.1
   add(188*s+s*cos(a)*78,sin(a)*78,7+rnd()*5,7+rnd()*5,24+rnd()*26,
    pick(['step','cyl','twist','sail','slab']),Math.floor(rnd()*8),(rnd()-.5)*.3)
  }
 }
 // --- v4 arena ring: neon pillars + grandstand tiers around the spire
 // plaza (collision blocks, grapple landmarks), gates kept clear on roads.
 const pads=[[-120,0],[120,0],[0,140],[0,-140],[-200,-200],[200,200],[64,64],[-64,-64],[64,-64],[-64,64],[0,228],[0,-228]]
 const clear=(x,z,w,d)=>abs(x)+w/2<286&&abs(z)+d/2<286&&!water(5,x,z)&&
  !blocks.some(b=>abs(b.x-x)<b.w+w/2+2.5&&abs(b.z-z)<b.d+d/2+2.5)&&
  !pads.some(([px,pz])=>abs(px-x)<w/2+9&&abs(pz-z)<d/2+9)&&
  !(abs(x)<30&&abs(z)>40)&&!(abs(abs(z)-150)<30)&&!(abs(abs(x)-64)<12)&&
  !(abs(abs(z)-64)<12&&abs(x)<104)&&hypot(x,z-248)>26&&hypot(x,z+248)>26
 const rotSafe=(x,z,w,d,h,shape,tint,yaw=0,district)=>{
  if(clear(x,z,w,d)&&clear(-x,-z,w,d)){add(x,z,w,d,h,shape,tint,yaw,district);add(-x,-z,w,d,h,shape,tint,yaw,district);return true}
  return false}
 for(let i=0;i<12;i++){
  let a=i*Math.PI/6,x=cos(a)*46,z=sin(a)*46
  if(abs(x)<25)continue // highway gates north/south
  rotSafe(x,z,3.4,3.4,27,'slab',i%8,a,'neon')
 }
 for(let s of [-1,1])for(let k=0;k<3;k++) // grandstand tiers, diagonal quadrants
  rotSafe(s*(54+k*8),s*(54+k*8),20-k*3,7,4+k*3.2,'step',5,s*.785,'sand')
 // --- v4 denser infill: seeded mid-rise grid, rejection-checked against
 // every existing block, water, roads, pads and bases (rotational pairs).
 for(let gx=-247;gx<=247;gx+=23)for(let gz=-247;gz<=247;gz+=23){
  if(gx<0||(gx===0&&gz<=0))continue // rotational partner adds the pair
  if(rnd()>.52)continue
  let x=gx+(rnd()-.5)*7,z=gz+(rnd()-.5)*7
  if(hypot(x,z)<62)continue // arena plaza stays open
  let downtown=hypot(x,z)<155,park=x*z>0&&abs(x)>138&&abs(z)>138
  let h=downtown?15+rnd()*27:park?8+rnd()*15:10+rnd()*20
  let shape=pick(downtown?shapes:park?['souk','dome','villa','step','slab']:['step','slab','cyl','souk','twin','dome'])
  let district=park?'sand':downtown&&rnd()<.55?'neon':undefined
  rotSafe(x,z,6+rnd()*5.5,6+rnd()*5.5,h,shape,Math.floor(rnd()*8),(rnd()-.5)*.22,district)
 }
 // --- v4 iconic architecture (original procedural interpretations,
 // rotational pairs for CTF fairness, first clear candidate wins):
 // giant hollow frame towers, twin twisted towers, dome+minarets,
 // airport control towers, extra marina skyline cluster.
 const tryRot=(cands,w,d,h,shape,tint,district)=>{
  for(let [x,z] of cands)if(rotSafe(x,z,w,d,h,shape,tint,0,district))return true
  return false}
 tryRot([[118,198],[126,86],[98,234],[142,42],[86,124]],27,11,74,'frame',1,'neon')
 for(let s of [-1,1]) // twin twisted towers (pair + rotational pair)
  tryRot([[88+s*10,8],[144+s*10,84]],9,9,58,'twist',2,'neon')
 if(tryRot([[76,-32],[126,-126],[86,-126]],19,19,23,'dome',5,'souk')){
  // minarets flanking whichever dome landed are placed by scenery-safe
  // candidates near the souk quadrants instead (kept symmetric).
 }
 tryRot([[94,-32],[112,-112]],3.2,3.2,34,'minaret',5,'souk')
 tryRot([[76,-10],[84,-140]],3.2,3.2,34,'minaret',5,'souk')
 tryRot([[238,118],[226,82],[244,196],[206,238]],7,7,30,'control',3,'sand')
 for(let i=0;i<6;i++){ // denser marina skyline arc
  let a=-1.7+i*.34,r=92+(i%2)*12
  rotSafe(-198+cos(a)*r,198+sin(a)*r,8+(i%3)*2,8+(i%2)*3,34+(i%4)*11,
   ['cyl','sail','twist','step','frame','slab'][i],i%8,(i%3-1)*.2,'marina')
 }
 return blocks
}

// Neon Chongqing: cyberpunk mountain city, original procedural, no copied
// assets. Dense high-rise clusters on terraced cliffs at wildly different
// base heights, Hongyadong-inspired stacked cliffside terraces, Raffles-
// inspired sky-bridge towers, monorail-through-building tower, old hillside
// housing, port district on the bay. Rotational pairs = fair CTF.
function chongqingLayout(){
 let seed=20261226
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const pick=a=>a[Math.floor(rnd()*a.length)]
 const shapes=['step','twist','cyl','slab','frame','twin','arch','sail','step','slab']
 let blocks=[]
 const pads=[[0,140],[0,-140],[140,0],[-140,0],[176,176],[-176,-176],[176,-176],[-176,176],[64,196],[-64,-196],[-64,196],[64,-196]]
 const add=(x,z,w,d,h,shape,tint,yaw=0,districtOverride)=>{
  let seat=(sx,sz)=>water(6,sx,sz)?1.2:terrain(6,sx,sz)
  let y0=Math.min(seat(x,z),seat(x-w/2,z-d/2),seat(x+w/2,z-d/2),seat(x-w/2,z+d/2),seat(x+w/2,z+d/2))-.4
  h=Math.min(h,138-y0)
  let district=districtOverride||(hypot(x,z)<86?'raffles':abs(x)>218?'port':
   shape==='terrace'||shape==='cliffhouse'?'cliff':shape==='pagoda'?'oldtown':
   terrain(6,x,z)>30?'hillside':hypot(x,z)<170?'cqglass':'oldtown')
  blocks.push({x,z,w:w/2,d:d/2,h:y0+h,bh:h,y0,floors:Math.max(2,Math.round(h/2.9)),district,kind:shape,shape,tint,yaw,cq:1})
 }
 const rot=(x,z,w,d,h,shape,tint,yaw=0,district)=>{add(x,z,w,d,h,shape,tint,yaw,district);add(-x,-z,w,d,h,shape,tint,yaw,district)}
 const quad=(x,z,w,d,h,shape,tint,yaw=0,district)=>{for(let s of [-1,1])for(let t of [-1,1])add(s*x,t*z,w,d,h,shape,tint,s*t*yaw,district)}
 const clear=(x,z,w,d)=>abs(x)+w/2<284&&abs(z)+d/2<284&&
  ![[x,z],[x-w/2,z-d/2],[x+w/2,z-d/2],[x-w/2,z+d/2],[x+w/2,z+d/2]].some(([px,pz])=>water(6,px,pz))&&
  !blocks.some(b=>abs(b.x-x)<b.w+w/2+2.2&&abs(b.z-z)<b.d+d/2+2.2)&&
  !pads.some(([px,pz])=>abs(px-x)<w/2+9&&abs(pz-z)<d/2+9)&&
  abs(x)>25&&abs(z)>25&&abs(hypot(x,z)-150)>17&&abs(hypot(x,z)-228)>15&&
  hypot(x,z-248)>26&&hypot(x,z+248)>26
 const rotSafe=(x,z,w,d,h,shape,tint,yaw=0,district)=>{
  if(clear(x,z,w,d)&&clear(-x,-z,w,d)){add(x,z,w,d,h,shape,tint,yaw,district);add(-x,-z,w,d,h,shape,tint,yaw,district);return true}
  return false}
 const tryRot=(cands,w,d,h,shape,tint,district)=>{for(let [x,z] of cands)if(rotSafe(x,z,w,d,h,shape,tint,0,district))return true;return false}
 // Central island: Raffles-inspired horizontal sky-bridge towers (quad)
 // + arena pillars/grandstands around the confluence plaza.
 rot(42,42,11,11,82,'step',0,0,'raffles');rot(42,-42,11,11,76,'step',1,0,'raffles')
 rot(56,62,10,10,64,'twist',2,0,'raffles');rot(62,-56,10,10,58,'twist',3,0,'raffles')
 for(let i=0;i<12;i++){
  let a=i*Math.PI/6+ .26,x=cos(a)*58,z=sin(a)*58
  if(abs(x)<25||abs(z)<25)continue
  rotSafe(x,z,3.4,3.4,30,'slab',i%8,a,'neon')
 }
 for(let s of [-1,1])for(let k=0;k<3;k++)
  rotSafe(s*(66+k*9),s*(66+k*9),20-k*3,7,4+k*3.4,'step',5,s*.785,'cliff')
 // Hongyadong-inspired stacked cliffside terraces along both riverbanks:
 // stepped lit tiers descending the gorge (rotational pairs).
 for(let k=0;k<6;k++){
  let x=86+k*13,z=.55*x+30-k*2
  rotSafe(x,z,12,9,26-k*2.6,'terrace',k%8,-.5,'cliff')
  rotSafe(x,-z,12,9,24-k*2.4,'terrace',(k+3)%8,.5,'cliff')
 }
 for(let k=0;k<5;k++){ // second terrace stair, other bank
  let x=104+k*14,z=.55*x-32+k*2
  rotSafe(x,z,11,8,20-k*2,'cliffhouse',k%8,-.5,'cliff')
 }
 // High-rise clusters on the mountain plateaus (several cyberpunk cores).
 for(let [cx,cz] of [[176,196],[196,-150],[128,128],[150,-104],[104,214],[222,96]]){
  for(let i=0;i<10;i++){
   let x=cx+(rnd()-.5)*52,z=cz+(rnd()-.5)*52
   rotSafe(x,z,7+rnd()*6,7+rnd()*6,34+rnd()*52,pick(shapes),Math.floor(rnd()*8),(rnd()-.5)*.3,
    rnd()<.4?'neon':'cqglass')
  }
 }
 // Monorail-through-building towers + pagoda old-town landmarks.
 tryRot([[118,168],[96,196],[142,196]],13,13,56,'mono',1,'cqglass')
 tryRot([[168,-84],[196,-64],[150,-128]],13,13,50,'mono',3,'cqglass')
 tryRot([[206,206],[226,176],[176,232]],12,12,38,'pagoda',4,'oldtown')
 tryRot([[92,-196],[120,-214],[70,-168]],11,11,32,'pagoda',6,'oldtown')
 // Port district on the bay edge: warehouses, control towers, cranes base.
 for(let z of [-196,-128,-64,64,128,196])for(let s of [-1,1])
  rotSafe(246*s,z+(rnd()-.5)*10,12,16,12+rnd()*10,'slab',Math.floor(rnd()*8),0,'port')
 tryRot([[238,32],[238,-96]],7,7,34,'control',3,'port')
 // Dense hillside infill: seeded grid, rejection-checked, height and
 // district follow elevation (old housing low, glass/neon high cores).
 for(let gx=-258;gx<=258;gx+=19)for(let gz=-258;gz<=258;gz+=19){
  if(gx<0||(gx===0&&gz<=0))continue
  if(rnd()>.6)continue
  let x=gx+(rnd()-.5)*7,z=gz+(rnd()-.5)*7
  if(hypot(x,z)<64)continue
  let elev=terrain(6,x,z),core=hypot(x,z)<175
  let h=core?18+rnd()*40:elev>32?10+rnd()*24:8+rnd()*18
  let shape=pick(core?shapes:elev>26?['cliffhouse','terrace','step','slab','pagoda']:['cliffhouse','souk','step','slab','twin','dome'])
  let district=core&&rnd()<.5?'neon':elev>30?'hillside':undefined
  rotSafe(x,z,6+rnd()*5.5,6+rnd()*5.5,h,shape,Math.floor(rnd()*8),(rnd()-.5)*.26,district)
 }
 return blocks
}

export function layout(map){
 if(map===6)return chongqingLayout()
 if(map===5)return dubaiLayout()
 let blocks=[]
 for(let s of [-1,1])for(let t of [-1,1]){
  for(let [x,z,w,d,h] of [
   [[25,38,7,14,12],[78,85,15,6,18],[111,23,6,8,25]],
   [[42,15,5,15,16],[20,80,10,5,9],[90,55,6,28,19],[117,112,7,7,28]],
   [[60,60,13,13,26],[16,18,5,5,17],[98,12,11,8,11],[21,108,4,11,9]],
   [[36,53,16,5,12],[111,66,8,14,21],[64,109,5,10,16]],
   [[34,48,12,36,31],[94,80,11,19,24],[70,9,9,8,13],[123,20,6,9,29]]
  ][map])blocks.push({x:s*x,z:t*z,w,d,h})
 }
 return blocks
}
export const inside=(b,p,r=0)=>abs(b.x-p.x)<b.w+r&&abs(b.z-p.z)<b.d+r&&p.y<b.h+r
// Conservative turning envelope covers the outer wheel arches and the optional blade.
export const radius=p=>p.kit===3?3.7:3.25
export const blocked=(p,b)=>abs(b.x-p.x)<b.w+radius(p)&&abs(b.z-p.z)<b.d+radius(p)&&p.y<b.h+1.65
export function surface(map,blocks,x,z){
 let h=terrain(map,x,z)
 for(const b of blocks)if(abs(b.x-x)<=b.w&&abs(b.z-z)<=b.d)h=max(h,b.h)
 return h
}
export function obstruction(a,b,blocks){
 let fraction=1
 for(let wall of blocks){
  let lo=0,hi=1
  for(let [k,r] of [['x',wall.w],['y',wall.h/2],['z',wall.d]]){
   let d=b[k]-a[k],offset=(k==='y'?r:wall[k])-a[k]
   if(abs(d)<1e-8){if(abs(offset)>r){hi=-1;break}continue}
   let left=(offset-r)/d,right=(offset+r)/d
   lo=max(lo,min(left,right));hi=min(hi,max(left,right))
  }
  if(hi>=lo)fraction=min(fraction,lo)
 }
 return fraction
}
export function separate(players,blocks,map){
 const push=(p,x,z)=>{
  let next={x:clamp(p.x+x,-bounds(map),bounds(map)),z:clamp(p.z+z,-bounds(map),bounds(map)),y:p.y,kit:p.kit}
  if(abs(next.x-p.x-x)>.00001||abs(next.z-p.z-z)>.00001||blocks.some(b=>blocked(next,b)))return false
  p.x=next.x;p.z=next.z;p.y=max(p.y,terrain(map,p.x,p.z)+1.2)
  return true
 }
 for(let pass=0;pass<10;pass++){
  let changed=false
  for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
   let a=players[i],b=players[j]
   if(a.dead||b.dead||abs(a.y-b.y)>=3.6)continue
   let x=b.x-a.x,z=b.z-a.z,d=hypot(x,z),overlap=radius(a)+radius(b)-d
   if(overlap<=.0001)continue
   x=d?x/d:1;z=d?z/d:0
   let half=overlap*.5+.001
   let left=push(a,-x*half,-z*half),right=push(b,x*half,z*half)
   if(!left&&right)push(b,x*half,z*half)
   if(!right&&left)push(a,-x*half,-z*half)
   if(!left&&!right){
    // In a corner the separation normal can be blocked on both sides.
    for(let sign of [1,-1]){
     if(push(b,-z*half*sign,x*half*sign)||push(a,z*half*sign,-x*half*sign))break
    }
   }
   if(!pass){
    const da=sin(a.yaw)*x+cos(a.yaw)*z,db=sin(b.yaw)*x+cos(b.yaw)*z
    const closing=da*a.v-db*b.v
    if(closing>0){
     const ma=[1,.82,1.42][a.frame]||1,mb=[1,.82,1.42][b.frame]||1
     const impulse=1.16*closing/(1/ma+1/mb)
     a.v-=impulse*da/ma;b.v+=impulse*db/mb
    }
   }
   changed=true
  }
  if(!changed)break
 }
}
export function drive(p,u,map,blocks,dt){
 const mass=[1,.93,.76,1.12,.94][p.armor]
 const agility=[1,1.22,.82][p.frame]*(p.kit===1?1.1:1)*mass,speed=[42,52,34][p.frame]*(p.kit===1?1.12:1)*mass
 const thrust=+!!u.w-!!u.s,turn=+!!u.d-!!u.a
 p.yaw=angle(p.yaw+turn*dt*agility*(p.air?1.7:2.2))
 p.v=clamp((p.v+thrust*dt*34*agility)*Math.exp(-dt*(u.brake?9:.53)),-speed*.64,speed)
 const delta=p.v*dt*(p.boost>0?1.65:1)*(water(map,p.x,p.z)&&!p.air&&p.kit!==2?.38:1)
 const hit=()=>blocks.some(b=>blocked(p,b))
 let x=p.x,z=p.z,nx=clamp(x+sin(p.yaw)*delta,-bounds(map),bounds(map)),nz=clamp(z+cos(p.yaw)*delta,-bounds(map),bounds(map))
 p.x=nx;if(hit()){p.x=x;p.v*=.72}
 p.z=nz;if(hit()){p.z=z;p.v*=.72}
 const floor=terrain(map,p.x,p.z)+1.2
 p.vy=u.hold||u.brake&&p.air?0:u.fly?agility*(thrust?10:18):max(-24,p.vy-38*dt)
 p.y=clamp(p.y+p.vy*dt,floor,ceiling(map))
 p.air=p.y>floor+.05
 if(!p.air||p.y===ceiling(map))p.vy=0
 for(let b of blocks)if(blocked(p,b)){p.y=b.h+1.66;p.vy=0}
}




