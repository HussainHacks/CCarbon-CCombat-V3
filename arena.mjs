export const modes=['Deathmatch','Team Deathmatch','Capture the Flag','Freeplay']
export const maps=['Sunbreak Basin','Polar Relay','Ember Works','Tidecross','Split Mesa']
export const frames=['Combat Car','Sprinter Car','Heavy']
export const guns=['Plasma','Rocket','Minigun','Missile','Shotgun','Rail','Mine','Grapple','EMP','Grenade','Flame','Laser']
export const clips=[25,6,150,4,8,3,1,1,4,5,60,1]
export const primary=[0,2,4,10,11],secondary=[1,3,5,7,8,9]
export const items=['Proximity Mine','EMP1','Temporary Boost','Temporary Shield','Concussion Mine']
export const catalog=[
 ['primary',1,'Minigun',1000],['primary',2,'Shotgun',6000],['primary',3,'Flamethrower',650],['primary',4,'Laser cannon',1750],
 ['secondary',1,'Missile launcher',1300],['secondary',2,'Railgun',1400],['secondary',3,'Grappling hook',350],['secondary',4,'EMP grenade launcher',750],['secondary',5,'Grenade launcher',500],
 ['frame',1,'Sprinter Car',900],['frame',2,'Heavy',800],['kit',1,'Sprinter Bodykit',3500],['kit',2,'Aquatic Bodykit',300],['kit',3,'Ramming Blade',850],
 ['armor',1,'Ninja Regenerating Armor',4000],['armor',2,'Heavy Armor',950],['armor',3,'Light Armor',400],['armor',4,'Shock Armor',600],
 ...items.slice(1).map((name,i)=>['item',i+1,name,250+i*100])
].map(([field,index,name,price])=>({field,index,name,price,id:field+index,tunable:['primary','secondary'].includes(field)&&name!=='Grappling hook'}))
export function licensed(options,profile){
 let loadout={...options,tiers:[0,0]}
 for(let item of catalog)if(options[item.field]===item.index){
  if(!profile?.owned.includes(item.id))loadout[item.field]=0
  else if(item.tunable)loadout.tiers[item.field==='primary'?0:1]=profile.levels[item.id]||0
 }
 return loadout
}
export const {sin,cos,hypot,atan2,min,max,abs}=Math
export const clamp=(v,l,h)=>max(l,min(h,v))
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z,(a.y||0)-(b.y||0))
export const angle=a=>atan2(sin(a),cos(a))
export const base=t=>({x:0,y:2,z:t===1?-123:123})
export function terrain(map,x,z){
 if(map===1)return 0
 if(map===3)return water(map,x,z)?0:2
 if(map===4)return 10*Math.sin(x*.039)**2*(.6+.4*Math.cos(z*.08))
 return (map===2?3:9)*sin(x*.045)**2*cos(z*.041)**2
}
export function water(map,x,z){return map===3&&abs(z)<30&&abs(x)>10&&abs(abs(x)-80)>10}
export function layout(map){
 let blocks=[]
 for(let s of [-1,1])for(let t of [-1,1]){
  for(let [x,z,w,d,h] of [
   [[25,38,7,14,12],[78,85,15,6,18],[111,23,6,8,25]],
   [[42,15,5,15,16],[20,80,10,5,9],[90,55,6,28,19],[117,112,7,7,28]],
   [[60,60,13,13,26],[16,18,5,5,17],[98,12,11,8,11],[21,108,4,11,9]],
   [[36,53,16,5,12],[111,66,8,14,21],[64,109,5,10,16]],
   [[34,48,12,36,31],[94,80,11,19,24],[70,9,9,8,13],[123,20,6,9,29]]
  ][map])blocks.push({x:s*x,z:t*z,w,d,h})
 }
 return blocks
}
export const inside=(b,p,r=0)=>abs(b.x-p.x)<b.w+r&&abs(b.z-p.z)<b.d+r&&p.y<b.h+r
export function drive(p,u,map,blocks,dt){
 const mass=[1,.93,.76,1.12,.94][p.armor]
 const agility=[1,1.22,.82][p.frame]*(p.kit===1?1.1:1)*mass,speed=[42,52,34][p.frame]*(p.kit===1?1.12:1)*mass
 const thrust=+!!u.w-!!u.s,turn=+!!u.d-!!u.a
 p.yaw=angle(p.yaw+turn*dt*agility*(p.air?1.7:2.2))
 p.v=clamp((p.v+thrust*dt*34*agility)*Math.exp(-dt*(u.brake?9:.53)),-speed*.64,speed)
 const delta=p.v*dt*(p.boost>0?1.65:1)*(water(map,p.x,p.z)&&!p.air&&p.kit!==2?.38:1)
 let x=p.x,z=p.z
 p.x=clamp(x+sin(p.yaw)*delta,-147,147)
 p.z=clamp(z+cos(p.yaw)*delta,-147,147)
 if(blocks.some(b=>inside(b,p,1.6))){
  p.x=x;p.z=z;p.v*=-.28
 }
 const floor=terrain(map,p.x,p.z)+1.2
 p.vy=u.brake&&p.air?0:u.fly?agility*(thrust?10:18):max(-24,p.vy-38*dt)
 p.y=clamp(p.y+p.vy*dt,floor,48)
 p.air=p.y>floor+.05
 if(!p.air||p.y===48)p.vy=0
 for(let b of blocks)if(inside(b,p,1.6)){p.y=b.h+1.61;p.vy=0}
}



