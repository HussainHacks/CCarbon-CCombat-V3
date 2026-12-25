// Native HUD always. Auto changes scene cost only after sustained frame pressure.
const levels=[[0,.6],[0,.8],[0,1],[1,1],[2,1]]
export function preset(ui,value='auto'){
 ui.auto=value==='auto'
 ui.level=ui.auto?3:Math.max(0,Number(value)+2)
 ui.down=ui.up=ui.cool=0
 apply(ui)
}
function apply(ui){[ui.quality,ui.scale]=levels[ui.level]}
export function adapt(ui,fps){
 if(!ui.auto||!Number.isFinite(fps)||fps<=0)return
 if(ui.cool>0){ui.cool--;return}
 ui.down=fps<49?ui.down+1:0
 ui.up=fps>=58?ui.up+1:0
 const next=Math.min(4,Math.max(0,ui.level+(ui.down>=2?-1:ui.up>=6?1:0)))
 if(next!==ui.level){
  ui.level=next;ui.down=ui.up=0;ui.cool=3;apply(ui)
 }
}
export function metrics(w,h,dpr=1){
 const scale=Math.min(1,w/565,h/480)
 return {width:Math.round(w*dpr),height:Math.round(h*dpr),scale,compact:w<1050,small:w<790||h<510}
}
