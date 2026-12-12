import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race } from '../src/race.js'
import { applyFeatures, drive } from '../src/driving.js'
import { wallContact, collide } from '../src/contact.js'
import { cars } from '../src/garage.js'
import { features, upcoming } from '../src/features.js'
import { LENGTH, LAPS, sample } from '../src/track.js'

const dt=1/120
const neutral={left:false,right:false,gas:false,boost:false,brake:false,drift:false}
const raceAt=(model=0)=>{
  const race=new Race()
  race.model=model
  race.reset()
  race.mode='race'
  return race
}
const input=buttons=>({...neutral,...buttons})
const pass=(r,kind,lap=0)=>{
  const item=features.find(f=>f.kind===kind)
  Object.assign(r.player,{x:item.x,d:lap*LENGTH+item.d+.1})
  applyFeatures(r,dt)
}

test('steering at rest turns only the front wheels',()=>{
  const p=raceAt().player
  for(let i=0;i<90;i++)drive(p,input({left:true}),dt)
  assert.ok(p.wheel<-.3)
  assert.deepEqual([p.d,p.x,p.heading],[0,2.55,0])
})

test('the front axle leads the rear, and steering self-centres after release',()=>{
  for(let i=0;i<cars.length;i++){
    const p=raceAt(i).player
    Object.assign(p,{x:0,d:50,speed:40})
    for(let j=0;j<19;j++)drive(p,input({right:true}),dt)
    const half=p.spec.wheelbase*.5
    const front=p.x+half*Math.sin(p.heading)
    const rear=p.x-half*Math.sin(p.heading)
    assert.ok(front>0 && Math.abs(rear)<front*.58 && p.wheel>0,p.spec.id)
    const yaw=p.heading
    for(let j=0;j<68;j++)drive(p,neutral,dt)
    assert.ok(Math.abs(p.heading)<Math.abs(yaw))
  }
})

test('drifting introduces tyre slip and replenishes nitro',()=>{
  const p=raceAt().player
  p.speed=38
  for(let i=0;i<42;i++)drive(p,input({drift:true,left:true}),dt)
  assert.ok(p.drift && p.nitro>.7 && p.heading<p.course-.1)
})

test('side, front and rear contacts slow and deflect both drivers',()=>{
  for(const [kind,gap,x,relative] of [['side',0,1.95,0],['front',4.02,.1,22],['back',-4.02,.1,-14]]){
    const r=raceAt(),p=r.player,b=r.bots[2]
    Object.assign(p,{x:0,d:85,speed:48,lat:6})
    Object.assign(b,{x,d:p.d+gap,speed:48-relative})
    collide(r,p,b)
    assert.equal(r.impact.kind,kind)
    assert.ok(r.impact.power>0 && r.contacts.size===1)
    assert.ok(p.speed<48 && b.speed<48-relative)
    assert.ok(p.kick<0 && b.kick>0 && p.heading<0 && b.heading>0)
  }
})

test('a harder hit costs more speed and cannot retrigger on the next step',()=>{
  const crash=lat=>{
    const r=raceAt(),p=r.player
    Object.assign(p,{x:-7.05,lat:-lat,speed:57})
    wallContact(r,dt)
    const first=r.impact
    assert.equal(first.side,-1)
    assert.ok(p.kick>0 && p.heading>0 && p.x> -7)
    p.x=-7.05;wallContact(r,dt)
    assert.equal(r.impact,first)
    return p.speed
  }
  assert.ok(crash(14)<crash(2)-7)
})

test('the short rally car launches faster but a heavier V8 loses less speed on contact',()=>{
  const measure=id=>{
    const r=raceAt(cars.findIndex(car=>car.id===id))
    const p=r.player,b=r.bots[2]
    for(let i=0;i<120;i++)drive(p,input({gas:true}),dt)
    const launch=p.speed
    Object.assign(p,{x:0,d:110,speed:45,lat:0,heading:0})
    Object.assign(b,{x:.1,d:114,speed:27})
    collide(r,p,b)
    assert.equal(r.impact.kind,'front')
    return {launch,retained:p.speed}
  }
  const rally=measure('rally'),v8=measure('v8')
  assert.ok(rally.launch>v8.launch && v8.retained>rally.retained)
})

