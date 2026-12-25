import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {Match} from './match.mjs'
import {base,inside} from './expanded/arena.mjs'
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
 for(let map=0;map<5;map++)for(let mode=0;mode<4;mode++){
  let m=new Match();m.add({});m.configure({mode,map,bots:9})
  for(let p of m.players)assert.ok(!m.blocks.some(b=>inside(b,p,1.6)))
  step(m,300)
  for(let p of m.players)assert.ok(Number.isFinite(p.x+p.y+p.z+p.hp))
 }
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


