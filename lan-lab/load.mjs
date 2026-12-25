// A separate worker hosts the production HTTP loop; clients share no game state.
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {createHost} from './server.mjs'
import {setTimeout as sleep} from 'node:timers/promises'
import {once} from 'node:events'
import {writeFileSync} from 'node:fs'
if(!isMainThread){
 const server=createHost()
 server.listen(0,'127.0.0.1',()=>parentPort.postMessage(server.address().port))
 parentPort.on('message',()=>{server.close();server.closeAllConnections();parentPort.close()})
}else{
 const worker=new Worker(new URL(import.meta.url))
 const [port]=await once(worker,'message')
 const now=()=>performance.now()
 const post=async(route,body)=>{
  let r=await fetch('http://127.0.0.1:'+port+'/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4000)})
  if(!r.ok)throw Error(route+' '+r.status)
  return r.json()
 }
 const results=[]
 try{
 for(let count of [1,2,20]){
  const seats=[]
  for(let i=0;i<count;i++)seats.push(await post('join',{name:'Load'+i,primary:1,secondary:1}))
  const initial=await post('setup',{...seats[0],mode:0,map:1,bots:0,limit:20})
  let lat=[],seen=new Set(),moving=new Set(),errors=0,first,last,peak=0,slow=0
  const start=now(), duration=Number(process.argv[3]||20)*1000
  await Promise.all(seats.map(async(s,i)=>{
   let yaw=initial.players[i].yaw
   while(now()-start<duration+2000){
    const t=(now()-start)/1000,before=now()
    try{
     const m=await post('play',{...s,input:{w:true,d:(t+i)%4<1,a:(t+i)%4>3,fly:(t+i)%8<2,fire:true,alt:true,yaw,pitch:.025}})
     const after=now(),p=m.players.find(q=>q.id===s.id)
     yaw=p.yaw
     if(m.round!==initial.round||m.end||m.players.length!==count)throw Error('invalid round')
     if(t>=2){
      lat.push(after-before)
      if(p.fired[0])seen.add(i)
      if(Math.abs(p.v)>3)moving.add(i)
      peak=Math.max(peak,m.shots.length)
      if(i===0){
       let sample={at:(before+after)/2,time:m.time}
       first??=sample;last=sample
       slow=Math.max(slow,Math.abs((last.at-first.at)/1000-(first.time-last.time)))
      }
     }
    }catch{errors++}
    await sleep(32)
   }
  }))
  lat.sort((a,b)=>a-b)
  const q=p=>+lat[Math.floor(lat.length*p)].toFixed(2)
  let wall=(last.at-first.at)/1000,game=first.time-last.time
  let row={count,wall:+wall.toFixed(3),game:+game.toFixed(3),driftMs:Math.round(1000*(wall-game)),maxErrorMs:Math.round(slow*1000),requests:lat.length,rps:+(lat.length*1000/duration).toFixed(1),p50:q(.5),p95:q(.95),p99:q(.99),peakShots:peak,firing:seen.size,moving:moving.size,errors}
  results.push(row);console.log(row)
  await Promise.all(seats.map(s=>post('leave',s)))
 }
 writeFileSync((process.argv[2]||'load')+'.json',JSON.stringify(results,null,2))
 }finally{worker.postMessage('stop')}
}
