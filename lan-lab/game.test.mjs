import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {Match} from './match.mjs'
import {base,inside,layout,water,bounds,ceiling,terrain} from './expanded/arena.mjs'
import {createHost} from './server.mjs'
const step=(m,n)=>{while(n-->0)m.step()}
function setup(mode=0){
 let m=new Match(),a=m.add({secondary:1}),b=m.add({primary:1})
 m.configure({map:1,mode})
 Object.assign(a,{x:0,y:1.2,z:0,yaw:0,shield:0})
 Object.assign(b,{x:0,y:1.2,z:40,yaw:0,shield:0})
 return {m,a,b}
}
test('flight, brake hover and landing',()=>{
 let {m,a}=setup()
 a.u={fly:true,w:true};step(m,40);assert.ok(a.y>10&&a.z>10)
 let y=a.y;a.u={brake:true};step(m,40);assert.equal(a.y,y);assert.ok(a.v<.1)
 a.u={};step(m,80);assert.equal(a.y,1.2)
})
test('targeting, missile damage, minigun clip and reload',()=>{
 let {m,a,b}=setup()
 assert.equal(b.ammo[0],150)
 a.u={alt:true,yaw:0,pitch:0};m.step();assert.equal(a.lock,b.id);assert.equal(m.shots[0].target,b.id)
 a.u={};step(m,24);assert.equal(b.hp,65)
 b.ammo[0]=1;b.u={fire:true};m.step();b.u={};assert.equal(b.ammo[0],0);step(m,82);assert.equal(b.ammo[0],150)
})
test('streak, assist, team points, respawn and round restart',()=>{
 let {m,a,b}=setup(1),c=m.add({})
 m.damage(c,b,10);m.damage(a,b,100)
 assert.equal(c.mult,1.1);assert.equal(a.credits,135);assert.equal(b.dead,5)
 step(m,202);assert.equal(b.hp,100)
 for(let i=1;i<6;i++){m.spawn(b);b.shield=0;m.damage(a,b,100)}
 assert.equal(a.mult,2);assert.equal(a.drone,12);assert.equal(m.scores[1],6)
 m.time=.01;m.step();assert.ok(m.end);step(m,322);assert.equal(a.k,0)
})
test('bodykit and regen stack with five-second delay',()=>{
 let {m,a,b}=setup();b.kit=1;b.armor=1;m.damage(a,b,40)
 assert.ok(Math.abs(b.hp-70.1)<1e-6)
 step(m,199);assert.ok(Math.abs(b.hp-70.1)<1e-6)
 step(m,41);assert.ok(Math.abs(b.hp-71.1)<.04)
})
test('flag recovery and capture',()=>{
 let {m,a}=setup(2)
 Object.assign(a,base(2));m.step();assert.equal(m.flags[2],a.id)
 Object.assign(a,base(1));m.step();assert.equal(m.scores[1],1)
 Object.assign(a,base(2));m.step();m.remove(a.id);assert.equal(m.flags[2],0)
})
test('mine and Freeplay exclusions',()=>{
 let {m,a,b}=setup(3);a.u={mine:true};m.step();b.z=1;m.step()
 assert.equal(b.hp,32);m.damage(a,b,40);assert.equal(a.k,0);assert.equal(a.credits,0);assert.equal(m.time,300)
})
test('all arenas and modes run with bots and valid spawns',()=>{
 for(let map=0;map<7;map++)for(let mode=0;mode<4;mode++){
  let m=new Match();m.add({});m.configure({mode,map,bots:9})
  for(let p of m.players)assert.ok(!m.blocks.some(b=>inside(b,p,1.6)))
  step(m,300)
  for(let p of m.players)assert.ok(Number.isFinite(p.x+p.y+p.z+p.hp))
 }
})
test('Neon Dubai v4 cyberpunk sand arena, icons and clear',()=>{
 let blocks=layout(5)
 assert.equal(bounds(5),290);assert.equal(ceiling(5),112)
 assert.ok(blocks.length>210) // v4 denser infill + arena + icons
 assert.ok(new Set(blocks.map(b=>b.shape)).size>=12)
 assert.ok(Math.max(...blocks.map(b=>b.bh))>90)
 assert.ok(Math.min(...blocks.map(b=>b.bh))<12)
 assert.ok(blocks.every(b=>!water(5,b.x,b.z)))
 for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
  let a=blocks[i],b=blocks[j]
  assert.ok(Math.abs(a.x-b.x)>=a.w+b.w||Math.abs(a.z-b.z)>=a.d+b.d)
 }
 // Heightfield: hills, valley, lakes, beaches; rotationally symmetric.
 let hs=[]
 for(let x=-280;x<=280;x+=14)for(let z=-280;z<=280;z+=14){
  hs.push(terrain(5,x,z))
  assert.ok(Math.abs(terrain(5,x,z)-terrain(5,-x,-z))<1e-9)
  if(!water(5,x,z))assert.ok(terrain(5,x,z)>=.35)
 }
 assert.ok(Math.max(...hs)>15&&Math.min(...hs)<0)
 assert.ok(terrain(5,198,198)>14) // park hill
 assert.ok(terrain(5,120,-84)<terrain(5,100,-84)) // lake basin slope
 assert.ok(water(5,168,-84)&&water(5,-168,84)&&terrain(5,168,-84)<0) // lakes
 assert.ok(terrain(5,0,0)>terrain(5,60,26*Math.sin(60*.011)+8*Math.sin(60*.027))+1) // bridge over creek valley
 // Buildings seated on terrain with floors/districts; roof = seat+height.
 for(let b of blocks){
  assert.ok(Number.isFinite(b.y0+b.bh+b.floors)&&b.floors>=2&&b.district)
  assert.ok(Math.abs(b.h-(b.y0+b.bh))<1e-9&&b.h<ceiling(5))
  assert.ok(b.y0<=terrain(5,b.x,b.z)+.01)
 }
 assert.ok(Math.max(...blocks.map(b=>b.y0))>12) // hillside buildings
 assert.ok(new Set(blocks.map(b=>b.district)).size>=8) // + neon/sand districts
 // v4 icons: giant frame, twin twisted, dome+minarets, control tower.
 assert.ok(blocks.some(b=>b.shape==='frame'&&b.bh>70))
 assert.ok(blocks.filter(b=>b.shape==='twist'&&b.bh>50).length>=4)
 assert.ok(blocks.some(b=>b.shape==='dome'&&b.bh===23)&&blocks.filter(b=>b.shape==='minaret').length>=4)
 assert.ok(blocks.filter(b=>b.shape==='control').length>=2)
 assert.ok(terrain(5,60,282)>terrain(5,60,240)+2) // sand arena rim
 assert.equal(base(1,5).z,-248);assert.ok(base(1,5).y>4)
 assert.ok(water(5,100,26)&&water(5,188,72)&&water(5,-198,198)&&!water(5,0,0)&&!water(5,188,0))
 let m=new Match();m.add({});m.configure({mode:2,map:5,bots:9});assert.equal(m.pads.length,12)
 for(let p of m.players)assert.ok(!blocks.some(b=>inside(b,p,1.6))&&!water(5,p.x,p.z))
 step(m,600)
 for(let p of m.players)assert.ok(Number.isFinite(p.x+p.y+p.z+p.hp)&&Math.abs(p.x)<=290&&Math.abs(p.z)<=290&&p.y<=112)
})

