import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {createHost,makeClock} from './server.mjs'
import {Match} from './match.mjs'
import {base,blocked,separate,radius,obstruction,layout,dist} from './expanded/arena.mjs'
import {Motion} from './expanded/motion.mjs'
import {qr} from './expanded/qr.mjs'

function play(mode=0){
 const m=new Match(),a=m.add({secondary:1}),b=m.add({})
 m.configure({mode,map:1})
 for(let [p,z] of [[a,0],[b,60]])Object.assign(p,{x:0,y:1.2,z,yaw:0,shield:0})
 return {m,a,b}
}
test('fixed clock keeps remainder, limits catch-up and counts exact round boundary',()=>{
 let {m}=play(),advance=makeClock(m,0)
 for(let i=1;i<=100;i++)advance(i*31.25)
 assert.ok(Math.abs(m.time-296.875)<1e-7)
 assert.equal(advance(4125),8)
 assert.ok(Math.abs(m.time-295.875)<1e-7)
 advance(300000);assert.equal(m.end,8)
 let round=m.round;advance(308000);assert.equal(m.round,round+1)
 m.configure({mode:3});advance(314000);assert.equal(m.time,300)
})
test('bumper and blade stay outside the wall during boost and turning',()=>{
 for(let kit of [0,3]){
  const {m,a}=play()
  Object.assign(a,{kit,x:20,z:66,v:42,u:{w:true},boost:3})
  for(let i=0;i<80;i++){
   m.step();assert.ok(a.z+radius(a)<=75)
   assert.ok(!m.blocks.some(w=>blocked(a,w)))
  }
  assert.ok(a.z>69);a.u={d:true,brake:true}
  for(let i=0;i<90;i++){m.step();assert.ok(!m.blocks.some(w=>blocked(a,w)))}
 }
})
test('head-on, coincident, airborne and wall-pinned pairs',()=>{
 const {m,a,b}=play()
 Object.assign(a,{v:42,u:{w:true}});Object.assign(b,{v:42,yaw:Math.PI,u:{w:true}})
 for(let i=0;i<55;i++){m.step();assert.ok(b.z-a.z>=6.499)}
 Object.assign(a,{x:0,z:0,v:0,u:{}});Object.assign(b,{x:0,z:0,v:0,u:{}})
 m.step();assert.ok(dist(a,b)>=6.5)
 Object.assign(a,{x:20,z:71.74});Object.assign(b,{x:20,z:70})
 separate([a,b],m.blocks,1);assert.ok(dist(a,b)>=6.49);assert.ok(a.z<=71.75)
 Object.assign(b,{...a,y:15});separate([a,b],m.blocks,1);assert.equal(a.z,b.z)
})
test('walls block lock-on, obstruct chase view, permit high flight and support landing',()=>{
 const {m,a,b}=play()
 Object.assign(a,{x:20,z:60});Object.assign(b,{x:20,z:95})
 assert.ok(obstruction(a,b,m.blocks)<1);m.step();assert.equal(a.lock,0)
 Object.assign(a,{z:80,y:16,vy:-18})
 for(let i=0;i<40;i++)m.step()
 assert.ok(a.y>=10.65&&a.y<11)
 assert.equal(obstruction({...a,y:15},{...b,y:15},m.blocks),1)
})
test('CTF carrier gun lock, G drops flag on roof, survivor returns, respawn clears bailout',()=>{
 const {m,a,b}=play(2)
 Object.assign(a,base(2),{u:{fire:true,alt:true}});m.step()
 assert.deepEqual(a.fired,[0,0]);assert.equal(m.shots.length,0)
 Object.assign(a,{x:20,z:80,y:15,u:{bail:true,alt:true}})
 m.step();assert.ok(a.dead);assert.equal(m.flags[2],0);assert.equal(m.drops[2].y,10.7)
 assert.equal(m.shots.length,0)
 Object.assign(b,m.drops[2]);m.step();assert.equal(m.drops[2],null)
 for(let i=0;i<161;i++)m.step()
 assert.equal(a.dead,0);assert.equal(a.bail,0)
})
test('locked altitude and predicted movement do not mutate server position',()=>{
 const {m,a}=play()
 Object.assign(a,{y:23,air:true,vy:12,v:24,u:{hold:true,w:true}})
 for(let i=0;i<35;i++)m.step()
 assert.equal(a.y,23)
 let old=a.z,view=new Motion().sample(m.snapshot(),.016,a.id,a.u,.04)
 assert.ok(view.players[0].z>old);assert.equal(a.z,old)
})
test('private career survives a server restart, compact and full clients share the same tick',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'veyl-')),path=join(dir,'save.json')
 let key
 for(let pass=0;pass<2;pass++){
  const server=createHost(path)
  server.listen(0,'127.0.0.1');await once(server,'listening')
  const post=async(route,body)=>{const res=await fetch('http://127.0.0.1:'+server.address().port+'/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(res.status,200);return res.json()}
  try{
   let result=await post('garage',{account:key});key=result.key
   if(pass===0)await post('buy',{account:key,sku:'primary1'})
   else assert.deepEqual(result.profile.owned,['primary1'])
   let a=await post('join',{account:key,primary:1}),b=await post('join',{})
   let state=await post('setup',{...a,career:true,mode:2})
   assert.equal(state.players[0].guns[0],2);assert.equal(state.wallet,0)
   assert.deepEqual(await post('addresses',a),[])
   let compact=await post('play',{...b,compact:true})
   assert.equal(compact.wallet,null);assert.equal(compact.players.length,2)
   assert.ok(Array.isArray(compact.traces));assert.ok(!('shots' in compact))
   assert.ok(!JSON.stringify(compact).includes(key))
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
 }
 unlinkSync(path);rmdirSync(dir)
})
test('QR encodes an IPv4 invite and the byte payload can be read back',()=>{
 const url='http://192.168.125.253:8383',m=qr(url)
 assert.equal(m.length,25);assert.ok(m.flat().every(x=>x===0||x===1))
 let data=[]
 for(let x=24;x>=1;x-=2){
  if(x===6)x--
  let up=(data.length===0||[20,16,12,8,3].includes(x))
  for(let i=0;i<25;i++)for(let j=x;j>=x-1;j--){
   let y=up?24-i:i
   if(y===6||j===6||j<=8&&(y<=8||y>=17)||j>=17&&y<=8||j>=16&&j<=20&&y>=16&&y<=20)continue
   data.push(m[y][j]^+((j+y)%2===0))
  }
 }
 let bits=data.join('')
 assert.equal(parseInt(bits.slice(0,4),2),4)
 assert.equal(parseInt(bits.slice(4,12),2),url.length)
 assert.equal(Array.from(url,(_,i)=>String.fromCharCode(parseInt(bits.slice(12+i*8,20+i*8),2))).join(''),url)
})
