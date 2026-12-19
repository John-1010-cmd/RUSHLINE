import { clamp, sample, wrap, LENGTH, LAPS, routeScale, shortcuts, jumps, rampSlope } from './track.js'
import { features, kinds, available, onPad, isAttack } from './features.js'

const approach=(v,target,k,dt)=>v+(target-v)*(1-Math.exp(-k*dt))

export function makePlayer(spec) {
  return {
    spec, d:0, x:2.55, speed:0, lat:0, travel:0,
    cut:false, lift:0, tilt:0, vertical:0,
    steer:0, wheel:0, heading:0, course:0, drift:false, roll:0, pitch:0,
    kick:0, scrape:0, wallCooldown:0, nitro:.65, boost:false,
    claimAt:-1, shield:false, gripTime:0, pad:false, item:null, itemReady:0, impact:null,
  }
}

// Crossing the painted fork commits a driver to that road until the merge.
// Both branches use the main road's timing coordinates, including on lap two.
export function updateRoute(car,dt){
  if(!shortcuts.length&&!jumps.length)return
  // Include the small positional correction from the last collision pass,
  // but never replay skipped gates after a car is placed on the track.
  const old=car.prevD??car.d
  const last=Math.abs(car.routeD-old)<9?car.routeD:old
  const d=wrap(car.d),prev=d-(car.d-last)
  car.routeD=car.d
  if(car.cut)car.cut=shortcuts.some(f=>d>=f.start&&d<f.end)
  for(const f of shortcuts)if(prev<f.start&&d>=f.start){
    car.cut=car.x*f.side>=1.6
  }
  // Ballistic flight over the level landing deck. Interpolate the instant
  // of takeoff so repeated fixed steps give the same arc for every driver.
  const gravity=15
  for(const lip of jumps)if(prev<lip&&d>=lip&&car.speed>8){
    car.vertical=Math.min(11,car.speed*rampSlope)
    dt*=(d-lip)/(d-prev)
  }
  if(car.vertical||car.lift){
    car.lift=Math.max(0,car.lift+(car.vertical-gravity*dt/2)*dt)
    car.vertical-=gravity*dt
    car.tilt=Math.atan2(car.vertical,Math.max(15,car.speed))
    if(car.vertical<0)car.tilt*=clamp(car.lift/.95,0,1)
    if(!car.lift&&car.vertical<0){
      car.vertical=car.tilt=0
      car.pitch-=.045
    }
  }
}

// Intersect the path of the nose with the item rectangle. Two drivers can
// arrive during one physics step, so array order must not decide ownership.
function entry(car,f,lap,liveFrom){
  const half=car.spec.halfLength
  const angle=car.prevHeading??car.heading
  const d0=(car.prevD??car.d)+half*Math.cos(angle)
  const d1=car.d+half*Math.cos(car.heading)
  const start=lap*LENGTH+f.d
  if(d1<start||d0>start+f.length)return Infinity
  const x0=(car.prevX??car.x)+half*Math.sin(angle)
  const dx=car.x+half*Math.sin(car.heading)-x0,dd=d1-d0
  let a=liveFrom,b=1
  if(dd>0){a=Math.max(a,(start-d0)/dd);b=Math.min(1,(start+f.length-d0)/dd)}
  if(Math.abs(dx)<1e-8){
    if(Math.abs(x0-f.x)>f.halfWidth)return Infinity
  }else{
    const l=(f.x-f.halfWidth-x0)/dx,r=(f.x+f.halfWidth-x0)/dx
    a=Math.max(a,Math.min(l,r));b=Math.min(b,Math.max(l,r))
  }
  return a<=b?a:Infinity
}

export function applyFeatures(race,dt,drivers=[race.player]){
  const contenders=new Map()
  for(const p of drivers){
    if(p.finish)continue
    const lap=Math.floor(p.d/LENGTH)
    p.pad=onPad(p)
    p.gripTime=Math.max(0,p.gripTime-dt)
    if(lap>=LAPS||p.cut||p.lift>0)continue
    const d=wrap(p.d)+p.spec.halfLength
    for(const f of features){
      if(f.d>d)break
      if(f.kind==='pad'||d>f.d+f.length+2||!available(race,f))continue
      if(isAttack(f.kind)&&p.item)continue
      const key=lap*LENGTH+f.d
      // A car parked on the trigger cannot farm repeats or take both lanes.
      if(p.claimAt===key)continue
      const ready=race.readyAt[f.index]
      const liveFrom=ready&&dt>0?clamp(1-(race.time-ready)/dt,0,1):0
      const t=entry(p,f,lap,liveFrom)
      if(!Number.isFinite(t))continue
      const other=contenders.get(f.index)
      if(!other||t<other.t||(t===other.t&&p.id<other.p.id))contenders.set(f.index,{t,p,f,key})
    }
  }
  for(const {p,f,t,key} of contenders.values()){
    if(p.claimAt===key)continue
    p.claimAt=key
    race.readyAt[f.index]=Math.max(0,race.time-dt*(1-t))+kinds[f.kind].respawn
    if(f.kind==='nitro')p.nitro=1
    if(f.kind==='grip')p.gripTime=9
    if(f.kind==='shield')p.shield=true
    if(isAttack(f.kind)){
      p.item=f.kind
      p.itemReady=race.time+(p===race.player?0:.72+p.id*.096)
    }
    announce(race,p,f)
  }
}

