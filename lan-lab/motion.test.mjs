import test from 'node:test'
import assert from 'node:assert/strict'
import {Motion} from './expanded/motion.mjs'
import {angle} from './expanded/arena.mjs'
import {Match} from './match.mjs'
function fixture(){
 const world=new Match(),p=world.add({})
 world.configure({map:1,mode:0})
 Object.assign(p,{x:0,z:0,y:1.2,yaw:0,v:0,vy:0,air:false})
 const motion=new Motion()
 const step=(dt=1/60)=>motion.sample(world.snapshot(),dt).players[0]
 step()
 return {world,p,step}
}
test('pods extend progressively and retract, landing compression settles',()=>{
 const {p,step}=fixture()
 Object.assign(p,{air:true,y:10,vy:-12})
 let start=step()
 assert.ok(start.deploy>0&&start.deploy<.1)
 for(let i=0;i<45;i++)step()
 assert.ok(step().deploy>.99)
 Object.assign(p,{air:false,y:1.2,vy:0})
 assert.ok(step().suspension>0)
 for(let i=0;i<60;i++)step()
 assert.ok(step().deploy<.001&&Math.abs(step().suspension)<.001)
})
test('bank and chase lag follow the short arc at 30, 60 and 120 Hz',()=>{
 for(let rate of [30,60,120]){
  const {p,step}=fixture()
  p.air=true;p.y=15
  let q
  for(let i=1;i<=rate*2;i++){
   p.yaw=angle(i*1.7/rate)
   q=step(1/rate)
   assert.ok(Math.abs(angle(p.yaw-q.viewYaw))<.32)
  }
  assert.ok(q.roll<-.24&&q.roll>-.68)
  assert.ok(angle(q.yaw-q.viewYaw)>.08)
  p.dead=1;step();p.dead=0;p.yaw=0
  assert.equal(step().viewYaw,0)
 }
})
test('aim is replicated independently and recoil decays',()=>{
 let {p,step,world}=fixture()
 p.u={yaw:1.3,pitch:.27,fire:true};p.shield=0
 world.step()
 let q=step()
 assert.ok(q.az>0&&q.el>0&&q.kick>.5)
 for(let i=0;i<40;i++)q=step()
 assert.ok(Math.abs(q.az-1.3)<.01&&q.kick<.01)
})
