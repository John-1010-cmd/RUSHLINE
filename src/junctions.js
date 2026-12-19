import {at,course,wrap,sample,shortcuts} from './track.js'

// Distances to the inside faces of the visible guardrails.
export const roadWidth=cut=>course.id==='ridge'?(cut?4:5.6):7.92

// The two approaches run symmetrically about a horizontal tangent. At
// matching stations, the projection onto the road normal is the separation
// of the two centre lines. Interior rails only start after the decks part.
export function junction(d){
  if(!shortcuts.length)return null
  d=wrap(d)
  const fork=shortcuts.find(f=>d>=f.start&&d<f.end)
  if(!fork)return null
  const {start,end,side}=fork
  const main=sample(d),spur=sample(d,true)
  const offset=(spur.z-main.z)*main.tx-(spur.x-main.x)*main.tz
  const split=Math.min(d-start,end-d)<65&&Math.abs(offset)<roadWidth(false)+roadWidth(true)
  return {side,split,offset,main,spur}
}

// The inside rails and the collision surface must end at the same station.
export function seam(origin,sign){
  let a=0,b=65
  for(let i=0;i<18;i++){
    const mid=(a+b)/2
    if(junction(origin+sign*mid)?.split)a=mid
    else b=mid
  }
  return origin+sign*b
}

// The same four corners, in perimeter order, define both concrete and collision.
export function dividerCorners(d,sign,side){
  const edge=(cut,m)=>at(sample(d+sign*m,cut),side*(cut?-1:1)*roadWidth(cut))
  return [edge(false,0),edge(false,7.5),edge(true,7.5),edge(true,0)]
}

const islands=new WeakMap()
function dividers(fork){
  if(islands.has(fork))return islands.get(fork)
  const ends=[1,-1].map(sign=>{
    const d=seam(sign>0?fork.start:fork.end,sign)
    return {d,points:dividerCorners(d,sign,fork.side)}
  })
  islands.set(fork,ends)
  return ends
}

// Within a car length of a fork, test the oriented car against the finite
// island. Its oblique end cap leaves usable asphalt between the two lanes.
// A separating axis means the bumper is still clear. Otherwise push along
// the shallowest contact normal, in either direction of travel.
export function islandContact(car){
  if(!shortcuts.length)return
  const d=wrap(car.d),fork=shortcuts.find(f=>d>=f.start&&d<f.end)
  if(!fork)return
  const side=fork.side*(car.cut?-1:1)
  if(car.x*side<=0)return
  const island=dividers(fork).find(tip=>Math.abs(tip.d-d)<4)
  if(!island)return
  const q=sample(d,car.cut),center=at(q,car.x)
  const hull=island.points.map(p=>{
    const x=p.x-center.x,z=p.z-center.z
    return [x*q.tx+z*q.tz,z*q.tx-x*q.tz]
  })
  const co=Math.cos(car.heading),si=Math.sin(car.heading)
  const axes=[[co,si],[-si,co]]
  for(let i=0;i<hull.length;i++){
    const [u,v]=hull[i],[x,y]=hull[(i+1)%hull.length]
    axes.push([y-v,u-x])
  }
  let depth=Infinity,back,across
  for(const [u,v] of axes){
    const r=car.spec.halfLength*Math.abs(u*co+v*si)+car.spec.halfWidth*Math.abs(v*co-u*si)
    let lo=Infinity,hi=-Infinity
    for(const [x,y] of hull){
      const t=x*u+y*v
      lo=Math.min(lo,t)
      hi=Math.max(hi,t)
    }
    if(lo>r||hi< -r)return {clear:true}
    const length=Math.hypot(u,v)
    const overlap=(r-Math.max(lo,-hi))/length
    if(overlap<depth){
      depth=overlap
      const shift=(lo> -hi?1:-1)*(depth+.009)/length
      back=u*shift/(1-q.k*car.x)
      across=v*shift
    }
  }
  car.d-=back
  car.x-=across
  return {depth,back,across}
}

// A car on either coordinate system can use the entire mouth of a fork.
// Project the opposite pair of kerbs onto this cross section.
export function bounds(car){
  const width=roadWidth(car.cut)
  const j=junction(car.d)
  if(!j?.split)return [-width,width]
  const {main,spur,offset}=j
  const dot=main.tx*spur.tx+main.tz*spur.tz
  const centre=car.cut?-offset:offset
  const other=roadWidth(!car.cut)
  return [Math.min(-width,(centre-other)/dot),Math.max(width,(centre+other)/dot)]
}

// Re-express a pose on the other centreline near a junction. Every metre
// of progress in the open mouth is a metre along either road.
export function roadPose(d,x,cut,next){
  const q=sample(d,cut),point=at(q,x)
  let r=sample(d,next)
  for(let i=0;i<4;i++){
    const along=(point.x-r.x)*r.tx+(point.z-r.z)*r.tz
    if(Math.abs(along)<.0001)break
    d+=along
    r=sample(d,next)
  }
  const angle=Math.atan2(Math.sin(r.yaw-q.yaw),Math.cos(r.yaw-q.yaw))
  return {d,x:(point.z-r.z)*r.tx-(point.x-r.x)*r.tz,angle}
}

// The two road frames overlap right up to the physical traffic island.
// Change coordinates, not the car's position or world heading. This works
// at either end, in either direction, including a late change of line.
export function chooseRoad(car){
  const j=junction(car.d)
  if(!j){car.cut=false;return}
  if(!j.split)return
  const {main,spur,side}=j
  const q=car.cut?spur:main
  const z=q.z+q.tx*car.x
  const divider=(roadWidth(false)-roadWidth(true))/2
  const lateral=(z-(main.z+spur.z)/2)*main.tx*side
  const next=lateral>divider+(car.cut?-.12:.12)
  if(next===car.cut)return
  const {d,x,angle}=roadPose(car.d,car.x,car.cut,next)
  car.heading+=angle
  car.course+=angle
  car.x=x
  car.d=d
  car.cut=next
  car.lat=car.speed*Math.sin(car.course)+car.kick
}