test('shield absorbs one contact, a branch cannot grant both bonuses and restarts clear state',()=>{
  const r=raceAt(),p=r.player
  pass(r,'shield');pass(r,'grip')
  assert.equal(p.gripTime,0)
  Object.assign(p,{x:7,lat:14,speed:53})
  wallContact(r,dt)
  assert.ok(r.impact.saved && p.speed===53 && !p.shield)
  Object.assign(p,{x:7,lat:14,wallCooldown:0})
  wallContact(r,dt)
  assert.ok(!r.impact.saved && p.speed<53)
  pass(r,'grip',1)
  assert.equal(p.gripTime,9)
  r.reset()
  assert.equal(r.impact,null);assert.equal(r.pickup,null)
  assert.ok(r.readyAt.every(v=>v===0))
})

test('grip reduces corner drift, increases braking and expires after nine seconds of race time',()=>{
  const base=raceAt(),enhanced=raceAt()
  pass(enhanced,'grip')
  for(const r of [base,enhanced]){
    Object.assign(r.player,{x:0,d:164,speed:50})
    for(let i=0;i<65;i++)drive(r.player,input({brake:true}),dt)
  }
  assert.ok(Math.abs(enhanced.player.x)<Math.abs(base.player.x))
  assert.ok(enhanced.player.speed<base.player.speed)
  enhanced.mode='paused';enhanced.step(dt,neutral)
  assert.equal(enhanced.player.gripTime,9)
  for(let i=0;i<1081;i++)applyFeatures(enhanced,dt)
  assert.equal(enhanced.player.gripTime,0)
})

test('nitro requires a lane and cannot be farmed in one pass, pads only assist inside the strip',()=>{
  const r=raceAt(),p=r.player
  const f=features.find(f=>f.kind==='nitro')
  Object.assign(p,{d:f.d+1,x:-f.x,speed:44,nitro:.2})
  applyFeatures(r,dt);assert.equal(p.nitro,.2)
  pass(r,'nitro');assert.equal(p.nitro,1)
  p.nitro=.36;pass(r,'nitro');assert.equal(p.nitro,.36)
  r.time+=90
  pass(r,'nitro',1);assert.equal(p.nitro,1)
  pass(r,'pad')
  for(let i=0;i<25;i++)drive(p,input({boost:true}),dt)
  assert.ok(p.pad && p.speed>48 && p.nitro===1 && !p.boost)
  p.d+=88;applyFeatures(r,dt)
  assert.equal(p.pad,false)
  drive(p,input({boost:true}),dt)
  assert.ok(p.boost && p.nitro<1)
})

test('route cues match the two choices even at racing speed, and braking overrides the boost strip',()=>{
  const r=raceAt(),p=r.player
  const option=features.find(f=>f.kind==='grip')
  Object.assign(p,{d:option.d-115,x:option.x,speed:63})
  const cues=upcoming(r)
  assert.deepEqual(cues.map(f=>f.kind).sort(),['grip','shield'])
  assert.ok(cues[0].x*cues[1].x<0)
  for(let i=0;i<250 && !p.gripTime;i++){
    applyFeatures(r,dt)
    p.d+=p.speed*dt
  }
  assert.equal(p.gripTime,9)
  pass(r,'pad')
  const speed=p.speed,nitro=p.nitro
  drive(p,input({gas:true,brake:true,boost:true}),dt)
  assert.ok(p.speed<speed && !p.boost && p.nitro>=nitro)
})

test('each model can complete two laps against five opponents, with all lap times accounted for',()=>{
  for(let m=0;m<cars.length;m++){
    const r=raceAt(m),p=r.player
    let steer=0
    for(let j=0;j<24000 && r.mode!=='finish';j++){
      if(j%14===0){
        const aim=-p.x*.9-p.lat*.92+sample(p.d+12).k*p.speed**2*.134
        steer=aim>3?1:aim< -3?-1:0
      }
      r.step(dt,input({gas:true,right:steer>0,left:steer<0}))
      assert.ok(Number.isFinite(p.d) && Math.abs(p.x)<7.1 && p.speed>=0)
    }
    assert.equal(r.mode,'finish')
    assert.equal(r.bots.length,5)
    assert.equal(r.laps.length,LAPS)
    assert.ok(Math.abs(r.laps.reduce((a,b)=>a+b)-r.time)<1e-6)
    assert.ok(r.place>=1 && r.place<=6 && r.time>LENGTH*LAPS/95 && r.time<LENGTH*LAPS/50)
  }
})
