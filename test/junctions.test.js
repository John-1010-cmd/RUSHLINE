import {test,beforeEach,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {LENGTH,shortcuts,sample,at} from '../src/track.js'
import {selectCourse} from '../src/features.js'
import {cars} from '../src/garage.js'
import {drive,makePlayer,updateRoute} from '../src/driving.js'
import {chooseRoad,junction,roadWidth,seam} from '../src/junctions.js'
import {wallContact} from '../src/contact.js'
import {playback} from '../src/laps.js'

beforeEach(()=>selectCourse('ridge'))
afterEach(()=>selectCourse('coast'))
const dt=1/120
const world=p=>at(sample(p.d,p.cut),p.x)
const yaw=p=>sample(p.d,p.cut).yaw-p.heading

function* mouths(){
  for(const f of shortcuts){
    for(const sign of [1,-1]){
      const origin=sign>0?f.start:f.end
      yield {origin,sign,side:f.side,d:seam(origin,sign)}
    }
  }
}

test('each opening allows lane changes both ways without moving the car or turning its nose',()=>{
  for(const {origin,sign,side} of mouths())for(const lap of [0,LENGTH]){
    for(const cut of [true,false])for(const speed of [58,-11])for(const t of [5,16,28,36]){
      const d=lap+origin+sign*t
      const q=sample(d,cut),other=sample(d,!cut)
      const x=(other.z-q.z)*q.tx-(other.x-q.x)*q.tz+side*(cut?-1.2:1.2)
      const p={...makePlayer(cars[0]),d,x,speed,cut,heading:.1,course:.08}
      const before=world(p),angle=yaw(p)
      chooseRoad(p)
      assert.equal(p.cut,!cut)
      assert.ok(before.distanceTo(world(p))<.001)
      assert.ok(Math.cos(yaw(p)-angle)>1-1e-12)
      chooseRoad(p)
      assert.equal(p.cut,!cut)
      wallContact({player:p,time:0},dt)
      assert.equal(p.impact,null)
      assert.ok(before.distanceTo(world(p))<.001)
    }
  }
})

test('replay does not jump sideways when a sample changes coordinate systems',()=>{
  for(const {origin,sign,side} of mouths()){
    const p={...makePlayer(cars[0]),d:origin+30*sign,x:side*4.1,heading:.08}
    const before=world(p),angle=yaw(p)
    const frame=()=>[p.d,p.x,p.heading,0,Number(p.cut),0,0]
    const first=frame()
    chooseRoad(p)
    assert.ok(p.cut)
    const lap={model:0,trace:[...first,...frame()],time:.1}
    for(const t of [.02,.049,.051,.08]){
      const ghost=playback(lap,t,p.d)
      assert.ok(world(ghost).distanceTo(before)<.002)
      assert.ok(Math.abs(yaw(ghost)-angle)<.001)
    }
  }
})

test('the asphalt between lanes is usable up to the visible divider, including in reverse',()=>{
  for(const {d,sign,side} of mouths()){
    assert.ok(junction(d-sign*.01).split&&!junction(d).split)
    for(const spec of cars)for(const cut of [true,false]){
      // Put the bumper almost level with the leading edge of the cap. A
      // centre-only lane limit would block this line before physical contact.
      const q=sample(d,cut)
      const a=at(sample(d),side*roadWidth(false))
      const b=at(sample(d,true),-side*roadWidth(true))
      const reach=Math.min(...[a,b].map(v=>sign*((v.x-q.x)*q.tx+(v.z-q.z)*q.tz)))
      const p={...makePlayer(spec),cut,d:d+sign*(reach-spec.halfLength-.23),
        x:side*(cut?-1:1)*(roadWidth(cut)-.5),speed:sign>0?65:-11}
      const before=world(p)
      wallContact({player:p,time:0},dt)
      assert.equal(p.impact,null)
      assert.ok(before.distanceTo(world(p))<.001)
      p.d+=sign*.55
      const atContact=world(p)
      wallContact({player:p,time:0},dt)
      assert.equal(p.impact?.kind,'wall')
      assert.ok(atContact.distanceTo(world(p))<.65)
      assert.ok(Math.abs(p.speed)<(sign>0?65:11))
    }
  }
})

test('a shield absorbs one island strike without letting the car pass through concrete',()=>{
  for(const {d,sign,side} of mouths()){
    const spec=cars[1],speed=sign>0?72:-11
    const p={...makePlayer(spec),d:d-sign*(spec.halfLength-.15),
      x:side*(roadWidth(false)-.34),speed,shield:true}
    const before=world(p),race={player:p,time:0}
    wallContact(race,dt)
    assert.equal(p.shield,false)
    assert.equal(p.impact?.saved,true)
    assert.equal(p.speed,speed)
    assert.ok(before.distanceTo(world(p))>.05)
    const separated=world(p)
    wallContact(race,dt)
    assert.ok(separated.distanceTo(world(p))<.001)
    assert.equal(p.speed,speed)
  }
})

test('a fast late turn into the island meets the bumper first and drives clear without a sideways snap',()=>{
  for(const f of shortcuts){
    const p={...makePlayer(cars[0]),d:f.start-5,x:0,speed:80}
    const race={player:p,time:0}
    const tip=seam(f.start,1)
    for(let i=0;i<240&&p.d<tip+9;i++){
      const before=world(p),turn=!p.impact&&p.d>f.start+12
      p.prevD=p.d
      drive(p,{gas:true,left:turn&&f.side<0,right:turn&&f.side>0},dt)
      updateRoute(p,dt)
      wallContact(race,dt)
      const moved=world(p)
      assert.ok(moved.distanceTo(before)<.82)
      assert.ok(Math.abs(moved.z-before.z)<.65)
      if(!p.impact)assert.ok(p.d<tip-1)
    }
    assert.equal(p.impact?.kind,'wall')
    assert.ok(p.impact.forward>0)
    assert.ok(p.d>tip+8)
  }
})
