import {test,beforeEach,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {LENGTH,LAPS,course,sample,at,point,shortcuts,jumps,routeScale,sameRoad,wrap} from '../src/track.js'
import {features,corners,selectCourse,onPad,upcoming} from '../src/features.js'
import {applyFeatures,makePlayer,updateRoute,drive} from '../src/driving.js'
import {collide} from '../src/contact.js'
import {Race} from '../src/race.js'
import {cars} from '../src/garage.js'
import {validLap,playback} from '../src/laps.js'
import {scoreStep} from '../src/scoring.js'

const dt=1/120
beforeEach(()=>selectCourse('ridge'))
afterEach(()=>selectCourse('coast'))

test('Crimson Ridge closes cleanly and contains two curved branches and landing decks',()=>{
  assert.equal(course.name,'赤岩峡谷')
  assert.equal((LENGTH/1000).toFixed(2),'8.40')
  assert.ok(point(-.1).distanceTo(point(.1))<.21)
  assert.equal(shortcuts.length,2)
  assert.equal(jumps.length,2)
  assert.ok(corners.filter((c,i)=>i&&c.side!==corners[i-1].side).length>10)
  for(const [i,f] of features.entries()){
    assert.ok(f.d>0&&f.d+f.length<LENGTH)
    if(i)assert.ok(features[i-1].d<=f.d)
  }
  for(const f of shortcuts){
    const start=at(sample(f.start,true)),end=point(f.end)
    assert.ok(start.distanceTo(point(f.start))<.01)
    assert.ok(at(sample(f.end-.001,true)).distanceTo(end)<.01)
    assert.ok(end.distanceTo(start)*1.05<f.end-f.start-f.saved)
    assert.ok(f.saved>150)
    assert.ok(at(sample(f.start+300,true)).distanceTo(point(f.start+300))>90)
  }
  for(const lip of jumps){
    assert.ok(sample(lip-.1).slope>.16)
    assert.ok(Math.abs(sample(lip).y-sample(lip+130).y)<.01)
    assert.ok(!features.some(f=>f.d+f.length>lip&&f.d<lip+140))
  }
  selectCourse('night')
  assert.equal(shortcuts.length+jumps.length,0)
})

test('pickup prompts never steer drivers towards one road while the junction is open',()=>{
  const r=new Race(),p=r.player
  p.speed=64
  for(const f of shortcuts){
    for(const offset of [-35,0,25,38]){
      p.d=f.start+offset
      assert.deepEqual(upcoming(r),[])
    }
    p.d=f.start+55
    assert.ok(upcoming(r).length)
    p.cut=true
    assert.deepEqual(upcoming(r),[])
    p.cut=false
  }
})

test('each branch saves real distance on either lap, with no teleport or off-road pickup',()=>{
  for(const lap of [0,1])for(const f of shortcuts){
    const race=new Race(),p=race.player
    const main=lap*LENGTH
    Object.assign(p,{prevD:main+f.start-.1,d:main+f.start+.1,x:f.side*3,speed:60})
    updateRoute(p,dt)
    assert.ok(p.cut)
    let elapsed=0
    while(p.cut&&elapsed<15){
      const prev=at(sample(p.d,true))
      p.prevD=p.d
      p.d+=p.speed*dt/routeScale(p.d,p.cut)
      updateRoute(p,dt)
      assert.ok(Math.abs(prev.distanceTo(at(sample(p.d,p.cut)))-p.speed*dt)<.01)
      elapsed+=dt
    }
    assert.equal(p.cut,false)
    assert.ok(elapsed*60<f.end-f.start-70)
    const station=features.find(t=>t.d>f.start&&t.kind==='nitro')
    Object.assign(p,{d:main+station.d-38,x:station.x,cut:true})
    assert.ok(!upcoming(race).includes(station))
    p.prevD=p.d
    p.d=main+station.d
    applyFeatures(race,dt)
    assert.equal(p.nitro,.65)
    const pad=features.find(t=>t.d>f.start&&t.kind==='pad')
    assert.ok(!onPad({...p,d:main+pad.d,x:pad.x}))
  }
})

test('one lane stays on the main course and horizontally or vertically separated cars cannot collide',()=>{
  const r=new Race(),a=r.player,b=r.bots[0],f=shortcuts[0]
  Object.assign(a,{prevD:f.start-.15,d:f.start+.12,speed:60,x:0})
  updateRoute(a,dt)
  assert.equal(a.cut,false)
  a.d=f.start+260
  Object.assign(b,{d:a.d+3.6,x:a.x,speed:49,cut:true})
  assert.equal(sameRoad(a,b),false)
  collide(r,a,b)
  assert.equal(a.impact,null)
  Object.assign(b,{cut:false,lift:3})
  collide(r,a,b)
  assert.equal(a.impact,null)
  b.lift=0
  collide(r,a,b)
  assert.equal(a.impact.kind,'front')
})

test('opponents on the tightest part of the bridge collide at physical car length',()=>{
  const r=new Race(),a=r.player,b=r.bots[0],f=shortcuts[1]
  const d=(f.start+f.end)/2
  Object.assign(a,{d,cut:true,x:0,speed:64})
  Object.assign(b,{d:d+9.1,cut:true,x:0,speed:36})
  assert.ok(at(sample(a.d,true)).distanceTo(at(sample(b.d,true)))<a.spec.halfLength+b.spec.halfLength-.13)
  collide(r,a,b)
  assert.equal(a.impact.kind,'front')
  assert.equal(b.impact.kind,'back')
})

test('the exit of one hairpin never invalidates a clean approach to the next',()=>{
  const r=new Race(),p=r.player
  Object.assign(p,{x:0,speed:48})
  for(p.d=0;p.d<LENGTH;p.d+=p.speed*dt){
    p.steer=Math.sign(sample(p.d).k)
    scoreStep(r,dt)
  }
  assert.equal(r.score.perfect,corners.length)
})

test('speed at takeoff determines the arc and the wheels regain grip on landing',()=>{
  for(const lip of jumps){
    let previous=0
    for(const speed of [25,52,80]){
      const p=makePlayer(cars[0])
      Object.assign(p,{d:lip-.05,speed,x:0})
      let peak=0,descending=false
      for(let i=0;i<240;i++){
        p.prevD=p.d
        const fuel=p.nitro
        drive(p,{gas:true,boost:p.lift>0,drift:true},dt)
        if(p.lift>0)assert.ok(p.nitro<fuel&&p.boost)
        else assert.ok(p.nitro>=fuel&&!p.boost)
        updateRoute(p,dt)
        peak=Math.max(peak,p.lift)
        if(p.tilt<0)descending=true
        if(!p.lift)break
        assert.ok(!p.drift)
      }
      assert.ok(descending&&peak>previous&&peak<=4.05)
      assert.equal(p.lift,0)
      assert.equal(p.tilt,0)
      assert.ok(p.d>lip+10&&p.d<lip+145)
      previous=peak
    }
  }
})

test('a full two-lap race tracks both shortcuts, four jumps and their replay without losing a lap',()=>{
  const race=new Race(),input={gas:true}
  race.difficulty=2
  race.reset()
  const p=race.player
  let flights=0,entries=0,rivalCut=false
  for(let i=0;i<120*480&&race.mode!=='finish';i++){
    if(i%8===0){
      const gate=shortcuts.find(f=>f.start>=wrap(p.d)&&f.start-wrap(p.d)<105)
      const x=gate?gate.side*4.2:0
      const steer=sample(p.d+12,p.cut).k*p.speed**2*.134+(x-p.x)*2.9-p.lat*.92
      input.left=steer< -2
      input.right=steer>2
    }
    const air=p.lift,cut=p.cut
    race.step(dt,input)
    if(p.lift&&!air)flights++
    if(p.cut&&!cut)entries++
    if(race.bots.some(b=>b.cut))rivalCut=true
  }
  assert.equal(race.mode,'finish')
  assert.equal(race.laps.length,LAPS)
  assert.equal(flights,4)
  assert.ok(entries>=2)
  assert.ok(rivalCut)
  const lap=race.records.lap
  assert.ok(validLap(lap))
  let jump=false,cut=false
  for(let t=0;t<lap.time;t+=.125){
    const ghost=playback(lap,t,0)
    if(ghost.lift>.4)jump=true
    if(ghost.cut)cut=true
  }
  assert.ok(jump&&cut)
  race.reset()
  assert.ok(race.drivers.every(c=>!c.cut&&!c.lift&&!c.vertical))
})
