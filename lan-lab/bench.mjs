// Development only. Starts an ephemeral game, never exposes the capture sink on a LAN.
import http from 'node:http'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {createHost} from './server.mjs'
import {Match} from './match.mjs'
const game=createHost(), handle=game.listeners('request')[0]
mkdirSync('evidence',{recursive:true})
const m=new Match()
for(let name of ['Pilot','Vela','Mica','Jett'])m.add({name})
m.configure({mode:1,map:3})
m.players.forEach((q,i)=>Object.assign(q,{x:[-7,7,-12,19][i],z:[-61,-40,-24,29][i],yaw:[.12,-1.7,1,-2][i],y:[3.2,3.2,7,3.2][i],air:false,shield:0,kick:i===1?1:0}))
m.fire(m.players[1],6,0,0);Object.assign(m.shots[0],{x:0,z:-48,y:3})
m.effects.push({x:11,z:-24,y:5,life:.35})
game.removeListener('request',handle)
game.on('request',async(req,res)=>{
 const route=req.url.split('?')[0]
 res.setHeader('Cache-Control','no-store')
 if(route==='/bench'){res.setHeader('Content-Type','text/html');res.end(readFileSync('bench.html'));return}
 if(/^\/previous\/(?:render|gpu|shaders|motion|arena)\.mjs$/.test(route)){
  res.setHeader('Content-Type','text/javascript');res.end(readFileSync('.'+route));return
 }
 if(route==='/fixture'){res.end(JSON.stringify(m.snapshot()));return}
 if(route==='/original.mjs'){res.setHeader('Content-Type','text/javascript');res.end(readFileSync('benchmark-original.mjs'));return}
 if(route.startsWith('/capture/')){
  if(req.headers.origin!=='http://127.0.0.1:8599'||!/^\/capture\/(?:stage(?:Old|New|Fleet)[0-3]|speed(?:Old|New|Fleet)|stage(?:[0-9]|10)|(?:desktop|inapp)-(?:before|after))$/.test(route)){res.writeHead(403);res.end();return}
  let bytes=[],size=0
  for await(const b of req){size+=b.length;if(size>6000000){res.writeHead(413);res.end();return}bytes.push(b)}
  const data=Buffer.concat(bytes),png=route.includes('stage')
  if(png?data.toString('ascii',1,4)!=='PNG':data[0]!==123){res.writeHead(400);res.end();return}
  writeFileSync('evidence/'+route.slice(9)+(png?'.png':'.json'),data);res.end('ok');return
 }
 if(/^\/(?:gpu|shaders|qr|render|motion|client|arena)\.mjs$/.test(route)&&existsSync('expanded'+route)){
  res.setHeader('Content-Type','text/javascript');res.end(readFileSync('expanded'+route));return
 }
 handle(req,res)
})
game.listen(8599,'127.0.0.1',()=>console.log('Test harness http://127.0.0.1:8599/bench'))


