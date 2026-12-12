import {clamp,lerp} from './track.js'

const home=.776
const revolution=Math.PI*2
export const lensDistance=11.9, lensSlope=.168
const tilt=Math.hypot(1,lensSlope)
const shots={
  whole:{angle:home,point:[0,.83,0],zoom:1.42},
  front:{angle:2.62,point:[.38,.65,-1.98],zoom:2.54},
  rim:{angle:1.91,point:[1,.475,-1.397],zoom:4.4},
  side:{angle:Math.PI/2,point:[0,.73,0],zoom:1.59},
  rear:{angle:.41,point:[.36,.77,1.99],zoom:2.6},
}
const emptyPose=()=>({angle:home,zoom:1,x:0,y:.83,z:0,px:0,py:0,expanded:0})

// Keep at least one point inside the chassis in the central 72% of the frame.
// These projections use the same view direction, distance and scale as the lens.
// A front view is much narrower than a side view, especially at 5×.
function constrainPan(anchor,span,aspect,scale,aim,c,s){
  let best=Infinity,dx=0,dy=0
  for(let i=-5;i<=5;i++)for(let j=-2;j<=2;j++){
    const x=.414*j*scale[0],z=.407*i*scale[2]
    const rx=x*c-z*s-aim[0],rz=x*s+z*c-aim[2]
    for(const h of [.36,.62,.79]){
      const y=h*scale[1]-aim[1]
      const depth=lensDistance*tilt-(rz+y*lensSlope)/tilt
      const k=lensDistance/(depth*span)
      const u=anchor.x+k*rx,v=anchor.y-k*aspect*(y-lensSlope*rz)/tilt
      const du=clamp(u,.14,.86)-u,dv=clamp(v,.14,.86)-v
      if(!du&&!dv)return
      const distance=du*du+dv*dv
      if(distance<best){best=distance;dx=du;dy=dv}
    }
  }
  anchor.x+=dx;anchor.y+=dy
}

// The camera looks down a fixed axis. The model and its platform turn together.
// Presets use local coordinates so their aim follows each chassis and its scale.
export class Turntable {
  constructor(){
    this.pose=emptyPose()
    this.aspect=1.6
    this.tuning=false
    this.rail=0
    this.reset(true)
  }
  reset(immediate=false){
    this.goal=emptyPose()
    this.goal.angle=this.near(home)
    this.shot=''
    this.auto=false
    if(immediate)this.pose={...this.goal}
  }
  near(angle){
    return angle+Math.round((this.pose.angle-angle)/revolution)*revolution
  }
  get expanded(){return !!this.goal.expanded}
  get homeSpan(){
    const a=this.aspect
    return a<=.94?Math.max(6.7,a*(this.tuning?11.8:10.1)):Math.max(9.82,a*4.93,6.4/(1-this.rail))
  }
  get wholeZoom(){return Math.min(shots.whole.zoom,this.homeSpan/6.57)}
  get sideZoom(){return Math.min(shots.side.zoom,this.homeSpan/6.62)}
  focus(key,keepAngle=false){
    const shot=shots[key]
    this.auto=false
    this.shot=key
    const [x,y,z]=shot.point
    const zoom=key==='whole'?this.wholeZoom:key==='side'?this.sideZoom:shot.zoom
    const angle=keepAngle?this.pose.angle:this.near(shot.angle)
    Object.assign(this.goal,{angle,zoom,x,y,z,px:0,py:0,expanded:1})
  }
  turn(delta,direct=false){
    this.auto=false
    this.shot=''
    if(direct)this.goal.angle=this.pose.angle
    this.goal.angle+=delta
    if(direct)this.pose.angle=this.goal.angle
  }
  spin(){
    this.auto=!this.auto
    if(!this.auto){
      this.goal.angle=this.pose.angle
      return
    }
    this.shot=''
    Object.assign(this.goal,{angle:this.pose.angle,x:0,y:.83,z:0,px:0,py:0,zoom:Math.min(this.goal.zoom,this.wholeZoom)})
  }
  pan(x,y){
    const g=this.goal,limit=(g.zoom-1)*.5
    g.px=clamp(g.px+x,-limit,limit)
    g.py=clamp(g.py+y,-limit,limit)
    this.shot=''
  }
  zoom(factor,u,v){
    const g=this.goal,prev=g.zoom
    g.zoom=clamp(prev*factor,1,5)
    if(g.zoom===prev)return
    const anchor=this.anchor(g)
    if(g.zoom>1&&!this.tuning)g.expanded=1
    const next=this.anchor(g)
    if(u!=null&&v!=null){
      this.pan((u-anchor.x)*(1-g.zoom/prev)+anchor.x-next.x,
        (v-anchor.y)*(1-g.zoom/prev)+anchor.y-next.y)
    }else this.pan(0,0)
    if(g.zoom===1){
      Object.assign(g,{x:0,y:.83,z:0,expanded:0})
    }
    this.auto=false
  }
  anchor(g){
    const narrow=this.aspect<=.94
    const baseX=narrow?.5:Math.max(this.tuning?.687:.661,(1+this.rail)/2)
    const wide=clamp((this.aspect-1.69)*2,0,1)
    const baseY=narrow?(this.tuning?.225:.50):(this.tuning?.485:.532)-wide*.047
    return {x:lerp(baseX,.5,g.expanded)+g.px,y:lerp(baseY,.48,g.expanded)+g.py}
  }
  frame(p,scale){
    const span=this.homeSpan/p.zoom
    const x=p.x*scale[0],z=p.z*scale[2],c=Math.cos(p.angle),s=Math.sin(p.angle)
    const aim=[x*c-z*s,p.y*scale[1],x*s+z*c],anchor=this.anchor(p)
    if(p.px||p.py){
      const {x:beforeX,y:beforeY}=anchor
      constrainPan(anchor,span,this.aspect,scale,aim,c,s)
      p.px+=anchor.x-beforeX
      p.py+=anchor.y-beforeY
    }
    return {angle:p.angle,span,aim,anchor,zoom:p.zoom}
  }
  step(dt,aspect,scale,paused=false){
    const g=this.goal,p=this.pose
    if(this.aspect!==aspect){
      this.aspect=aspect
      if(this.shot==='whole')g.zoom=this.wholeZoom
      if(this.shot==='side')g.zoom=this.sideZoom
    }
    if(this.auto&&!paused)g.angle+=Math.min(.1,dt)*revolution/23
    if(g.px||g.py)this.frame(g,scale)
    const blend=1-Math.exp(-13*dt)
    for(const k of Object.keys(g)){
      p[k]=Math.abs(g[k]-p[k])<.0001?g[k]:lerp(p[k],g[k],blend)
    }
    return this.frame(p,scale)
  }
}
