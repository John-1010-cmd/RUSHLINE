import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {applyFeatures} from '../src/driving.js'
import {available,features,refillIn,upcoming} from '../src/features.js'
import {targets,useItem,useRivalItems} from '../src/items.js'
import {LENGTH} from '../src/track.js'

const dt=1/120
const first=kind=>features.find(f=>f.kind===kind)
function field(){
  const r=new Race()
  r.mode='race'
  r.time=10
  r.drivers.forEach((car,i)=>Object.assign(car,{d:10*i,x:0,speed:55,nitro:0}))
  return r
}
function cross(car,f,lap=0,fraction=.5){
  const prevD=f.d+lap*LENGTH-car.spec.halfLength-fraction*.5
  Object.assign(car,{x:f.x,prevX:f.x,prevD,d:prevD+.5,heading:0,prevHeading:0})
}

test('all shared pickups disappear immediately and refill at the same spot during the same lap',()=>{
  for(const [kind,seconds] of Object.entries({pulse:2,nitro:2,wave:3,grip:3,shield:4})){
    const r=field(),f=first(kind),[lead,tail]=r.bots
    cross(lead,f,0,1)
    applyFeatures(r,dt,[lead])
    assert.equal(refillIn(r,f),seconds)
    assert.equal(lead.pickup.kind,kind)
    r.time+=seconds-.01
    cross(tail,f)
    applyFeatures(r,dt,[tail])
    assert.equal(tail.pickup,undefined)
    assert.ok(!available(r,f))
    r.time+=.01
    assert.ok(available(r,f))
    applyFeatures(r,dt,[tail])
    assert.equal(tail.pickup.kind,kind)
    assert.equal(tail.pickup.index,lead.pickup.index)
    assert.equal(refillIn(r,f),seconds)
    assert.equal(r.laps.length,0)
  }
})

test('two cars separated by five seconds can contest the lead without a driving error',()=>{
  for(const humanBehind of [true,false]){
    const r=field(),f=first('pulse')
    const [lead,chaser]=humanBehind?[r.bots[0],r.player]:[r.player,r.bots[0]]
    cross(lead,f)
    applyFeatures(r,dt,[lead])
    const speed=200/3.6
    lead.speed=speed
    lead.d+=5*speed
    r.time+=5
    cross(chaser,f)
    applyFeatures(r,dt,[chaser])
    assert.equal(lead.speed,speed)
    assert.equal(chaser.item,'pulse')
    assert.equal(targets(r,chaser)[0].car,lead)
    if(humanBehind)assert.ok(useItem(r))
    else{
      r.time=chaser.itemReady
      useRivalItems(r)
    }
    assert.equal(lead.impact.source,chaser.id)
    assert.ok(lead.speed<speed&&lead.kick)
    assert.equal(chaser.item,null)
  }
})

test('each lane has a separate clock, and a car cannot camp for a second pickup',()=>{
  const r=field(),a=first('shield'),b=first('grip')
  const p=r.player
  cross(p,a)
  applyFeatures(r,dt)
  p.shield=false
  assert.ok(available(r,b))
  r.time+=5
  applyFeatures(r,dt)
  assert.ok(!p.shield&&available(r,a))
  cross(p,b)
  applyFeatures(r,dt)
  assert.ok(!p.gripTime&&available(r,b))
  cross(p,a,1)
  applyFeatures(r,dt)
  assert.ok(p.shield&&!available(r,a))
})

test('a refill has one winner even if two cars on different laps arrive in the same tick',()=>{
  for(const reverse of [true,false]){
    const r=field(),f=first('nitro'),[a,b,c]=r.drivers
    cross(c,f)
    applyFeatures(r,dt,[c])
    r.time+=3
    cross(a,f,0,.8)
    cross(b,f,1,.2)
    applyFeatures(r,dt,reverse?[b,a]:[a,b])
    assert.equal(a.nitro,0)
    assert.equal(b.nitro,1)
    assert.ok(!available(r,f))
  }
})

test('a car that left the trigger before the refill in the same step cannot take it',()=>{
  const r=field(),f=first('pulse'),p=r.player
  r.readyAt[f.index]=r.time-.2*dt
  const end=f.d+f.length-p.spec.halfLength
  Object.assign(p,{x:f.x,prevX:f.x,prevD:end-.1,d:end+.4})
  applyFeatures(r,dt)
  assert.ok(available(r,f))
  assert.equal(p.item,null)
})

test('route cues anticipate a refill only if it should arrive before the car',()=>{
  const r=field(),f=first('pulse'),wave=first('wave')
  const [p,b]=r.drivers
  Object.assign(p,{d:f.d-90,speed:50})
  cross(b,f)
  applyFeatures(r,dt,[b])
  assert.deepEqual(upcoming(r),[wave])
  r.time+=.5
  assert.deepEqual(upcoming(r),[f,wave])
  assert.ok(!available(r,f))
  r.time+=1.5
  assert.ok(available(r,f))
})

test('the cooldown uses simulation time, stops during pause and is cleared on restart',()=>{
  const r=field(),f=first('nitro')
  cross(r.bots[0],f,0,1)
  applyFeatures(r,dt,[r.bots[0]])
  r.mode='paused'
  for(let i=0;i<300;i++)r.step(dt,{})
  assert.equal(refillIn(r,f),2)
  r.mode='race'
  for(let i=0;i<239;i++)r.step(dt,{})
  assert.ok(!available(r,f))
  r.step(dt,{})
  assert.ok(available(r,f))
  cross(r.player,f)
  applyFeatures(r,dt)
  assert.ok(!available(r,f))
  r.reset()
  assert.ok(features.every(item=>available(r,item)))
  assert.equal(r.time,0)
})
