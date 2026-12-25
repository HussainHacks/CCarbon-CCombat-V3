import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {isUtf8} from 'node:buffer'

// Our wire protocol accepts small, masked UTF-8 JSON messages and RFC 6455 control frames.
// No extensions or compression negotiated. Bound both the per-client input and output queues.
function frame(op,data){
 const n=data.length,head=Buffer.alloc(n<126?2:n<=65535?4:10)
 head[0]=128|op
 if(n<126)head[1]=n
 else if(n<=65535){head[1]=126;head.writeUInt16BE(n,2)}
 else {head[1]=127;head.writeBigUInt64BE(BigInt(n),2)}
 return Buffer.concat([head,data])
}
export function attach(server,users,snapshot){
 const connections=new Set()
 server.on('upgrade',(req,socket,head)=>{
  const h=req.headers,key=h['sec-websocket-key']
  if(req.url!=='/stream'||req.method!=='GET'||h.upgrade?.toLowerCase()!=='websocket'||
     h['sec-websocket-version']!=='13'||!key||!/^[a-zA-Z0-9+/]{22}==$/.test(key)||
     (h.origin&&h.origin!=='http://'+h.host)||connections.size>=40)return socket.destroy()
  const accept=createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  socket.setNoDelay(true)
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n')
  let user,buffer=Buffer.alloc(0),partial=null
  connections.add(socket)
  const auth=setTimeout(()=>socket.destroy(),3000)
  socket.on('error',()=>socket.destroy())
  socket.on('close',()=>{
   clearTimeout(auth);connections.delete(socket)
   if(user?.socket===socket){user.socket=null;user.pending=null;user.p.u={}}
  })
  function message(bytes){
   if(!isUtf8(bytes))return socket.destroy()
   let obj
   try{obj=JSON.parse(bytes.toString())}catch{return socket.destroy()}
   if(!user){
    user=users.get(obj?.key)
    if(!user||user.socket&&!user.socket.destroyed)return socket.destroy()
    clearTimeout(auth);user.socket=socket;user.gzip=obj.gzip===true
   }
   if(user.socket!==socket||!obj?.input||typeof obj.input!=='object')return socket.destroy()
   user.last=Date.now()
   const input=obj.input
   // Preserve quick presses until the next simulation tick.
   for(const k of ['fire','alt','mine','bail','release'])if(user.pending?.[k])input[k]=true
   user.pending=input
   user.p.u=input
   user.echo=Number.isFinite(obj.sent)?obj.sent:0
  }
  function receive(chunk){
   buffer=Buffer.concat([buffer,chunk])
   while(buffer.length>=2&&!socket.destroyed){
    const code=buffer[0]&15,fin=buffer[0]&128
    let n=buffer[1]&127,offset=2
    if(buffer[0]&112||!(buffer[1]&128)||n===127||code>=8&&(!fin||n>125))return socket.destroy()
    if(n===126){if(buffer.length<4)return;n=buffer.readUInt16BE(2);offset=4}
    if(n>2048)return socket.destroy()
    if(buffer.length<offset+4+n)return
    const bytes=buffer.subarray(offset+4,offset+4+n)
    for(let j=0;j<n;j++)bytes[j]^=buffer[offset+(j%4)]
    buffer=buffer.subarray(offset+4+n)
    if(code===8)return socket.end(frame(8,Buffer.alloc(0)))
    if(code===9){socket.write(frame(10,bytes));continue}
    if(code===10)continue
    if(code===1&&!partial)partial=bytes
    else if(code===0&&partial)partial=Buffer.concat([partial,bytes])
    else return socket.destroy()
    if(partial.length>2048)return socket.destroy()
    if(fin){message(partial);partial=null}
   }
  }
  socket.on('data',receive)
  if(head.length)receive(head)
 })
 const close=server.close.bind(server)
 server.close=(...args)=>{for(const socket of connections)socket.destroy();return close(...args)}
 return ()=>{
  let shared,compressed
  for(const u of users.values()){
   u.pending=null
   const s=u.socket
   if(!s||s.destroyed||s.writableLength>32768)continue
   shared??=snapshot(true)
   if(u.gzip){
    compressed??=gzipSync(shared+'}',{level:1})
    const meta=Buffer.alloc(16)
    meta.writeDoubleLE(u.echo);meta.writeDoubleLE(u.wallet()??-1,8)
    s.write(frame(2,Buffer.concat([meta,compressed])))
    continue
   }
   const data=shared+',"wallet":'+JSON.stringify(u.wallet())+',"echo":'+u.echo+'}'
   s.write(frame(1,Buffer.from(data)))
  }
 }
}
