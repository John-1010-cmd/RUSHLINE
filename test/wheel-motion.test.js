import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {cars} from '../src/garage.js'
import {makePlayer,drive} from '../src/driving.js'
import {playerWheel,rivalWheel,poseWheels,wheelMount} from '../src/wheel-motion.js'
import {makeGhost} from '../src/replay-view.js'
import {selectCourse} from '../src/features.js'
import {at,sample,shortcuts} from '../src/track.js'

function chassis(spec,detail=true){
  const root=new Group(),rims=[],body=new Group()
  root.scale.set(...spec.scale)
  root.add(body)
  for(const side of [-1,1])for(const z of [-1.397,1.376]){
    const rim=wheelMount(root,spec,side,z)
    rim.wheel=new Group()
    rim.steer.add(rim.wheel)
    if(side<0)rim.wheel.rotation.y=Math.PI
    if(detail){
      rim.racing=rim.wheel.clone()
      rim.caliper=new Group()
      rim.steer.add(rim.racing,rim.caliper)
    }
    rims.push(rim)
  }
  return {spec,root,body,rims}
}

test('holding left or right keeps lock after the physics yaw servo settles, then recentres',()=>{
  for(const spec of cars)for(const side of [-1,1]){
    const p=makePlayer(spec)
    p.speed=61
    for(let i=0;i<75;i++)drive(p,{left:side<0,right:side>0},1/120)
    assert.ok(Math.abs(p.wheel)<.08)
    assert.ok(playerWheel(p)*side>.33,spec.id)
    for(let i=0;i<100;i++)drive(p,{},1/120)
    assert.ok(Math.abs(playerWheel(p))<.04)
  }
  const rival=makePlayer(cars[1])
  rival.speed=50
  rival.lat=4
  assert.ok(rivalWheel(rival)>.2)
  rival.lat=-4
  assert.ok(rivalWheel(rival)<-.2)
})

test('front wheels steer with Ackermann geometry while all tyres roll without stretching',()=>{
  for(const spec of cars)for(const side of [-1,1]){
    const car=chassis(spec),angle=side*.43
    poseWheels(car,angle,11.7)
    for(const {hub,steer,front,wheel,racing,caliper,n} of car.rims){
      const lock=-steer.rotation.y
      if(front){
        const centre=hub.position.x*spec.scale[0]+spec.wheelbase/Math.tan(lock)
        assert.ok(Math.abs(centre-spec.wheelbase/Math.tan(angle))<1e-6)
        assert.equal(Math.abs(lock)>Math.abs(angle),n===side)
      }else assert.equal(steer.rotation.y,0)
      assert.ok(!wheel.visible&&racing.visible&&!caliper.visible)
      assert.equal(racing.rotation.x,-11.7/spec.radius)
      const center=racing.localToWorld(new Vector3())
      for(const point of [new Vector3(0,.398,0),new Vector3(0,0,.398)]){
        assert.ok(Math.abs(racing.localToWorld(point).distanceTo(center)-spec.radius)<1e-6,spec.id)
      }
    }
    poseWheels(car,0,0,true)
    assert.ok(car.rims.every(r=>!r.racing.visible&&r.caliper.visible&&r.wheel.visible&&!r.steer.rotation.y))
    poseWheels(car,0,0,false,true)
    assert.ok(car.rims.every(r=>!r.hub.visible))
  }
})

test('ghost wheels roll and turn independently of the live rival on the correct branch',t=>{
  selectCourse('ridge')
  t.after(()=>selectCourse('coast'))
  const scene=new Group(),source=chassis(cars[1],false)
  const draw=makeGhost(scene,[source]),d=shortcuts[0].start+100
  const ghost={d,model:1,x:0,heading:0,wheel:.37,cut:true}
  const race={player:{d:d-8,x:0},mode:'race',ghostEnabled:true,ghost}
  draw(race)
  const root=scene.children[0],front=root.children[1].children[0]
  assert.ok(root.position.distanceTo(at(sample(d,true),0,.088))<1e-5)
  assert.ok(front.rotation.y<-.25)
  assert.equal(front.children[0].rotation.x,-d/cars[1].radius)
  ghost.wheel=-.37
  draw(race)
  assert.ok(front.rotation.y>.25)
  assert.ok(source.rims.every(r=>!r.steer.rotation.y&&!r.wheel.rotation.x))
  race.ghostEnabled=false
  draw(race)
  assert.equal(root.visible,false)
})
