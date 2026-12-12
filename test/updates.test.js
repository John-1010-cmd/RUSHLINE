import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {features,available,upcoming,corners} from '../src/features.js'
import {applyFeatures} from '../src/driving.js'
import {collide} from '../src/contact.js'
import {driveRivals} from '../src/rivals.js'
import {LENGTH,LAPS,sample} from '../src/track.js'
import {scoreStep} from '../src/scoring.js'
import {validLap,playback} from '../src/laps.js'
import {profile} from '../src/profile.js'
import {cars,tuned} from '../src/garage.js'

const dt=1/120
const race=()=>{
  const r=new Race()
  r.mode='race'
  return r
}
const first=kind=>features.find(f=>f.kind===kind)
function enter(car,f,fraction=.5,lap=0){
  const prevD=lap*LENGTH+f.d-(f.kind==='pad'?0:car.spec.halfLength)-.5*fraction
  Object.assign(car,{d:prevD+.5,prevD,x:f.x,prevX:f.x,speed:60})
}

test('first nose across the line takes the item, independent of update order',()=>{
  for(const early of [0,1])for(const reversed of [false,true]){
    const r=race(),f=first('shield')
    const pair=[r.player,r.bots[0]]
    pair.forEach((car,i)=>enter(car,f,i===early?.24:.78))
    applyFeatures(r,dt,reversed?[...pair].reverse():pair)
    assert.equal(available(r,f),false)
    assert.equal(pair[early].shield,true)
    assert.equal(pair[1-early].shield,false)
    applyFeatures(r,dt,pair)
    assert.equal(pair[1-early].shield,false)
  }
})

test('two cars crossing the same pickup while sliding are judged by their actual noses',()=>{
  const r=race(),f=first('grip')
  const [a,b]=[r.player,r.bots[0]]
  const edge=f.x-f.halfWidth
  for(const [car,sign] of [[a,-1],[b,1]]){
    car.d=car.prevD=f.d-1.6
    car.prevHeading=car.heading=sign*.25
  }
  // The player centre enters first, but its nose points away from the item.
  // The opponent's nose reaches across the edge before its centre does.
  Object.assign(a,{prevX:edge+.4,x:edge+.6})
  Object.assign(b,{prevX:edge-.5,x:edge-.2})
  applyFeatures(r,dt,[a,b])
  assert.equal(b.gripTime,9)
  assert.equal(a.gripTime,0)
  assert.equal(available(r,f),false)
})

test('claimed lane vanishes from cues, other lane remains and lapped cars cannot resurrect it',()=>{
  const r=race(),shield=first('shield'),grip=first('grip')
  const [a,b]=r.bots
  Object.assign(r.player,{d:shield.d-31,speed:39})
  enter(a,shield)
  applyFeatures(r,dt,[a])
  assert.deepEqual(upcoming(r),[grip])
  enter(b,grip)
  applyFeatures(r,dt,[b])
  assert.equal(b.gripTime,9)
  assert.equal(available(r,shield),false)
  a.shield=false
  enter(a,shield,.6,1)
  applyFeatures(r,dt,[a])
  assert.equal(a.shield,false)
  enter(r.player,shield)
  applyFeatures(r,dt)
  assert.equal(r.player.shield,false)
  assert.equal(available(r,shield),false)
  r.time+=4
  assert.equal(available(r,shield),true)
})

test('AI claims nitro, spends it on straights, and all cars can use the same boost strip',()=>{
  const r=race(),b=r.bots[0]
  for(const car of [b,r.player]){
    car.nitro=0
    enter(car,first('nitro'),car===b?.2:.75)
  }
  applyFeatures(r,dt,r.drivers)
  assert.equal(r.player.nitro,0)
  assert.equal(b.nitro,1)
  b.d=35
  driveRivals(r,dt)
  assert.ok(b.boost&&b.nitro<1)
  for(const car of r.drivers)enter(car,first('pad'))
  applyFeatures(r,dt,r.drivers)
  assert.ok(r.drivers.every(car=>car.pad))
  assert.equal(r.readyAt[first('pad').index],0)
  assert.ok(available(r,first('pad')))
})

test('AI shields actually protect against collision impulses and only survive one hit',()=>{
  const r=race(),b=r.bots[0]
  enter(b,first('shield'))
  applyFeatures(r,dt,[b])
  const hit=()=>{
    Object.assign(b,{d:99,x:1.9,speed:38,lat:0,kick:0})
    Object.assign(r.player,{d:99,x:0,speed:42,lat:7})
    collide(r,r.player,b)
  }
  hit()
  assert.ok(b.impact.saved&&!b.shield&&b.speed===38&&b.kick===0)
  b.d+=16
  collide(r,r.player,b)
  hit()
  assert.ok(!b.impact.saved&&b.speed<38&&b.kick>0)
})

