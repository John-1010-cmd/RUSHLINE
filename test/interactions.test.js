import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {collide} from '../src/contact.js'
import {applyFeatures,drive} from '../src/driving.js'
import {driveRivals} from '../src/rivals.js'
import {features,available,onPad} from '../src/features.js'
import {targets,useItem,useRivalItems} from '../src/items.js'
import {LENGTH} from '../src/track.js'

const dt=1/120
function field(){
  const race=new Race()
  race.mode='race'
  race.drivers.forEach((car,i)=>Object.assign(car,{d:100+300*i,x:0,speed:40,nitro:0}))
  return race
}

test('each shield protects only its owner on side and rear impacts, including AI against AI',()=>{
  for(const botsOnly of [false,true])for(const side of [false,true]){
    const crash=(sa,sb)=>{
      const r=field()
      const [a,b]=botsOnly?r.bots:r.drivers
      Object.assign(a,{shield:sa,speed:55,lat:side?7:0})
      Object.assign(b,{shield:sb,d:a.d+(side?0:4),x:side?1.84:.12})
      collide(r,a,b)
      assert.equal(r.impact,botsOnly?null:a.impact)
      return [a,b].map((car,i)=>{
        const saved=i?sb:sa,speed=i?40:55
        assert.equal(car.shield,false)
        assert.equal(car.impact.saved,saved)
        const effect=[car.speed,car.kick,car.heading,car.course,car.roll,car.pitch]
        if(saved)assert.deepEqual(effect,[speed,0,0,0,0,0])
        else assert.ok(car.speed<speed && car.kick && car.heading && car.course)
        return effect
      })
    }
    const unprotected=crash(false,false)
    assert.deepEqual(crash(true,false)[1],unprotected[1])
    assert.deepEqual(crash(false,true)[0],unprotected[0])
    crash(true,true)
  }
})

test('turning into a car at the same speed also counts as a collision',()=>{
  const r=field(),[p,b]=r.drivers
  Object.assign(p,{prevD:99.7,prevHeading:0,prevX:0,heading:.16})
  const x=p.spec.halfWidth+b.spec.halfWidth+.05
  Object.assign(b,{prevD:99.7,d:100,prevX:x,x,prevHeading:0})
  collide(r,p,b)
  assert.ok(p.speed<40&&b.speed<40&&p.kick<0&&b.kick>0)
})

test('continuous contact counts once, a new pair in a pile-up is a second hit',()=>{
  const r=field(),[p,left,right]=r.drivers
  p.shield=true
  Object.assign(left,{x:-1.99,d:p.d,lat:5})
  Object.assign(right,{x:1.99,d:p.d,lat:-5})
  collide(r,p,left)
  assert.ok(p.impact.saved&&p.speed===40&&left.speed<40)
  const once=left.speed
  left.x=p.x-1.9
  collide(r,p,left)
  assert.ok(p.speed===40&&left.speed===once)
  collide(r,p,right)
  assert.ok(p.speed<40&&!p.impact.saved&&p.kick<0&&right.speed<40)
  assert.equal(r.contacts.size,2)
  left.d+=10
  collide(r,p,left)
  Object.assign(left,{x:p.x-1.9,d:p.d})
  collide(r,p,left)
  assert.ok(left.speed<once)
  r.reset()
  assert.equal(r.contacts.size,0)
})

test('the live physics step applies mutual loss and deflection to computer racers',()=>{
  const r=field(),[a,b]=r.bots
  Object.assign(a,{d:90,speed:63})
  Object.assign(b,{d:90+a.spec.halfLength+b.spec.halfLength-.09,speed:31})
  r.step(dt,{})
  assert.equal(a.impact.kind,'front')
  assert.equal(b.impact.kind,'back')
  assert.ok(a.speed<62&&b.speed<30&&a.kick*b.kick<0&&a.heading*b.heading<0)
  assert.equal(r.impact,null)
})

test('all boost strips persist on both laps and switch off at the end and at both side edges',()=>{
  const r=field(),p=r.player
  for(const f of features.filter(f=>f.kind==='pad'))for(const lap of [0,1]){
    const start=lap*LENGTH+f.d
    for(const sign of [-1,1]){
      const edge=f.x+sign*f.halfWidth
      Object.assign(p,{d:start,x:edge})
      assert.ok(onPad(p))
      p.x+=sign*.0001
      assert.equal(onPad(p),false)
    }
    for(const car of r.drivers)Object.assign(car,{d:start,x:f.x})
    applyFeatures(r,dt,r.drivers)
    assert.ok(r.drivers.every(car=>car.pad))
    assert.ok(available(r,f))
    assert.equal(r.readyAt[f.index],0)
    for(const car of r.drivers)car.d+=f.length
    applyFeatures(r,dt,r.drivers)
    assert.ok(r.drivers.every(car=>!car.pad))
    assert.equal(r.pickup,null)
  }
})

