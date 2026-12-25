const names=['engine','jet','shot','impact','blast']
let context,bus,clips,loops,loading,last,muted=false
const pending=new Set(),cursor=[0,0]
const gain=(node,value)=>node.gain.setTargetAtTime(value,context.currentTime,.04)
export function volume(value){
 muted=value===0
 if(muted)silence()
 if(bus)gain(bus,value/100)
}
function start(index,level,rate=1,loop=false,when=0){
 const source=context.createBufferSource(),levelNode=context.createGain()
 source.buffer=clips[index];source.loop=loop;source.playbackRate.value=rate
 levelNode.gain.value=level
 if(!loop){pending.add(source);source.onended=()=>pending.delete(source)}
 source.connect(levelNode).connect(bus);source.start(when)
 return {source,levelNode}
}
export async function unlock(value){
 if(!context){
  context=new AudioContext()
  bus=context.createGain()
  bus.connect(context.createDynamicsCompressor()).connect(context.destination)
  volume(value)
 }
 await context.resume()
 loading??=Promise.all(names.map(async(name,i)=>{
  let r=await fetch('/'+name+'.wav')
  if(!r.ok)throw Error('Clip missing')
  let b=await context.decodeAudioData(await r.arrayBuffer())
  if(i>=2)return b
  // Blend the tail into the lead-in so the motor loops without a hard cut.
  let overlap=Math.round(b.sampleRate*.1),length=b.length-overlap
  let loop=context.createBuffer(b.numberOfChannels,length,b.sampleRate)
  for(let channel=0;channel<b.numberOfChannels;channel++){
   let from=b.getChannelData(channel),to=loop.getChannelData(channel)
   to.set(from.subarray(0,length))
   for(let j=0;j<overlap;j++)to[j]=from[length+j]*(1-j/overlap)+to[j]*j/overlap
  }
  return loop
 }))
 clips=await loading
 loops??=[start(0,0,1,true),start(1,0,1,true)]
 return context.state
}
export function silence(){
 for(let s of pending)s.stop()
 pending.clear();cursor.fill(0)
 if(loops)for(let l of loops)gain(l.levelNode,0)
 last=null
}
export function mix(state,p){
 if(!loops||muted||document.hidden){silence();return}
 let power=Math.min(1,Math.abs(p.v)/48)
 let speed=.64+power*.8+(p.boost?.23:0)
 loops[0].source.playbackRate.setTargetAtTime(speed,context.currentTime,.12)
 loops[1].source.playbackRate.setTargetAtTime(.8+power*.25+Math.max(0,p.vy)*.012,context.currentTime,.15)
 gain(loops[0].levelNode,p.dead?0:p.air?.26:.45+power*.42)
 gain(loops[1].levelNode,p.dead||!p.air?0:.6+power*.32)
 if(last&&last.round===state.round&&last.p.id===p.id&&last.p.life===p.life){
  for(let i=0;i<2;i++)if(last.p.fired[i]<p.fired[i]){
   let gun=p.guns[i]
   let n=Math.min(8,p.fired[i]-last.p.fired[i])
   let interval=gun===2?.075:gun===10?.05:.15
   let at=Math.max(context.currentTime,cursor[i])
   for(let j=0;j<n;j++){
    start(2,gun===2||gun===10?.16:.52,[1,.63,1.6,.72,.83,1.26,1,.9,1.3,.8,.55,1.5][gun],false,at)
    at+=interval
   }
   cursor[i]=at
  }
  if(p.hp<last.p.hp)start(3,.62)
  if(p.hit>last.p.hit)start(3,.22,1.85)
  for(let e of state.effects)if(!last.effects.some(a=>a.x===e.x&&a.z===e.z&&a.life>=e.life)){
   let d=Math.hypot(p.x-e.x,p.z-e.z,p.y-e.y)
   if(d<120)start(4,.88/(1+d/20),e.life>.5?.86:1.17)
  }
 }
 last={p,effects:state.effects,round:state.round}
}
