import {clamp,trackGap,sample,routeScale} from './track.js'
import {bounds,islandContact} from './junctions.js'

// Record and resolve one effect on one driver. A shield is local to this call.
// Neither car's penalty depends on what happened to the other driver's shield.
export function hitDriver(race,car,{kind,side,force,forward=0,source=-1,loss,kick=0,yaw=0}){
  const power=clamp(force/car.spec.mass,.12,1)
  const saved=car.shield
  car.shield=false
  const localX=side*(car.spec.halfWidth-.04)
  const co=Math.cos(car.heading),si=Math.sin(car.heading)
  car.impact={
    kind,side,power,forward,saved,source,time:race.time,
    x:car.x+localX*co+forward*si,d:car.d+forward*co-localX*si,
  }
  if(car===race.player)race.impact=car.impact
  if(saved)return false
  car.speed*=1-loss*power
  car.kick=clamp(car.kick-side*kick*power,-12,12)
  car.heading=clamp(car.heading-side*yaw*power,-.67,.67)
  car.course=clamp(car.course-side*yaw*power*.78,-.68,.68)
  car.roll+=side*.095*power
  car.pitch-=Math.sign(forward)*.072*power
  return true
}

export function wallContact(race,dt){
  const p=race.player,side=Math.sign(p.x)
  const edge=p.spec.halfWidth*Math.cos(p.heading)+p.spec.halfLength*Math.abs(Math.sin(p.heading))
  const [left,right]=bounds(p)
  const wall=side<0?-left:right
  const limit=wall-edge
  if(p.lift>.95){
    // Keep a safe landing on the deck without triggering a scrape or
    // burning a shield against a rail that is below the airborne car.
    p.x=clamp(p.x,-limit,limit)
    return
  }
  const island=islandContact(p)
  if(island?.clear)return
  if(!island&&Math.abs(p.x)<limit){
    if(Math.abs(p.x)+edge>wall-.82 && p.speed>33)p.speed=Math.max(33,p.speed-dt*23)
    return
  }
  const speed=Math.abs(p.speed)
  const direct=island&&Math.abs(island.back)>Math.abs(island.across)
  const normalSpeed=direct?speed:Math.max(0,p.lat*side)
  const front=direct?island.back>0:Math.sin(p.heading)*side>=0
  const contact=island?.depth??(side*p.x-limit)
  // A shield suppresses the penalty but never removes the physical rail.
  if(!island)p.x=side*(limit-.009)
  if(p.wallCooldown<=0 && !p.scrape && (normalSpeed>1.25 || speed>10)){
    const force=.08+normalSpeed*.06+speed*.0019
    p.wallCooldown=.64
    if(hitDriver(race,p,{kind:'wall',side,force,forward:front?p.spec.halfLength*.86:-1.6,loss:.4})){
      const power=p.impact.power
      p.kick=-side*(1.6+power*3)
      p.heading=(p.speed<0?side:-side)*(.022+.065*power)
      p.course=p.heading*.68
      p.wheel=-side*.025
    }
  }else{
    p.scrape=.095
    p.speed=Math.sign(p.speed)*Math.max(0,speed-(speed>22?19:3.1)*dt-Math.min(.16,contact*.12))
    if(side*p.course*p.speed>0)p.course*=.6
    if(side*p.heading*p.speed>0)p.heading*=.8
  }
  // The rebound rotates the bumper, which can bring a corner back into the cap.
  if(island)islandContact(p)
}

function separate(a,b,front,side,dx,ds,scale){
  if(ds<dx){
    ds/=scale
    const leader=front?b:a,follower=front?a:b
    // Undo only the overlap from this step. Never back a car over a timing line.
    const correction=Math.min(ds,Math.max(0,follower.d-(follower.prevD??follower.d)))
    follower.d-=correction
    leader.d+=ds-correction
  }else{
    const fraction=a.spec.mass/(a.spec.mass+b.spec.mass)
    const [al,ar]=bounds(a),[bl,br]=bounds(b)
    const old=b.x
    b.x=clamp(old+side*dx*fraction,bl+1.32,br-1.32)
    a.x=clamp(a.x-side*(dx-(b.x-old)*side),al+1.32,ar-1.32)
  }
}

const reach=(car,heading)=>car.spec.halfWidth+.57*Math.abs(Math.sin(heading))

export function collide(race,a,b){
  const key=Math.min(a.id,b.id)*race.drivers.length+Math.max(a.id,b.id)
  const nominal=trackGap(a.d,b.d)
  // On the shorter road 10 timing metres can be less than a car length.
  if(Math.abs(a.lift-b.lift)>1.25||Math.abs(nominal)>(a.cut&&b.cut?13:9)){
    race.contacts.delete(key)
    return
  }
  const scale=routeScale(a.d+nominal/2,a.cut)
  let gap=nominal*scale,relX=b.x-a.x
  if(a.cut!==b.cut){
    // The two decks still overlap for a few metres at the fork. Project
    // positions onto the same road frame until the cars have separated.
    const u=sample(a.d,a.cut),v=sample(b.d,b.cut)
    const x=v.x-v.tz*b.x-u.x+u.tz*a.x,z=v.z+v.tx*b.x-u.z-u.tx*a.x
    gap=x*u.tx+z*u.tz
    relX=z*u.tx-x*u.tz
  }
  const length=a.spec.halfLength+b.spec.halfLength-.13
  const dx=reach(a,a.heading)+reach(b,b.heading)-Math.abs(relX)
  const ds=length-Math.abs(gap)
  if(dx<=0||ds<=0){
    // Require physical separation before the same pair can strike again.
    if(dx<-.18||ds<-.25)race.contacts.delete(key)
    return
  }
  const front=gap>=0
  const side=Math.sign(relX)||Math.sign(a.lat-b.lat)||(a.id<b.id?1:-1)
  const endHit=ds<dx
  const closing=endHit?(a.speed-b.speed)*(front?1:-1):(a.lat-b.lat)*side
  // Equal-speed cars can still touch when a turning nose swings into the
  // neighbouring lane, or when the inside line shortens through a bend.
  const entered=a.prevD!=null&&b.prevD!=null&&(
    Math.abs(trackGap(a.prevD,b.prevD))*scale>=length||
    Math.abs(b.prevX-a.prevX)>=reach(a,a.prevHeading)+reach(b,b.prevHeading))
  if(!race.contacts.has(key) && (closing>0||entered)){
    race.contacts.add(key)
    const force=.24+Math.max(0,closing)*(endHit?.033:.065)
    const strike=(car,other,edge,isFront,offset)=>{
      const kind=endHit?(isFront?'front':'back'):'side'
      const forward=endHit?(isFront?1:-1)*car.spec.halfLength:clamp(offset*.56,-1.45,1.45)
      hitDriver(race,car,{kind,side:edge,force,forward,source:other.id,
        loss:endHit?(isFront?.31:.19):.17,kick:endHit?5.4:8.1,yaw:endHit?.109:.13})
    }
    strike(a,b,side,front,gap)
    strike(b,a,-side,!front,-gap)
  }
  separate(a,b,front,side,dx,ds,scale)
}