test('Neon Chongqing mountain city, rivers, bay and clear',()=>{
 let blocks=layout(6)
 assert.equal(bounds(6),290);assert.equal(ceiling(6),142)
 assert.ok(blocks.length>220)
 assert.ok(new Set(blocks.map(b=>b.shape)).size>=12)
 assert.ok(new Set(blocks.map(b=>b.district)).size>=7)
 assert.ok(Math.max(...blocks.map(b=>b.bh))>75)
 assert.ok(blocks.every(b=>!water(6,b.x,b.z)&&b.cq===1))
 for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
  let a=blocks[i],b=blocks[j]
  assert.ok(Math.abs(a.x-b.x)>=a.w+b.w||Math.abs(a.z-b.z)>=a.d+b.d)
 }
 // Drastic elevation, rotationally symmetric, dry land above water.
 let hs=[]
 for(let x=-280;x<=280;x+=14)for(let z=-280;z<=280;z+=14){
  hs.push(terrain(6,x,z))
  assert.ok(Math.abs(terrain(6,x,z)-terrain(6,-x,-z))<1e-9)
  if(!water(6,x,z))assert.ok(terrain(6,x,z)>=1.2)
 }
 assert.ok(Math.max(...hs)>48&&Math.min(...hs)<0)
 assert.ok(terrain(6,188,188)>38) // great mountain
 // Two converging rivers + bay, island/avenues/ring decks dry.
 assert.ok(water(6,150,82.5)&&water(6,150,-82.5)&&water(6,-150,82.5)&&water(6,-150,-82.5))
 assert.ok(water(6,276,60)&&water(6,-276,40)) // bay / ocean edge
 assert.ok(!water(6,0,0)&&!water(6,0,150)&&!water(6,150,0)&&!water(6,106,106))
 // Buildings seated across wildly different base heights.
 for(let b of blocks){
  assert.ok(Number.isFinite(b.y0+b.bh+b.floors)&&b.floors>=2&&b.district)
  assert.ok(Math.abs(b.h-(b.y0+b.bh))<1e-9&&b.h<ceiling(6))
  assert.ok(b.y0<=terrain(6,b.x,b.z)+.01)
 }
 assert.ok(Math.max(...blocks.map(b=>b.y0))>42) // cliff-top bases
 assert.ok(Math.min(...blocks.map(b=>b.y0))<8) // gorge/port bases
 // Icons: sky-bridge towers, cliff terraces, monorail towers, pagodas, port.
 assert.ok(blocks.filter(b=>b.district==='raffles'&&b.bh>55).length>=6)
 assert.ok(blocks.filter(b=>b.shape==='terrace').length>=8)
 assert.ok(blocks.filter(b=>b.shape==='mono').length>=2)
 assert.ok(blocks.filter(b=>b.shape==='pagoda').length>=2)
 assert.ok(blocks.filter(b=>b.district==='port').length>=8)
 assert.equal(base(1,6).z,-248);assert.ok(base(1,6).y>20)
 let m=new Match();m.add({});m.configure({mode:2,map:6,bots:9});assert.equal(m.pads.length,12)
 for(let pad of m.pads)assert.ok(!water(6,pad.x,pad.z))
 for(let p of m.players)assert.ok(!blocks.some(b=>inside(b,p,1.6))&&!water(6,p.x,p.z))
 step(m,600)
 for(let p of m.players)assert.ok(Number.isFinite(p.x+p.y+p.z+p.hp)&&Math.abs(p.x)<=290&&Math.abs(p.z)<=290&&p.y<=142)
 // Dubai still present as its own map.
 assert.ok(layout(5).length>210)
})
test('loopback HTTP sessions, replication, host permissions, handoff and capacity',async t=>{
 const s=createHost();s.listen(0,'127.0.0.1');await once(s,'listening')
 t.after(()=>{s.close();s.closeAllConnections()})
 let url='http://127.0.0.1:'+s.address().port+'/'
 async function post(path,data={},status=200){
  let r=await fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  assert.equal(r.status,status);return r.json()
 }
 for(let file of ['','client.mjs','render.mjs','arena.mjs'])assert.equal((await fetch(url+file)).status,200)
 let a=await post('join',{name:'One'}),b=await post('join',{name:'Two'})
 await post('setup',b,403);await post('play',{},401)
 let round=await post('setup',{...a,mode:1,map:1,bots:2})
 assert.equal(round.players.length,4)
 await post('play',{...a,input:{w:true,fly:true}})
 await new Promise(resolve=>setTimeout(resolve,220))
 let seen=await post('play',b);assert.ok(seen.players[0].y>2);assert.equal(seen.players[0].name,'One')
 assert.ok(!JSON.stringify(seen).includes(a.key))
 await post('leave',a);assert.equal((await post('play',b)).host,b.id)
 await Promise.all(Array.from({length:19},()=>post('join')))
 assert.equal((await post('play',b)).players.length,20)
 await post('join',{},400)
})


