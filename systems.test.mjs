import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Garage} from './career.mjs'
import {Match} from './match.mjs'
import {catalog,base} from './expanded/arena.mjs'
import {Motion} from './expanded/motion.mjs'

function round(mode=0){
 const m=new Match(),a=m.add({secondary:3}),b=m.add({}),c=m.add({})
 m.configure({mode,map:1})
 for(let [p,z] of [[a,0],[b,30],[c,80]])Object.assign(p,{x:0,y:1.2,z,yaw:0,shield:0})
 return {m,a,b,c}
}
const step=(m,n)=>{while(n-->0)m.step()}
test('carrier cannot shoot, drops on death, attacker can recover, defender can return',()=>{
 let {m,a,b,c}=round(2)
 Object.assign(a,base(2));a.u={fire:true,alt:true};step(m,4)
 assert.equal(m.flags[2],a.id);assert.deepEqual(a.fired,[0,0]);assert.equal(m.shots.length,0)
 a.z=64;m.damage(b,a,200);assert.equal(m.flags[2],0);assert.equal(m.drops[2].z,64)
 c.z=64;m.step();assert.equal(m.flags[2],c.id);assert.equal(m.drops[2],null)
 c.z=36;m.damage(b,c,200);b.z=36;m.step();assert.equal(m.drops[2],null);assert.equal(m.scores[1],0)
})
test('zero-damage hook pulls, prevents switching fire, reloads on damage, death removes tether',()=>{
 let {m,a,b}=round();a.u={alt:true};step(m,11)
 assert.equal(a.hook.target,b.id);assert.equal(b.hp,100);assert.ok(a.z>0)
 a.u={fire:true,alt:true};step(m,3);assert.deepEqual(a.fired,[0,1])
 m.damage(b,a,10);assert.equal(a.hook,null);assert.equal(a.ammo[1],1)
 a.u={alt:true};step(m,9);assert.ok(a.hook);m.damage(b,a,150);assert.equal(a.hook,null);assert.equal(a.ammo[1],1)
})
test('ground hook and manual release',()=>{
 let {m,a}=round();a.y=12;a.u={alt:true,pitch:-.75};step(m,7)
 assert.equal(a.hook.target,0);a.u={release:true};m.step();assert.equal(a.hook,null)
})
test('EMP interrupts firing and temporary boost activates in air',()=>{
 let {m,a,b}=round();a.item=1;a.u={mine:true};m.step();b.z=2;m.step()
 b.u={fire:true};step(m,5);assert.ok(b.stun);assert.equal(b.fired[0],0);assert.equal(b.hp,100)
 a.mine=0;a.item=2;a.u={fly:true,mine:true};m.step();assert.ok(a.boost)
})
test('garage persistence, spending limits, career gating, tuning and rewards',()=>{
 let dir=mkdtempSync(join(tmpdir(),'garage-')),path=join(dir,'profile.json')
 let g=new Garage(path),{key,profile}=g.open()
 g.buy(key,'primary3',catalog);g.buy(key,'primary3',catalog)
 assert.throws(()=>g.buy(key,'primary1',catalog),/Insufficient/)
 g.save();assert.deepEqual(new Garage(path).open(key).profile,profile)
 unlinkSync(path);rmdirSync(dir)
 let m=new Match((id,n)=>profile.balance+=n),a=m.add({primary:3,secondary:3},false,profile),b=m.add({})
 m.configure({career:true});assert.deepEqual(a.guns,[10,1]);assert.equal(a.tiers[0],1)
 b.shield=0;m.damage(a,b,200);assert.equal(profile.balance,235)
 m.configure({career:false});assert.deepEqual(a.guns,[10,7]);assert.equal(a.tiers[0],0)
})
test('motion wraps yaw, banks in air, damps landing, snaps on respawn',()=>{
 let {m,a}=round(),anim=new Motion(),frame=()=>anim.sample(m.snapshot(),1/60).players[0]
 a.yaw=3.13;frame();a.yaw=-3.13;a.air=true;a.v=30
 assert.ok(frame().yaw>3)
 for(let i=0;i<45;i++){a.yaw+=.03;frame()}
 assert.ok(Math.abs(frame().roll)>.12)
 a.vy=-20;frame();a.air=false;a.vy=0;assert.ok(frame().y<a.y)
 for(let i=0;i<90;i++)frame()
 assert.ok(Math.abs(frame().y-a.y)<.001)
 a.dead=1;frame();a.dead=0;a.x=22;assert.equal(frame().x,22)
})
test('rapid shots across reload, volume, mute, tab switch and rejoin never replay stale cues',async t=>{
 const starts=[],stops=[],levels=[]
 let oldFetch=globalThis.fetch
 t.after(()=>{globalThis.fetch=oldFetch;delete globalThis.document;delete globalThis.AudioContext})
 globalThis.document={hidden:false}
 globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(2)})
 globalThis.AudioContext=class{
  currentTime=10
  state='running'
  resume(){}
  createGain(){return {connect(){return this},gain:{setTargetAtTime(x){levels.push(x)}}}}
  createDynamicsCompressor(){return this.createGain()}
  createBufferSource(){return {connect:n=>n,playbackRate:{setTargetAtTime(){}},start:n=>starts.push(n),stop:()=>stops.push(1)}}
  decodeAudioData(){return {sampleRate:100,length:100,numberOfChannels:0}}
  createBuffer(){return {}}
 }
 let {unlock,mix,volume,silence}=await import('./expanded/sound.mjs')
 await unlock(36);assert.equal(levels[0],.36)
 let tick=(n,id=1)=>mix({round:1,effects:[]},{id,life:1,v:12,guns:[2,1],fired:[n,0],ammo:[150-n%150,6]})
 tick(149);tick(153)
 assert.deepEqual(starts.slice(2).map(n=>Math.round(n*1000)),[10000,10075,10150,10225])
 volume(0);assert.equal(stops.length,4);tick(155);volume(25);assert.equal(levels.at(-1),.25)
 tick(163);assert.equal(starts.length,6);tick(164);assert.equal(starts.length,7)
 document.hidden=true;tick(167);document.hidden=false;tick(180);assert.equal(starts.length,7)
 silence();tick(1,2);tick(3,2);assert.equal(starts.length,9)
})
test('EMP upgrades increase stun duration without health damage',()=>{
 let {m,a,b}=round();a.guns[1]=8;a.tiers[1]=3;a.u={alt:true,pitch:.09}
 step(m,16);assert.ok(b.stun>1.4);assert.equal(b.hp,100)
})
test('rapid-fire shot counts survive a magazine change',()=>{
 let {m,a}=round();a.guns[0]=2;a.ammo[0]=2;a.u={fire:true,yaw:1.4}
 step(m,12);assert.equal(a.fired[0],2);assert.equal(a.ammo[0],0)
 step(m,85);assert.ok(a.fired[0]>2);assert.ok(a.ammo[0]>130)
})
