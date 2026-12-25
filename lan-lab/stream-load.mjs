import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {createHost} from './server.mjs'
import {gunzipSync} from 'node:zlib'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import {writeFileSync} from 'node:fs'
if(!isMainThread){
 const server=createHost()
 server.listen(0,'127.0.0.1',()=>parentPort.postMessage(server.address().port))
 parentPort.on('message',()=>{server.close();server.closeAllConnections();parentPort.close()})
}else{
 const worker=new Worker(new URL(import.meta.url))
 const [port]=await once(worker,'message'),host='127.0.0.1:'+port
 const post=async(path,body)=>(await fetch('http://'+host+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()
 const seats=[],ages=[],moving=new Set(),firing=new Set()
 let start=Infinity,bytes=0,errors=0,first,last,peak=0
 try{
  for(let i=0;i<20;i++){
   const user=await post('join',{name:'Socket'+i,primary:1,secondary:1})
   const ws=new WebSocket('ws://'+host+'/stream')
   ws.binaryType='arraybuffer';await once(ws,'open')
   const pilot={ws,user,yaw:0,count:0};seats.push(pilot)
   ws.onmessage=e=>{
    const now=performance.now(),m=JSON.parse(gunzipSync(Buffer.from(e.data,16))),p=m.players.find(p=>p.id===user.id)
    pilot.yaw=p.yaw
    if(now<start+2000)return
    if(m.players.length!==20||m.end)errors++
    bytes+=Buffer.byteLength(e.data);ages.push(now-new DataView(e.data).getFloat64(0,true));pilot.count++
    if(Math.abs(p.v)>3)moving.add(i)
    if(p.fired[0])firing.add(i)
    peak=Math.max(peak,m.traces.length)
    if(!i){first??={now,time:m.time};last={now,time:m.time}}
   }
  }
  await post('setup',{...seats[0].user,limit:20,map:1,mode:0})
  start=performance.now()
  const timer=setInterval(()=>seats.forEach(({ws,user,yaw},i)=>{
   let sent=performance.now(),t=(sent-start)/1000+i
   if(ws.readyState!==1){errors++;return}
   ws.send(JSON.stringify({gzip:true,key:user.key,sent,input:{w:true,d:t%4<1,a:t%4>3,fly:t%8<2,fire:true,alt:true,yaw,pitch:.025}}))
  }),25)
  await wait(22000);clearInterval(timer)
  ages.sort((a,b)=>a-b)
  const stats={snapshots:ages.length,perSeat:seats.map(p=>p.count),errors,bytes,peak,moving:moving.size,firing:firing.size,
   p95EchoAgeMs:ages[Math.floor(ages.length*.95)],wallMs:last.now-first.now,gameMs:1000*(first.time-last.time)}
  console.log(stats);writeFileSync('evidence/stream-load.json',JSON.stringify(stats,null,2))
 }finally{for(let p of seats)p.ws.close();worker.postMessage('stop')}
}
