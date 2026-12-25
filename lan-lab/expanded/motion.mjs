import {angle,clamp,terrain,cos,sin,drive,layout,blocked,separate} from './arena.mjs'

// Visual springs run locally. Collision positions and hit tests remain authoritative.
function spring(body,key,goal,rate,dt){
 const speed=key+'Speed'
 const d=body[key]-goal,v=body[speed]||0,e=Math.exp(-rate*dt)
 body[key]=goal+(d+(v+rate*d)*dt)*e
 body[speed]=(v-rate*(v+rate*d)*dt)*e
}
export class Motion {
 constructor(){this.cars=new Map()}
 sample(state,dt,localId,input,age=0){
  dt=clamp(dt,.0001,.08)
  if(this.round!==state.round){this.cars.clear();this.round=state.round}
  for(let id of this.cars.keys())if(!state.players.some(q=>q.id===id))this.cars.delete(id)
  const blocks=layout(state.map)
  let players=state.players.map(p=>{
   const local=p.id===localId
   if(local&&!p.dead&&!p.stun&&!p.hook&&!state.end){
    p={...p}
    for(let left=clamp(age,0,.085);left>0;left-=.025)drive(p,input,state.map,blocks,Math.min(.025,left))
   }
   let m=this.cars.get(p.id)
   if(!m||p.dead||m.dead||Math.hypot(p.x-m.x,p.z-m.z)>16){
    m={x:p.x,y:p.y,z:p.z,yaw:p.yaw,v:p.v,roll:0,pitch:0,bounce:0,steer:0,rpm:0,dead:p.dead,air:p.air,vy:p.vy,ammo:[...p.ammo],kick:0}
    Object.assign(m,{deploy:p.air?1:0,viewYaw:p.yaw,az:p.az??p.yaw,el:p.el??0})
    this.cars.set(p.id,m)
   }
   let turn=clamp(angle(p.yaw-m.yaw)*22,-2.8,2.8),accel=clamp((p.v-m.v)*16,-70,70)
   for(let k of ['x','y','z','v'])m[k]+=(p[k]-m[k])*(1-Math.exp(-(local?54:25)*dt))
   if(blocks.some(b=>blocked({...m,kit:p.kit},b)))Object.assign(m,{x:p.x,y:p.y,z:p.z,bounce:0})
   m.yaw+=angle(p.yaw-m.yaw)*(1-Math.exp(-23*dt))
   let slope=(direction)=>terrain(state.map,m.x+direction*sin(m.yaw)*1.8,m.z+direction*cos(m.yaw)*1.8)
   let grade=Math.atan2(slope(1)-slope(-1),3.6)
   // Shortest-arc follow avoids a full revolution at the heading wrap.
   m.viewYaw+=angle(m.yaw-m.viewYaw)*(1-Math.exp(-11*dt))
   m.az+=angle((p.az??m.yaw)-m.az)*(1-Math.exp(-24*dt))
   m.el+=((p.el??0)-m.el)*(1-Math.exp(-24*dt))
   spring(m,'deploy',p.air?1:0,p.air?11:19,dt)
   spring(m,'roll',-turn*(p.air?.235:Math.abs(p.v)*.0012),10,dt)
   spring(m,'pitch',p.air?clamp(-p.v*.006+p.vy*.006,-.32,.24):grade+accel*.0018,13,dt)
   spring(m,'steer',turn*.17,17,dt)
   if(m.air&&!p.air)m.bounceSpeed=Math.max(-6,m.vy*.3)
   spring(m,'bounce',0,13,dt)
   if(p.ammo.some((n,i)=>n<m.ammo[i]))m.kick=1
   m.kick*=Math.exp(-13*dt);m.ammo=[...p.ammo]
   m.air=p.air;m.vy=p.vy;m.rpm=angle(m.rpm+m.v*dt/.63)
   return {...p,x:m.x,y:m.y+m.bounce,z:m.z,yaw:m.yaw,roll:m.roll,pitch:m.pitch,steer:m.steer,rpm:m.rpm,kick:m.kick,
    viewYaw:m.viewYaw,deploy:m.deploy,az:m.az,el:m.el,suspension:-m.bounce}
  })
  separate(players,blocks,state.map)
  return {...state,players}
 }
}