function announce(race,p,f){
  const pickup={...f,time:race.time}
  if(p===race.player)race.pickup=pickup
  else p.pickup=pickup
}

export function drive(p,input,dt){
  const car=p.spec
  const steering=Number(!!input.right)-Number(!!input.left)
  p.steer=approach(p.steer,steering,steering?15:18,dt)
  p.drift=!p.lift && !!input.drift && p.speed>13 && Math.abs(p.steer)>.18
  p.pad=onPad(p)
  const pad=p.pad && !input.brake
  p.boost=!p.lift && !!input.boost && !pad && !input.brake && p.nitro>0 && p.speed>3
  if(p.boost)p.nitro=Math.max(0,p.nitro-dt*.255/car.boost)
  else if(!input.boost || p.drift || pad)p.nitro=Math.min(1,p.nitro+dt*(p.drift?.235:.008))
  const max=car.top+(pad?20:p.boost?18:0)
  const extraGrip=p.gripTime>0
  const thrust=input.brake ? -car.brake*(extraGrip?1.23:1) :
    pad ? 27 : p.boost ? 18*car.boost : input.gas ? car.accel*(1-.68*p.speed/car.top) : -4.9-.035*p.speed
  const last=p.speed
  if(p.lift)p.speed=Math.max(0,p.speed-dt*1.2)
  else if(p.speed>max)p.speed=Math.max(max,p.speed-dt*(input.brake?car.brake:13))
  else p.speed=clamp(p.speed+dt*(thrust-(p.drift?6.8:Math.abs(p.steer)*1.6)),0,max)
  p.pitch=approach(p.pitch,clamp((p.speed-last)/dt*.00185,-.036,.022),9,dt)

  // A bicycle model in road coordinates. Steering changes yaw through the front
  // axle. Only forward travel, rotation about the rear axle and impacts move x.
  const {k}=sample(p.d,p.cut)
  const scale=Math.max(.72,1-k*p.x)
  const v=p.speed, speedFactor=clamp(v/64,0,1)
  const roadRate=k*v/scale
  const grip=car.grip*(extraGrip?1.46:1)
  const stability=(p.drift?4.85:6.7)*Math.min(1,v/9)
  const turn=(.385-.171*speedFactor)*car.steer*(p.drift?1.93:1)
  const assist=clamp(1-(.27+.62*speedFactor)/grip,.04,.91)
  const wanted=stability*(p.steer*turn-p.heading)+roadRate*assist
  const wheelTarget=v<.35?p.steer*.47:Math.atan(car.wheelbase*wanted/v)
  p.wheel=approach(p.wheel,clamp(wheelTarget,-.49,.49),22,dt)
  const heading0=p.heading
  const yawRate=p.lift?0:v*Math.tan(p.wheel)/car.wheelbase
  p.heading=clamp(heading0+(yawRate-roadRate*Math.cos(p.course))*dt,-.67,.67)
  // Rear grip recovers progressively after a drift. At rest the wheels can turn
  // but the body cannot swivel on the spot.
  const slip=p.drift?p.steer*(.12+.082*speedFactor):0
  if(!p.lift)p.course=approach(p.course,p.heading-slip,p.drift?7.6:36*grip,dt)
  const half=car.wheelbase*.5
  const dx=v*Math.sin(p.course)*dt+half*(Math.sin(p.heading)-Math.sin(heading0))
  const ds=v*Math.cos(p.course)*dt+half*(Math.cos(p.heading)-Math.cos(heading0))
  p.lat=dx/dt+p.kick
  p.x+=p.lat*dt
  p.d+=Math.max(0,ds/(scale*routeScale(p.d,p.cut)))
  p.travel+=v*dt
  p.roll=approach(p.roll,clamp(yawRate*v*.0019,-.066,.066),8,dt)
  p.kick*=Math.exp(-5.6*dt)
  p.scrape=Math.max(0,p.scrape-dt)
  p.wallCooldown=Math.max(0,p.wallCooldown-dt)
}
