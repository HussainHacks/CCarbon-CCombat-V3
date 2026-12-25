import {angle,clamp,terrain,cos,sin} from './arena.mjs'

// Visual springs run locally. Collision positions and hit tests remain authoritative.
function spring(body,key,goal,rate,dt){
 const speed=key+'Speed'
 const d=body[key]-goal,v=body[speed]||0,e=Math.exp(-rate*dt)
 body[key]=goal+(d+(v+rate*d)*dt)*e
 body[speed]=(v-rate*(v+rate*d)*dt)*e
}
export class Motion {
 constructor(){this.cars=new Map();this.age=0;this.lastState=null}
 sample(state,dt){
  dt=clamp(dt,.0001,.08)
  if(this.lastState!==state){this.lastState=state;this.age=0}else this.age=Math.min(.06,this.age+dt)
  if(this.round!==state.round){this.cars.clear();this.round=state.round}
  for(let id of this.cars.keys())if(!state.players.some(q=>q.id===id))this.cars.delete(id)
  let players=state.players.map(p=>{
   let m=this.cars.get(p.id)
   if(!m||p.dead||m.dead||Math.hypot(p.x-m.x,p.z-m.z)>16){
    m={x:p.x,y:p.y,z:p.z,yaw:p.yaw,v:p.v,roll:0,pitch:0,bounce:0,steer:0,rpm:0,dead:p.dead,air:p.air,vy:p.vy,ammo:[...p.ammo],kick:0}
    this.cars.set(p.id,m)
   }
   let turn=clamp(angle(p.yaw-m.yaw)*22,-2.8,2.8),accel=clamp((p.v-m.v)*16,-70,70)
   for(let k of ['x','y','z','v'])m[k]+=(p[k]-m[k])*(1-Math.exp(-25*dt))
   m.yaw+=angle(p.yaw-m.yaw)*(1-Math.exp(-23*dt))
   let slope=(direction)=>terrain(state.map,m.x+direction*sin(m.yaw)*1.8,m.z+direction*cos(m.yaw)*1.8)
   let grade=Math.atan2(slope(1)-slope(-1),3.6)
   spring(m,'roll',-turn*(p.air?.16:Math.abs(p.v)*.0014),10,dt)
   spring(m,'pitch',p.air?clamp(-p.v*.006+p.vy*.006,-.32,.24):grade+accel*.0018,13,dt)
   spring(m,'steer',turn*.17,17,dt)
   if(m.air&&!p.air)m.bounceSpeed=Math.max(-6,m.vy*.3)
   spring(m,'bounce',0,13,dt)
   if(p.ammo.some((n,i)=>n<m.ammo[i]))m.kick=1
   m.kick*=Math.exp(-13*dt);m.ammo=[...p.ammo]
   m.air=p.air;m.vy=p.vy;m.rpm=angle(m.rpm+m.v*dt/.63)
   return {...p,x:m.x,y:m.y+m.bounce,z:m.z,yaw:m.yaw,roll:m.roll,pitch:m.pitch,steer:m.steer,rpm:m.rpm,kick:m.kick}
  })
  let shots=(state.shots||[]).map(s=>{
   let speed=[145,86,195,74,150,400,0,120,75,82,79,460][s.g]||0
   if(!speed||!this.age)return s
   let d=speed*this.age,cb=Math.cos(s.b)
   return {...s,x:s.x+sin(s.a)*cb*d,y:s.y+Math.sin(s.b)*d,z:s.z+cos(s.a)*cb*d}
  })
  return {...state,players,shots}
 }
}
