import {attach} from './stream.mjs'
import http from 'node:http'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {networkInterfaces} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {Match} from './match.mjs'
import {Garage} from './career.mjs'
import {catalog} from './expanded/arena.mjs'
// Keep fractional elapsed time across late callbacks. Bound physics work on stalls.
export function makeClock(game,start=performance.now()){
 let previous=start,carry=0
 return now=>{
  carry+=Math.max(0,now-previous)
  previous=now
  const due=Math.floor(carry/25)
  carry-=due*25
  const steps=Math.min(8,due)
  for(let i=0;i<steps;i++)game.step(i===0?(due-steps+1)*.025:.025)
  return steps
 }
}
export function createHost(path,lan=false){
 const garage=new Garage(path),users=new Map(),profiles=new Map()
 const game=new Match((id,n,event)=>{
  const profile=profiles.get(id)
  if(!profile)return
  profile.balance+=n;profile.earned+=n
  if(event)profile[event]++
  garage.dirty=true
 })
 const cache=new Map()
 function leave(key,p){users.get(key)?.socket?.destroy();game.remove(p.id);users.delete(key);profiles.delete(p.id);cache.clear()}
 const assets=new Map(["/","/client.mjs","/arena.mjs","/render.mjs","/motion.mjs","/sound.mjs","/fleet.glb","/fleet.mjs","/display.mjs","/gpu.mjs","/shaders.mjs","/qr.mjs"].map(route=>[route,readFileSync(new URL("./expanded/"+(route==="/"?"index.html":route.slice(1)),import.meta.url))]))
 for(let [key,file] of Object.entries({engine:'3s-6a3032440a78',jet:'4s-4a49bf6589f9',shot:'1s-bbf6267015d0',impact:'1s-112aec0f69d6',blast:'3s-2458e3fe32c6'})){
  assets.set('/'+key+'.wav',readFileSync(new URL('./expanded/audio/music-'+file+'.wav',import.meta.url)))
 }
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
  try{
   if(req.method==='GET'&&assets.has(req.url)){
    let data=assets.get(req.url)
    res.writeHead(200,{'Content-Type':req.url==='/'?'text/html; charset=utf-8':req.url.endsWith('.glb')?'model/gltf-binary':req.url.endsWith('.wav')?'audio/wav':'text/javascript'});return res.end(data)
   }
   if(req.method!=='POST'||req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host))return send(403,'Invalid request')
   let data=''
   for await(let part of req){data+=part;if(data.length>2048)return send(413,'Too large')}
   let o=JSON.parse(data)
   if(req.url==='/garage')return send(200,{...garage.open(o.account),career:game.career})
   if(req.url==='/buy'){
    if(typeof o.account!=='string'||!Object.hasOwn(garage.profiles,o.account))return send(403,'Invalid account')
    try{return send(200,garage.buy(o.account,o.sku,catalog))}
    catch(e){return send(400,e.message)}
   }
   if(req.url==='/join'){
    if(game.players.length===20){
     let bot=game.players.find(p=>p.bot)
     if(bot)game.remove(bot.id)
    }
    let account=typeof o.account==='string'&&Object.hasOwn(garage.profiles,o.account)?garage.profiles[o.account]:null
    let p=game.add(o,false,account),key=randomUUID()
    cache.clear()
    profiles.set(p.id,account)
    users.set(key,{p,last:Date.now(),wallet:()=>account?.balance??null})
    return send(200,{key,id:p.id})
   }
   let user=users.get(o.key)
   if(!user)return send(401,'Session expired')
   let {p}=user
   user.last=Date.now()
   if(req.url==='/leave'){leave(o.key,p);return send(200,true)}
   if(req.url==='/setup'){
    if(p.id!==game.host)return send(403,'Host only')
    game.configure(o)
    cache.clear()
   }else if(req.url==='/addresses'){
    if(p.id!==game.host||!lan||req.socket.remoteAddress!=='127.0.0.1')return send(200,[])
    return send(200,Object.values(networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal).map(n=>'http://'+n.address+':'+req.socket.localPort))
   }else if(req.url==='/play')p.u=o.input||{}
   else return send(404,'Unknown')
   // Serialize only the public portion once per simulation tick.
   const shared=snapshot(o.compact===true)
   res.writeHead(200,{'Content-Type':'application/json'})
   res.end(shared+',"wallet":'+JSON.stringify(profiles.get(p.id)?.balance??null)+'}')
  }catch(e){send(400,e.message==='Arena full'?e.message:'Invalid data')}
 })
 function snapshot(compact){
  if(!cache.has(compact)){
   const data=game.snapshot()
   if(compact){
    data.traces=data.shots.map(s=>[s.x,s.y,s.z,s.g,s.owner,s.life,s.a,s.b])
    delete data.shots
   }
   cache.set(compact,JSON.stringify(data,(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v).slice(0,-1))
  }
  return cache.get(compact)
 }
 const broadcast=attach(server,users,snapshot)
 const advance=makeClock(game)
 let timer=setInterval(()=>{
  for(let [key,{p,last}] of users){
   if(Date.now()-last>500)p.u={}
   if(Date.now()-last>15000)leave(key,p)
  }
  if(advance(performance.now())){cache.clear();broadcast()}
 },10)
 function save(){try{garage.save()}catch(e){console.error('Could not save garage:',e.message)}}
 const saver=setInterval(save,1000)
 server.on('close',()=>{clearInterval(timer);clearInterval(saver);save()})
 return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 let lan=process.argv.includes('--lan'),port=Number(process.env.PORT||8585)
 const server=createHost(fileURLToPath(new URL('profiles-'+port+'.json',import.meta.url)),lan)
 server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
  console.log('Play here: http://127.0.0.1:'+port)
  if(lan)for(let n of Object.values(networkInterfaces()).flat())if(n.family==='IPv4'&&!n.internal)console.log('Possible LAN address: http://'+n.address+':'+port)
 })
 process.once('SIGINT',()=>{server.close();server.closeAllConnections()})
}


