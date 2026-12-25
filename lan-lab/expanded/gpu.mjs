import {vertex,fragment,flat,screen} from './shaders.mjs'
// Periodic height field with ridged fractures. RG stores tangent slopes, B albedo variation, A cavity/roughness.
function stone(){
 const n=256,h=new Float32Array(n*n),out=new Uint8Array(n*n*4)
 let seed=731
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 for(let scale=4;scale<=256;scale*=2){
  const f=Float32Array.from({length:scale*scale},rand)
  const get=(x,y)=>f[(x%scale)+scale*(y%scale)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   let u=x*scale/n,v=y*scale/n,i=u|0,j=v|0
   u-=i;v-=j
   const a=get(i,j)*(1-u)+get(i+1,j)*u,b=get(i,j+1)*(1-u)+get(i+1,j+1)*u
   h[y*n+x]+=(a+(b-a)*v-.5)*Math.pow(scale/4,-.31)
  }
 }
 const val=(x,y)=>h[(x&255)+n*(y&255)]
 for(let i=0;i<h.length;i++){
  let fracture=Math.exp(-Math.abs(h[i]-.06)*47)
  out[i*4+2]=Math.min(255,Math.max(0,130+h[i]*116-fracture*50))
  out[i*4+3]=Math.round(255*(.4+rand()*.6)*(1-fracture))
  h[i]-=fracture*.45
 }
 for(let i=0;i<h.length;i++){
  const x=i%256,y=i>>8
  out[i*4]=128+Math.round(126*Math.tanh((val(x-1,y)-val(x+1,y))*3))
  out[i*4+1]=128+Math.round(126*Math.tanh((val(x,y-1)-val(x,y+1))*3))
 }
 return out
}
function program(g,v,f){
 const p=g.createProgram()
 for(let [type,src] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
  let s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s)
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
  g.attachShader(p,s);g.deleteShader(s)
 }
 g.linkProgram(p)
 if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
 return p
}
const swatches=new Map()
function rgb(str){
 if(!swatches.has(str)){
  let s=str==='white'?'ffffff':str.slice(1)
  if(s.length===3)s=[...s].map(x=>x+x).join('')
  swatches.set(str,[0,2,4].map(i=>Math.pow(parseInt(s.slice(i,i+2),16)/255,2.2)))
 }
 return swatches.get(str)
}
const surfaces={Satin:[5,'#2a3541'],Glass:[7,'#132837'],Intake:[5,'#0d141c'],Alloy:[6,'#b5c1c9'],Porcelain:[4,'#f6eed6']}
const lamps=new Set(['#ff335b','#ff5335','#fff7c2','#83ffff','#cefaff','#46dcffaa','#d1ffff','#5feaffbb','#5dffd0','#ffbf3e'])
const chrome=new Set(['#8395a2','#324256','#95aeb7','#465668','#668197'])
export function initGPU(hud){
 const c=document.createElement('canvas')
 const g=c.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})
 if(!g)return null
 const maxSize=Math.min(g.getParameter(g.MAX_RENDERBUFFER_SIZE),g.getParameter(g.MAX_TEXTURE_SIZE))
 const geo=program(g,vertex,fragment),quad=program(g,flat,screen)
 let data=new Float32Array(7*60000),used=0,staticKey='',staticEnd=0
 const buffer=g.createBuffer()
 g.bindBuffer(g.ARRAY_BUFFER,buffer)
 for(let i=0;i<3;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,i===2?1:3,g.FLOAT,false,28,i*12)}
 const bind=(unit,tex)=>{g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,tex)}
 const detail=g.createTexture()
 bind(0,detail);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,256,256,0,g.RGBA,g.UNSIGNED_BYTE,stone());g.generateMipmap(g.TEXTURE_2D)
 function target(w,h,shadow=false){
  const frame=g.createFramebuffer(),tex=g.createTexture(),depth=g.createRenderbuffer()
  g.bindFramebuffer(g.FRAMEBUFFER,frame);bind(4,tex)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,shadow?g.NEAREST:g.LINEAR)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,shadow?g.NEAREST:g.LINEAR)
  for(let axis of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,axis,g.CLAMP_TO_EDGE)
  if(shadow){
   g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,w,h,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null)
   g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,tex,0)
   g.drawBuffers([g.NONE]);g.readBuffer(g.NONE)
  }else{
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
   g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)
   g.bindRenderbuffer(g.RENDERBUFFER,depth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h)
   g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,depth)
  }
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incomplete')
  return {frame,tex,w,h,free(){g.deleteFramebuffer(frame);g.deleteTexture(tex);g.deleteRenderbuffer(depth)}}
 }
 let shadow,scene,reflection,dirty=true,capacity=0
 c.id='world';c.style.pointerEvents='none';hud.before(c)
 const uniforms=new Map()
 function uniformsFor(p){
  if(!uniforms.has(p))uniforms.set(p,Object.fromEntries('stage pass quality mapId lens eye size yaw tick detail depthMap mirrorMap scene cars walls wallCount count'.split(' ').map(s=>[s,g.getUniformLocation(p,s)])))
  return uniforms.get(p)
 }
 return {
  useStatic(key){
   if(key!==staticKey){used=0;staticKey=key;return false}
   used=staticEnd
   return true
  },
  commitStatic(){staticEnd=used;dirty=true},
  // Camera-facing additive quads. Texture coordinates occupy the tint attribute.
  plume(start,end,r,C,S){
   let a=[start[0]-C*r,start[1],start[2]+S*r],b=[start[0]+C*r,start[1],start[2]-S*r]
   let u=[end[0]-C*r,end[1],end[2]+S*r],v=[end[0]+C*r,end[1],end[2]-S*r]
   if(used+42>data.length){let next=new Float32Array(data.length*2);next.set(data);data=next}
   for(let p of [a,b,u,u,b,v]){
    data.set(p,used);used+=3
    data[used++]=p===a||p===u?-1:1;data[used++]=p===a||p===b?0:1;data[used++]=0;data[used++]=10
   }
  },
  // Transform each indexed GLB vertex once before appending to the shared draw buffer.
  hull(model,o,paint){
   const c=Math.cos(o.yaw),s=Math.sin(o.yaw),cr=Math.cos(o.roll||0),sr=Math.sin(o.roll||0)
   const cp=Math.cos(o.pitch||0),sp=Math.sin(o.pitch||0)
   for(const part of model){
    const {coords,indices,material}=part
    const xyz=part.world??=new Float32Array(coords.length)
    for(let j=0;j<coords.length;j+=3){
     const x=coords[j],y=coords[j+1],z=coords[j+2]
     const u=x*cr-y*sr,v=x*sr+y*cr,w=z*cp-v*sp
     xyz[j]=o.x+u*c+w*s;xyz[j+1]=o.y+v*cp+z*sp;xyz[j+2]=o.z+w*c-u*s
    }
    if(used+indices.length*7>data.length){const next=new Float32Array(data.length*2+indices.length*7);next.set(data);data=next}
    const [mat,col]=surfaces[material]||[4,paint],tint=rgb(col)
    for(let i=0;i<indices.length;i++){
     const j=indices[i]*3
     data[used++]=xyz[j];data[used++]=xyz[j+1];data[used++]=xyz[j+2]
     data[used++]=tint[0];data[used++]=tint[1];data[used++]=tint[2];data[used++]=mat
    }
   }
  },
  face(v,color,kind){
   if(color==='#10212c99')return
   let m=lamps.has(color)?9:kind
   if(m===4){
    if(chrome.has(color))m=6
    else if(['#101c25','#1c2934','#0c1620','#0a101a','#121a23'].includes(color))m=5
    else if(['#122536','#203951','#88c5d7'].includes(color))m=7
   }
   let [r,b,l]=rgb(color)
   if(used+v.length*21>=data.length){let next=new Float32Array(data.length*2);next.set(data);data=next}
   for(let i=2;i<v.length;i++)for(let k of [0,i-1,i]){
    const pos=v[k]
    data[used++]=pos[0];data[used++]=pos[1];data[used++]=pos[2];data[used++]=r;data[used++]=b;data[used++]=l;data[used++]=m
   }
  },
  draw({vents,W,H,F,X,Y,C,S,eye,ui,cars,blocks,map}){
   const quality=ui.quality??1,stage=ui.stage??10
   const scale=Math.min((ui.scale??1)*(window.devicePixelRatio||1),maxSize/Math.max(W,H))
   const w=Math.max(2,Math.round(W*scale)),h=Math.max(2,Math.round(H*scale))
   if(!scene||w!==c.width||h!==c.height){
    c.width=w;c.height=h;scene?.free();reflection?.free()
    scene=target(w,h);reflection=target(w>>1,h>>1)
   }
   ui.backend='WebGL2'
   const vertices=used/7
   for(let jet of vents)this.plume(jet.start,jet.end,jet.r*1.85,C,S)
   if(capacity<data.length){
    capacity=data.length
    g.bufferData(g.ARRAY_BUFFER,data.byteLength,g.DYNAMIC_DRAW)
    dirty=true
   }
   const offset=dirty?0:staticEnd
   g.bufferSubData(g.ARRAY_BUFFER,offset*4,data,offset,used-offset)
   dirty=false;used=0
   function begin(target){
    g.bindFramebuffer(g.FRAMEBUFFER,target?.frame||null)
    g.viewport(0,0,target?.w||w,target?.h||h);g.clearColor(.09,.12,.15,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
   }
   function draw(p,pass){
    g.useProgram(p)
    const u=uniformsFor(p)
    g.uniform1i(u.pass,pass);g.uniform1i(u.stage,stage);g.uniform1i(u.quality,quality);g.uniform1i(u.mapId,map)
    g.uniform4f(u.lens,2*F/W,2*F/H,2*X/W-1,1-2*Y/H);g.uniform2f(u.yaw,C,S)
    g.uniform2f(u.size,w,h);g.uniform3f(u.eye,eye.x,eye.y,eye.z)
    g.uniform1f(u.tick,(ui.stamp??performance.now())*.001)
    if(p===geo){
     g.uniform1i(u.detail,0);g.uniform1i(u.depthMap,1);g.uniform1i(u.mirrorMap,2)
     g.uniform1i(u.count,cars.length);g.uniform1i(u.wallCount,Math.min(20,blocks.length))
     if(cars.length)g.uniform4fv(u.cars,cars.flatMap(x=>[x.x,x.y,x.z,0]))
     g.uniform4fv(u.walls,blocks.slice(0,20).flatMap(x=>[x.x,x.z,x.w,x.d]))
     g.enable(g.DEPTH_TEST);g.drawArrays(g.TRIANGLES,0,vertices)
     if(pass===0&&vents.length){
      g.depthMask(false);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE)
      g.drawArrays(g.TRIANGLES,vertices,vents.length*6)
      g.disable(g.BLEND);g.depthMask(true)
     }
    }else{
     g.disable(g.DEPTH_TEST);g.uniform1i(u.detail,0);g.uniform1i(u.scene,3);g.drawArrays(g.TRIANGLES,0,3)
    }
   }
   bind(1,detail);bind(2,detail);bind(3,detail)
   if(quality===2&&stage>=5){
    shadow??=target(2048,2048,true)
    begin(shadow);draw(geo,1);bind(1,shadow.tex)
   }
   if(quality===2&&stage>=10&&(map===3||map>=5)){
    begin(reflection);draw(geo,2);bind(2,reflection.tex)
   }
   begin(scene);draw(quad,3);draw(geo,0)
   begin(null);bind(3,scene.tex)
   if(quality===2&&stage>=8){
    g.generateMipmap(g.TEXTURE_2D)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
   }
   draw(quad,4)
  }
 }
}