test('leaving a strip immediately removes free thrust, re-entering restores it for either driver',()=>{
  const r=field(),p=r.player,b=r.bots[0],f=features.find(f=>f.kind==='pad')
  for(const car of [p,b]){
    Object.assign(car,{d:f.d+3,x:f.x,speed:35})
    const step=()=>car===p?drive(p,{},dt):driveRivals(r,dt)
    step()
    assert.ok(car.pad&&car.speed>35.2)
    car.x=f.x+f.halfWidth+.6
    const speed=car.speed
    step()
    assert.equal(car.pad,false)
    assert.ok(car.speed<speed+.1)
    car.x=f.x
    step()
    assert.ok(car.pad)
  }
})

test('attack pickups go to one driver, never replace a held item or consume a pad',()=>{
  const r=field(),[p,b]=r.drivers
  const pulse=features.find(f=>f.kind==='pulse'),wave=features.find(f=>f.kind==='wave')
  for(const car of [p,b])Object.assign(car,{x:pulse.x,d:pulse.d-car.spec.halfLength+.1})
  applyFeatures(r,dt,[b,p])
  const winner=p.item?p:b,other=winner===p?b:p
  assert.equal(winner.item,'pulse')
  assert.equal(other.item,null)
  assert.ok(!available(r,pulse)&&available(r,wave))
  const next=features.find(f=>f.kind==='wave'&&f.d>wave.d)
  Object.assign(winner,{d:next.d,x:next.x})
  applyFeatures(r,dt,[winner])
  assert.ok(available(r,next))
  assert.equal(winner.item,'pulse')
})

test('pulse targets the nearest higher-ranked car across the line up to 400 m, ignoring lapped cars',()=>{
  const r=field(),[p,a,b,c,d,e]=r.drivers
  Object.assign(p,{d:LENGTH-60,item:'pulse'})
  a.d=p.d-1
  b.d=p.d+400.1
  c.d=p.d
  Object.assign(d,{d:p.d+5,finish:1})
  e.d=250
  r.ghost={d:p.d+6}
  assert.equal(useItem(r),false)
  assert.equal(p.item,'pulse')
  b.d=p.d+400
  assert.equal(targets(r,p)[0].car,b)
  e.d=LENGTH+10
  assert.equal(useItem(r),true)
  assert.ok(e.speed<40&&e.heading&&e.kick)
  assert.equal(e.impact.source,0)
  assert.ok([a,b,c,d,p].every(car=>car.speed===40))
  assert.equal(p.item,null)
  assert.equal(useItem(r),false)
})

test('wave resolves every target independently, with a local one-use shield and no self damage',()=>{
  const r=field(),[p,a,b,c,d,e]=r.drivers
  Object.assign(p,{item:'wave',shield:true})
  Object.assign(a,{d:90,shield:true})
  b.d=130
  c.d=70
  Object.assign(d,{d:130,x:1})
  Object.assign(e,{d:106,finish:2})
  assert.ok(useItem(r))
  assert.equal(p.action.hits,2)
  assert.equal(p.action.blocked,1)
  assert.ok(a.impact.saved&&!a.shield&&p.shield)
  assert.ok([p,a,d,e].every(car=>car.speed===40&&!car.kick&&!car.heading))
  assert.ok([b,c].every(car=>car.speed<40&&car.kick&&car.heading))
  p.item='wave'
  assert.ok(useItem(r))
  assert.ok(!a.impact.saved&&a.speed<40)
})

test('AI uses its pickup after a delay, a saved hit does not protect against another attack',()=>{
  const r=field(),[p,b,c]=r.drivers
  const f=features.find(f=>f.kind==='pulse')
  Object.assign(b,{x:f.x,d:f.d})
  Object.assign(p,{shield:true,d:f.d+20})
  applyFeatures(r,dt,[b])
  useRivalItems(r)
  assert.equal(b.item,'pulse')
  r.time=b.itemReady
  r.mode='paused'
  assert.equal(useItem(r,b),false)
  r.mode='race'
  useRivalItems(r)
  assert.ok(!b.item&&r.impact.saved&&!p.shield&&p.speed===40&&!p.kick)
  Object.assign(c,{d:p.d+7,item:'wave'})
  useRivalItems(r)
  assert.ok(!r.impact.saved&&p.speed<40&&p.kick&&p.heading)
  assert.equal(r.impact.source,c.id)
  r.reset()
  assert.ok(r.drivers.every(car=>!car.action&&!car.item&&!car.impact))
})