test('drift bonus scales, banks only after a clean exit and is lost on impact',()=>{
  for(const crash of [false,true]){
    const r=race()
    Object.assign(r.player,{drift:true,speed:36,heading:.28,course:.14,nitro:.3})
    for(let i=0;i<344;i++)scoreStep(r,dt)
    assert.equal(r.score.multiplier,4)
    assert.equal(r.score.points,0)
    if(crash)r.impact={saved:false}
    r.player.drift=false
    for(let i=0;i<70;i++)scoreStep(r,dt)
    assert.equal(r.score.multiplier,1)
    assert.equal(r.score.points,r.score.drift)
    assert.equal(r.score.award.kind,crash?'lost':'drift')
    assert.equal(r.score.points>0,!crash)
    assert.equal(r.player.nitro>.3,!crash)
  }
})

test('perfect corner requires clean steering throughout approach, apex and exit',()=>{
  for(const mode of ['clean','coast','slow','hit']){
    const r=race(),p=r.player
    p.x=1.34;p.speed=mode==='slow'?23:50;p.steer=mode==='coast'?0:.78;p.nitro=.12
    for(p.d=corners[0].d-39;p.d<corners[0].d+37;p.d+=.25){
      if(mode==='hit' && p.d===corners[0].d)r.impact={saved:false}
      scoreStep(r,dt)
    }
    assert.equal(r.score.perfect,mode==='clean'?1:0)
    assert.equal(r.score.points,mode==='clean'?300:0)
    assert.equal(p.nitro>.12,mode==='clean')
  }
})

test('lap replay is read-only, interpolates position and survives a local storage round trip',()=>{
  const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  const prefs=profile(store)
  Object.assign(prefs.garage[2],{wing:2,wrap:1,setup:1,wheel:2})
  prefs.saveGarage()
  const r=new Race(prefs.records,prefs.saveRecords)
  r.model=2;r.reset();r.mode='race'
  const p=r.player
  let steer=0,ghostSeen=false
  for(let i=0;i<35000&&r.mode==='race';i++){
    if(i%14===0){
      const aim=-p.x*.9-p.lat*.92+sample(p.d+12).k*p.speed**2*.134
      steer=aim>3?1:aim< -3?-1:0
    }
    r.step(dt,{gas:true,left:steer<0,right:steer>0})
    if(r.ghost)ghostSeen=true
  }
  assert.equal(r.mode,'finish')
  assert.ok(ghostSeen)
  assert.equal(r.drivers.length,6)
  assert.equal(r.laps.length,LAPS)
  const saved=profile(store)
  assert.deepEqual(saved.garage,prefs.garage)
  assert.equal(saved.records.time,r.time)
  assert.equal(saved.records.points,r.score.points)
  const best=saved.records.lap
  assert.ok(validLap(best))
  assert.equal(best.time,Math.min(...r.laps))
  const halfway=playback(best,best.time/2,0)
  assert.ok(halfway.d>0&&halfway.d<LENGTH)
  assert.ok(Math.abs(playback(best,best.time/2,halfway.d).delta)<.001)
  assert.ok(playback(best,best.time+1,LENGTH).finished)
  r.reset()
  assert.equal(r.reference,prefs.records.lap)
  assert.equal(r.score.points,0)
  assert.equal(r.trace.length,4)
  assert.deepEqual(r.records,saved.records)
})

test('corrupt records and disabled storage never prevent playing or tuning',()=>{
  const bad=profile({getItem:()=>'{',setItem(){throw Error('unavailable')}})
  bad.saveGarage()
  assert.equal(bad.persistent,false)
  assert.equal(validLap({model:1,time:3,trace:[1,2]}),false)
  assert.equal(bad.garage[0].color,cars[0].color)
  const r=race()
  for(const [i,car] of cars.entries()){
    const grip=tuned(car,1),speed=tuned(car,2)
    assert.ok(grip.grip>car.grip&&grip.brake>car.brake&&grip.top<car.top)
    assert.ok(speed.top>car.top&&speed.grip<car.grip)
    r.model=i;r.setup=1;r.reset()
    assert.deepEqual(r.player.spec,grip)
  }
})

test('extended circuit is closed and cues point into the actual bends',()=>{
  assert.ok(LENGTH>5000)
  assert.equal(sample(LENGTH).x,sample(0).x)
  for(const c of corners)assert.equal(Math.sign(sample(c.d).k),c.side,'at '+c.d+' m')
  for(const [i,f] of features.entries()){
    assert.ok(f.d>=0&&f.d+f.length<LENGTH)
    assert.ok(i===0||f.d>=features[i-1].d)
    assert.ok(Math.abs(f.x)+f.halfWidth<7.1)
  }
})
