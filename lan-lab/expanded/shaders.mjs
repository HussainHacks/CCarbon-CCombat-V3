// World units: Y up, camera looks down local +Z. RGB lighting stays linear until display.
const common=`#version 300 es
precision highp float;
precision highp int;
uniform vec3 eye;
uniform vec4 lens; // horizontal and vertical scale, then principal point
uniform vec2 yaw, size;
uniform int pass,stage,quality,mapId;
uniform float tick;
const vec3 sun=normalize(vec3(-.58,1.,.38));
vec3 lightSpace(vec3 p){
 return vec3(p.x+.58*p.y,p.z-.38*p.y,-p.y*4.+120.)/(mapId>=5?460.:208.);
}
`
export const vertex=common+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 tint;
layout(location=2) in float kind;
out vec3 world,albedo;
flat out int mat;
void main(){
 world=position;albedo=tint;mat=int(kind);
 if(pass==1){gl_Position=vec4(lightSpace(position),1);return;}
 vec3 p=position;
 if(pass==2)p.y=-p.y;
 p-=eye;
 float depth=dot(p.xz,yaw.yx);
 vec2 xy=vec2(dot(p.xz,vec2(yaw.x,-yaw.y)),p.y);
 gl_Position=vec4(xy*lens.xy+depth*lens.zw,depth*1.0006-.4,depth);
}`
export const fragment=common+`
in vec3 world,albedo;
flat in int mat;
out vec4 frag;
uniform sampler2D detail,depthMap,mirrorMap;
uniform vec4 cars[20],walls[20];
uniform int count,wallCount;
const float PI=3.14159265;
float shadow(vec3 p,vec3 n){
 vec3 uv=lightSpace(p+n*.13)*.5+.5;
 if(any(greaterThan(abs(uv.xy-.5),vec2(.499))))return 1.;
 float sum=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
  float z=texture(depthMap,uv.xy+vec2(x,y)*.00062).r;
  sum+=smoothstep(-.001,.001,z-uv.z+.0016);
 }
 return mix(.22,1.,sum/9.);
}
float ambient(vec3 p){
 float occ=0.;
 for(int i=0;i<20;i++){
  if(i>=count)break;
  vec3 d=cars[i].xyz-p;
  float alt=max(0.,d.y-1.3);
  float r=dot(d.xz,d.xz);
  occ=max(occ,.77*exp(-r*.115-alt*.44));
  if(quality<2){
   vec2 offset=d.xz-sun.xz/sun.y*max(0.,d.y);
   occ=max(occ,.5*exp(-dot(offset,offset)/max(6.,6.+alt*.4)-.025*alt));
  }
 }
 for(int i=0;i<20;i++){
  if(i>=wallCount)break;
  vec2 d=max(abs(p.xz-walls[i].xy)-walls[i].zw,0.);
  occ=max(occ,.52*max(0.,1.-dot(d,d)*.08));
 }
 return 1.-occ;
}
vec3 fog(vec3 c,vec3 ray,float range){
 float optical=(mapId==6?.0016:.00085)*range; // Chongqing river mist
 if(quality==2&&pass==0){
  // Integrate a height-varying particulate medium in the first 200 metres.
  for(int i=0;i<5;i++){
   vec3 p=eye+ray*range*(float(i)+.5)/5.;
   float dust=textureLod(detail,p.xz*.011+vec2(tick*.003,0),2.).b;
   optical+=.00082*range*dust*exp(-max(0.,p.y)*.105);
  }
 }
 vec3 haze=mapId==6?vec3(.22,.34,.44)+vec3(.55,.2,.3)*pow(max(dot(ray,sun),0.),6.)
   :mapId==5?vec3(.3,.16,.42)+vec3(.6,.28,.12)*pow(max(dot(ray,sun),0.),6.)
   :vec3(.47,.63,.78)+vec3(.51,.32,.13)*pow(max(dot(ray,sun),0.),8.);
 return mix(c,haze,1.-exp(-min(.83,optical)));
}
void main(){
 if(pass==1){frag=vec4(1);return;}
 if(mat==10){
  float y=albedo.y,x=albedo.x/(1.-y*.65);
  float core=exp(-15.*x*x),edge=exp(-5.*x*x);
  vec3 flame=vec3(1.,.24,.04)*edge+vec3(2.7,1.95,.87)*core*(1.-y);
  frag=vec4(flame*pow(1.-y,1.55)/6.,0.);return;
 }
 if(pass==2&&(mat==2||world.y<.015))discard;
 vec3 v=normalize(eye-world);
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 if(dot(v,n)<0.)n=-n;
 vec3 axis=abs(n.y)>.7?vec3(1,0,0):vec3(0,1,0);
 vec3 t=normalize(cross(n,axis)),b=cross(n,t);
 vec2 uv=vec2(dot(world,t),dot(world,b));
 if(mat==1||mat==2)uv=world.xz;
 float range=length(eye-world);
 bool body=mat==4||mat==5||mat==6||mat==7;
 vec4 tex=texture(detail,uv*(body?.56:.102));
 float rough=.78,metal=.03,ao=1.;
 vec3 color=albedo;
 if(mat==1){
  float grain=texture(detail,uv*.63).b;
  float field=texture(detail,uv*.018).b;
  vec3 sand=vec3(.49,.265,.103),rock=vec3(.18,.117,.09);
  if(albedo.b>albedo.r){sand=vec3(.52,.61,.64);rock=vec3(.18,.25,.3);}
  if(albedo.g>albedo.r){sand=vec3(.25,.39,.096);rock=vec3(.033,.105,.033);}
  if(mapId>=5){
   color=albedo*(.72+tex.b*.5+grain*.22);
  }else{
   float road=1.-smoothstep(5.8,6.3,min(abs(uv.x),abs(uv.y-70.))+(grain-.5)*.8);
   color=mix(mix(rock,sand,smoothstep(.22,.78,field)),vec3(.052,.068,.079),road);
   if(abs(abs(uv.x)-5.25)<.095&&grain>.28)color=vec3(.83,.57,.21);
   if(abs(uv.x)<.09&&mod(uv.y,6.)<3.)color=vec3(.79,.73,.6);
   float flecks=texture(detail,uv*.32+vec2(.17,.73)).a;
   color*=.43+tex.b*.58+grain*.37+flecks*.18;
   rough=mix(.54,.97,clamp(.9*flecks+.2*field,0.,1.));
  }
 }else if(mat==3){
  vec2 seam=abs(fract(uv/vec2(3.,5.))-.5);
  float joint=smoothstep(.476,.495,max(seam.x,seam.y));
  float rust=smoothstep(.63,.86,tex.b)*.6;
  color=mix(color,vec3(.28,.082,.024),rust)*(.74+.44*tex.b);
  ao*=1.-joint*.53;
  if(stage>=3){metal=.43;rough=mix(.38,.95,rust+tex.a*.16);}
  if(mapId>=5&&abs(n.y)<.7){
   // Coherent facade grid. Dubai: 3.2 floors / 1.8 columns. Chongqing
   // (map 6) is finer: 2.9 floors / 1.25 columns with mullions, AC speckle,
   // balcony shadow lines and warmer varied lit interiors.
   vec2 cs=mapId==6?vec2(1.25,2.9):vec2(1.8,3.2);
   vec2 cell=vec2(floor(uv.x/cs.x),floor(world.y/cs.y));
   vec2 f=vec2(fract(uv.x/cs.x),fract(world.y/cs.y));
   float pane=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.8);
   float mullion=1.-smoothstep(.0,.05,min(f.x,1.-f.x));
   float lit=step(.58,fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453));
   float warm=fract(sin(dot(cell,vec2(269.5,183.3)))*28001.8);
   float slab=1.-smoothstep(.0,.07,min(f.y,1.-f.y));
   float balcony=mapId==6?(1.-smoothstep(.0,.05,abs(f.y-.16)))*step(.5,fract(cell.y*.5)):0.;
   float ac=mapId==6?step(.78,fract(sin(dot(cell,vec2(419.2,97.7)))*12543.2))*step(f.y,.2)*step(.3,f.x)*step(f.x,.7):0.;
   color=mix(color,vec3(.012,.05,.08),pane*.82);
   vec3 neonPane=warm<.3?vec3(.1,.9,1.):warm<.55?vec3(1.,.2,.65):warm<.85?vec3(1.,.62,.28):vec3(.4,1.,.65);
   color=mix(color,neonPane*(.75+.45*warm),pane*lit*.95);
   color=mix(color,vec3(.72,.66,.55),slab*.55);
   color=mix(color,vec3(.16,.18,.22),mullion*.6+balcony*.45);
   color=mix(color,vec3(.62,.68,.72),ac*.8);
   rough=mix(rough,.16,pane);metal=mix(metal,.55,pane);
  }
 }else if(mat==2){
  color=vec3(.012,.18,.23);rough=.17;metal=.23;
  tex=texture(detail,uv*.066+tick*.013);
 }else if(mat==8){
  color*=.46+tex.b;rough=.97;
 }else if(stage>=3&&body){
  rough=mat==4?.18:mat==5?.94:mat==6?.095:.13;
  metal=mat==4?.48:mat==6?.94:.05;
  rough=clamp(rough+(tex.a-.5)*(mat==5?.2:.13),.07,1.);
  if(mat==5)color*=.68+.4*tex.b;
 }
 if(stage>=2&&quality>0){
  float scale=body?(mat==5?.058:.018):mat==2?.25:mat==8?.78:mat==6?.035:.38;
  n=normalize(n+scale*(t*(tex.r*2.-1.)+b*(tex.g*2.-1.)));
 }
 if(stage>=4){
  if((mat==1||mat==2)&&quality>0)ao*=ambient(world);
  if(mat==3||mat==8)ao*=.55+.45*smoothstep(0.,3.,world.y);
  if(body)ao*=mix(.52,1.,smoothstep(-.65,.42,n.y));
  ao*=.74+.26*tex.a;
 }
 vec3 h=normalize(v+sun);
 float nv=max(dot(n,v),.001),nl=max(dot(n,sun),0.),nh=max(dot(n,h),0.);
 vec3 f0=mix(vec3(.04),color,metal);
 float a2=pow(rough,4.);
 float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.)+.000001);
 float k=(rough+1.)*(rough+1.)*.125;
 float G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
 vec3 F=f0+(1.-f0)*pow(1.-max(dot(v,h),0.),5.);
 vec3 spec=stage>=3?min(vec3(5),D*G*F/max(.001,4.*nv*nl)):vec3(0);
 vec3 sky=mix(vec3(.17,.11,.07),vec3(.43,.65,.93),smoothstep(-.22,.34,reflect(-v,n).y));
 float shade=quality==2&&stage>=5?shadow(world,n):1.;
 vec3 lit=color*vec3(.52,.67,.85)*(.46+.18*n.y)*ao;
 lit+=((1.-metal)*color/PI+spec)*vec3(3.2,2.87,2.43)*nl*shade;
 if(stage>=3)lit+=sky*f0*(1.-rough)*ao;
 if(stage>=6&&body){
  vec3 refl=reflect(-v,n);
  float band=smoothstep(-.05,.14,refl.y)*(1.-smoothstep(.18,.7,refl.y));
  float fres=.04+.96*pow(1.-clamp(nv,0.,1.),5.);
  if(mat==4)lit+=vec3(.28,.5,.75)*fres*(1.-rough);
  if(mat!=5)lit+=vec3(.56,.82,1.)*(fres*.56+band*(mat==7?.38:.105));
  if(mat==7)lit+=vec3(.019,.056,.09)*max(0.,refl.y);
 }
 if(stage>=10&&quality==2&&pass==0&&mat==2){
  vec2 st=gl_FragCoord.xy/size+(tex.rg-.5)*.013;
  lit=mix(lit,texture(mirrorMap,st).rgb*6.,.27+.52*pow(1.-nv,3.));
 }
 if(mat==9)lit=color*(stage>=8?5.6:1.);
 if(stage>=7)lit=fog(lit,-v,range);
 frag=vec4(lit/6.,1.);
}`
export const flat=common+`
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}`
export const screen=common+`
in vec2 uv;
uniform sampler2D scene,detail;
out vec4 frag;
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 if(pass==3){
  vec2 p=(uv*2.-1.-lens.zw)/lens.xy;
  vec3 ray=normalize(vec3(p.x*yaw.x+yaw.y,p.y,yaw.x-p.x*yaw.y));
  vec3 sky=mapId==6?mix(vec3(1.05,.42,.3),vec3(.02,.06,.18),smoothstep(-.04,.5,ray.y))
   :mapId==5?mix(vec3(1.15,.45,.22),vec3(.03,.04,.2),smoothstep(-.04,.5,ray.y))
   :mix(vec3(.92,1.16,1.35),vec3(.018,.15,.39),smoothstep(-.12,.41,ray.y));
  if(ray.y>.015&&quality>0){
   vec2 cloud=ray.xz*.115/(ray.y+.04)+tick*.001;
   float f=textureLod(detail,cloud,2.).b*.68+textureLod(detail,cloud*2.4,1.).b*.32;
   sky=mix(sky,vec3(1.4,1.41,1.37),smoothstep(.46,.74,f)*.83);
  }
  float ridge=.079+.04*sin(ray.x*18.)+.026*sin(ray.z*31.)+.012*cos(ray.x*79.)+.005*sin(ray.z*153.);
  if(ray.y<ridge)sky=mapId==6?vec3(.16,.3,.34)+.05*sin(ray.x*20.):mapId==5?vec3(.55,.36,.3)+.05*sin(ray.x*20.):vec3(.28,.47,.63)+.07*sin(ray.x*20.);
  if(ray.y<-.01)sky=mapId>=5?vec3(.05,.24,.3):vec3(.014,.19,.235);
  sky+=vec3(1.,.78,.56)*pow(max(dot(ray,normalize(vec3(.42,.22,.91))),0.),96.)*1.21;
  frag=vec4(sky/6.,1.);return;
 }
 vec3 x=textureLod(scene,uv,0.).rgb*6.;
 if(stage>=8&&quality==2){
  vec3 glow=vec3(0.);
  for(int i=0;i<8;i++){
   float a=float(i)*.785398;
   vec2 dir=vec2(cos(a),sin(a))/size;
   glow+=max(vec3(0),textureLod(scene,uv+dir*3.,1.).rgb*6.-1.)*.04;
   glow+=max(vec3(0),textureLod(scene,uv+dir*8.,2.).rgb*6.-.78)*.028;
  }
  x+=glow/(1.+glow*.52);
 }
 x=stage>=9?aces(max(x,vec3(0.))*.91):clamp(x,0.,1.);
 frag=vec4(mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x)),1.);
}`

