import {surface} from './geometry.js'

// One longitudinal arch carries the windscreen, painted roof and backlight.
// The rail rolls over its edge all the way from the cowl to the rear deck.
const front=-1.065,back=1.614,peak=.244,start=-.236,end=.678
function station(z){
  const t=(z-peak)/(z<peak?front-peak:back-peak)
  const h=1.483-(z<peak?.599:.455)*t*t*(1.52-.52*t)
  const sill=.924+.052*z+.012*z*z
  const edge=h-.091
  const pane=y=>.925+.006*z-.013*z*z-.285*(y-sill)-.118*(y-sill)**2
  const w=pane(edge)-.056
  return {h,sill,edge,pane,w}
}
function roof(z,x,rise=0){
  const {h,w}=station(z),u=x/w
  return [x,h-.029*u*u-.010*u**4+rise,z]
}

export function gtBands(a,b){
  return Array.from({length:19},(_,i)=>{
    const z=start+.012+(end-start-.024)*i/18
    return [roof(z,a,.004),roof(z,b,.004)]
  })
}

export function gtCabin(g,{paint,glass,trim},{line}){
  const simple=g.userData.simple
  const spans=[front,start,end,back]
  const steps=simple?5:22
  const zs=spans.slice(1).flatMap((finish,i)=>Array.from({length:steps},(_,k)=>
    spans[i]+(finish-spans[i])*k/steps))
  zs.push(back)
  const row=z=>{
    const {w}=station(z),count=simple?6:22
    return Array.from({length:count+1},(_,k)=>roof(z,w*(2*k/count-1)))
  }
  const top=zs.map(row)
  for(let i=0;i<3;i++){
    surface(g,i===1?paint:glass,top.slice(i*steps,(i+1)*steps+1),true)
  }
  for(const s of [-1,1]){
    const rail=[],panes=[],seal=[],ledge=[]
    for(const z of zs){
      const {h,edge,w,sill,pane}=station(z)
      const lip=(x,y)=>[s*(w+x),h-y,z]
      rail.push([lip(0,.039),lip(.013,.041),lip(.027,.046),lip(.04,.055),
        lip(.05,.069),lip(.056,.086),lip(.056,.091),lip(.043,.092)])
      const at=(y,extra=0)=>[s*(pane(y)+extra),y,z]
      const low=Math.min(edge-.002,sill)
      const panel=Array.from({length:7},(_,i)=>at(low+(edge-low)*i/6))
      // Extend below the belt to close the gap above the door skin.
      panel.unshift(at(low-.045))
      panes.push(panel)
      seal.push(at(edge,.001))
      ledge.push(at(low,.002))
    }
    surface(g,paint,rail,s>0)
    // A single, slightly convex pane reaches the rear quarter. The pillars
    // follow that pane instead of intersecting it as separate round tubes.
    const quarter=steps*2+Math.round(steps*.178)
    surface(g,glass,panes.slice(0,quarter+1),s<0)
    surface(g,paint,panes.slice(quarter),s<0)
    if(simple)continue
    line(g,trim,seal.slice(0,quarter+1),.008)
    line(g,trim,ledge.slice(0,quarter+1),.011)
    for(const [z,width,rake,mat] of [[.506,.021,.07,trim],[zs[quarter],.047,.039,paint]]){
      const rows=Array.from({length:11},(_,i)=>{
        const f=i/10
        return [-1,-.84,-.38,.38,.84,1].map(u=>{
          const d=z+rake*(1-f)+u*width
          const {pane,edge,sill}=station(d)
          const y=sill+(edge-sill)*f
          return [s*(pane(y)+.013-.014*u**4),y,d]
        })
      })
      surface(g,mat,rows,s>0)
    }
  }
  if(simple)return
  for(const j of [0,1,2,3])line(g,trim,top[j*steps],.006)
  for(let i=1;i<=8;i++)line(g,trim,row(end+(back-end)*i/9),.0012)
}
