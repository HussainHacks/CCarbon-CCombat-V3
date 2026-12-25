// Fixed version 2-L, byte mode, mask 0. Longest IPv4 HTTP URL is 28 bytes.
export function qr(text){
 const bytes=new TextEncoder().encode(text)
 if(bytes.length>32)throw RangeError('Use an IPv4 address')
 let bits=[]
 function put(x,n){for(let i=n-1;i>=0;i--)bits.push((x>>i)&1)}
 put(4,4);put(bytes.length,8)
 for(let x of bytes)put(x,8)
 put(0,4)
 let data=[]
 for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((x,b)=>2*x+b,0))
 for(let i=0;data.length<34;i++)data.push(i%2?17:236)
 function mul(a,b){
  let r=0
  while(b){if(b&1)r^=a;b>>=1;a=(a<<1)^((a&128)?285:0)}
  return r
 }
 let poly=[1]
 for(let i=0,x=1;i<10;i++,x=mul(x,2)){
  let q=[...poly,0]
  poly.forEach((v,j)=>q[j+1]^=mul(v,x));poly=q
 }
 let stream=data.concat(Array(10).fill(0))
 for(let i=0;i<34;i++){
  let x=stream[i];poly.forEach((v,j)=>stream[i+j]^=mul(x,v))
 }
 bits=[]
 for(let x of [...data,...stream.slice(-10)])put(x,8)
 let grid=Array.from({length:25},()=>Array(25).fill(null))
 for(let i=0;i<25;i++)grid[i][6]=grid[6][i]=1-i%2
 for(let [x,y] of [[3,3],[21,3],[3,21],[18,18]]){
  let r=x===18?2:4
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   let d=Math.max(Math.abs(i),Math.abs(j))
   if(grid[y+i]?.[x+j]===undefined)continue
   grid[y+i][x+j]=+(r===2?d!==1:d!==2&&d!==4)
  }
 }
 const format=i=>(0x77c4>>i)&1
 for(let i=0;i<15;i++){
  if(i<=7)grid[i<6?i:i+1][8]=format(i)
  else grid[8][i===8?7:14-i]=format(i)
  if(i<8)grid[8][24-i]=format(i)
  else grid[10+i][8]=format(i)
 }
 grid[17][8]=1
 let index=0,up=true
 for(let col=24;col>0;col-=2){
  if(col===6)col--
  for(let k=0;k<25;k++)for(let x of [col,col-1]){
   let y=up?24-k:k
   if(grid[y][x]===null)grid[y][x]=(bits[index++]||0)^+((x+y)%2===0)
  }
  up=!up
 }
 return grid
}
export function drawJoin(target,url){
 let modules=qr(url),canvas=document.createElement('canvas')
 canvas.width=canvas.height=198
 let g=canvas.getContext('2d')
 g.fillStyle='#fff';g.fillRect(0,0,198,198);g.fillStyle='#041624'
 modules.forEach((row,y)=>row.forEach((v,x)=>{if(v)g.fillRect(24+x*6,24+y*6,6,6)}))
 target.src=canvas.toDataURL();target.alt='Join at '+url
}
