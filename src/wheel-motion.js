import {Group} from 'three'
import {clamp,sample} from './track.js'

// The physics servo unwinds as the body reaches its target heading. Keep the
// driver's lock visible while held, then follow the servo as the car settles.
export function playerWheel(p){
  const lock=.47-.1*clamp(p.speed/70,0,1)+(p.drift?.07:0)
  return clamp(p.steer*lock+p.wheel*(1-Math.abs(p.steer)),-.49,.49)
}

export function rivalWheel(b){
  const bend=Math.atan(sample(b.d,b.cut).k*b.spec.wheelbase)
  return clamp((b.lat-b.kick)*.067+bend*1.7,-.43,.43)*clamp(b.speed/3,0,1)
}

export function wheelMount(root,spec,n,z){
  const hub=new Group(),steer=new Group()
  root.add(hub)
  hub.position.set(n*(z>0?.931:.894),.396,z)
  // Cancel the chassis stretch BEFORE both rotations. Otherwise yaw shears
  // the rolling tyre as the front wheels steer.
  hub.scale.set(spec.scale[1]/spec.scale[0],1,spec.scale[1]/spec.scale[2])
  hub.add(steer)
  return {hub,steer,n,front:z<0}
}

export function poseWheels(car,steering,dist,menu=false,far=false){
  const {spec,rims}=car
  const curvature=Math.tan(steering)/spec.wheelbase
  for(const {hub,steer,front,racing,wheel,caliper} of rims){
    hub.visible=!far
    if(far)continue
    // Ackermann geometry: both front wheel axes intersect at the turn centre.
    const side=hub.position.x*spec.scale[0]
    steer.rotation.y=front?-Math.atan2(curvature*spec.wheelbase,1-side*curvature):0
    if(racing){
      racing.visible=!menu
      wheel.visible=caliper.visible=menu
    }
    const rolling=racing&&!menu?racing:wheel
    rolling.rotation.x=-dist/spec.radius
  }
}
