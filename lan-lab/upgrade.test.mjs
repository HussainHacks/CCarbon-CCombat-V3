import {decodeFleet} from './expanded/fleet.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createHost} from './server.mjs'
import {adapt,preset,metrics} from './expanded/display.mjs'
import {separate,dist} from './expanded/arena.mjs'
import {Match} from './match.mjs'

test('Blender export contains three complete, bounded, indexed chassis',()=>{
 const meshes=decodeFleet(readFileSync(new URL('./expanded/fleet.glb',import.meta.url)).buffer)
 assert.equal(meshes.length,3)
 for(const mesh of meshes){
  for(const group of ['Glass','Lacquer','Satin','Intake','Alloy'])assert.ok(mesh.some(p=>p.material===group))
  for(const part of mesh){
   assert.ok(part.coords.every(n=>Number.isFinite(n)&&Math.abs(n)<3))
   assert.ok(part.indices.every(i=>i<part.coords.length/3))
  }
 }
})
test('Auto prefers native buffers, reacts to sustained pressure, honors overrides',()=>{
 let ui={};preset(ui)
 assert.equal(ui.scale,1)
 adapt(ui,19);assert.equal(ui.quality,1)
 adapt(ui,35);assert.equal(ui.quality,0)
 for(let i=0;i<7;i++)adapt(ui,31)
 assert.ok(ui.scale<1)
 for(let i=0;i<45;i++)adapt(ui,60)
 assert.equal(ui.quality,2)
 preset(ui,'1')
 for(let i=0;i<15;i++)adapt(ui,19)
 assert.equal(ui.quality,1);assert.equal(ui.scale,1)
 for(const [w,h] of [[375,667],[640,360],[820,500],[1920,1080]]){
  let s=metrics(w,h,2)
  assert.equal(s.width,w*2);assert.equal(s.height,h*2)
  assert.ok(w/s.scale>=564&&h/s.scale>=479)
 }
})
test('pinned edge separates, moving apart preserves momentum, rear end transfers speed',()=>{
 let a={x:146,y:2,z:0,yaw:0,v:12},b={...a,x:145}
 separate([a,b],[],1);assert.ok(dist(a,b)>=6.49)
 Object.assign(a,{x:0,z:0,v:20});Object.assign(b,{x:0,z:6,v:5})
 separate([a,b],[],1)
 assert.ok(a.v<20&&b.v>5);assert.equal(a.v+b.v,25)
 const saved=b.v;b.z=5
 separate([a,b],[],1);assert.equal(b.v,saved)
})
test('immobile bot reverses, climbs and resumes pursuit',()=>{
 const match=new Match(),pilot=match.add({})
 match.configure({bots:1,map:1})
 const bot=match.players.find(p=>p.bot)
 Object.assign(bot,{x:0,y:1.2,z:0,yaw:0,v:0})
 Object.assign(pilot,{x:0,z:80,y:1.2})
 const actions=Array.from({length:86},()=>match.ai(bot))
 assert.ok(actions[35].s&&actions[35].fly)
 assert.ok(actions[85].w&&!actions[85].s)
})
test('stream authenticates, pushes multiple ticks, preserves short presses, reconnects and isolates wallets',{timeout:7000},async()=>{
 const server=createHost()
 server.listen(0,'127.0.0.1');await once(server,'listening')
 const host='127.0.0.1:'+server.address().port
 const post=(route,o={})=>fetch('http://'+host+'/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)}).then(r=>r.json())
 const connect=async()=>{
  const ws=new WebSocket('ws://'+host+'/stream')
  await once(ws,'open');return ws
 }
 try{
  let invalid=await connect()
  invalid.send(JSON.stringify({key:'bad',input:{}}));await once(invalid,'close')
  const garage=await post('garage'),a=await post('join',{account:garage.key}),b=await post('join')
  let first=await connect(),second=await connect()
  const next=async ws=>JSON.parse((await once(ws,'message'))[0].data)
  const send=(s,user,input)=>s.send(JSON.stringify({...user,input,sent:55}))
  send(first,a,{w:true,fire:true});send(first,a,{w:true});send(second,b,{})
  const [x,y]=await Promise.all([next(first),next(second)])
  assert.equal(x.wallet,1000);assert.equal(y.wallet,null)
  assert.ok(!JSON.stringify(x).includes(a.key));assert.equal(x.echo,55)
  let z=await next(first)
  assert.ok(z.time<x.time);assert.ok(z.players[0].fired[0])
  first.close();await once(first,'close')
  first=await connect();send(first,a,{bail:true})
  assert.equal((await next(first)).players[0].bail,1)
  await post('leave',a)
  assert.equal((await next(second)).host,b.id)
  second.close()
  await once(second,'close')
  let binary=await connect();binary.binaryType='arraybuffer'
  binary.send(JSON.stringify({...b,gzip:true,sent:100,input:{w:true}}))
  const data=(await once(binary,'message'))[0].data
  assert.equal(new DataView(data).getFloat64(0,true),100)
  assert.equal(new DataView(data).getFloat64(8,true),-1)
  assert.equal(JSON.parse(gunzipSync(Buffer.from(data,16))).players.length,1)
  binary.close()
 }finally{server.close();server.closeAllConnections()}
})
