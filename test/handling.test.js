import {test,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {cars,tuned} from '../src/garage.js'
import {drive,makePlayer,applyFeatures,updateRoute} from '../src/driving.js'
import {features,selectCourse,available} from '../src/features.js'
import {sample,LENGTH,jumps,shortcuts} from '../src/track.js'
import {driveInput} from '../src/touch.js'
import {Race} from '../src/race.js'
import {playback,validLap} from '../src/laps.js'
import {profile} from '../src/profile.js'

const dt=1/120
const step=(p,input,n)=>{for(let i=0;i<n;i++)drive(p,input,dt)}
const turn=side=>({left:side<0,right:side>0,gas:true})
afterEach(()=>selectCourse('coast'))

test('braking overrides nitro at any speed and stops before engaging reverse',()=>{
  for(const car of cars){
    const p=makePlayer(car)
    p.speed=car.top+18
    const start=p.speed
    const brake={brake:true,boost:true}
    step(p,brake,60)
    assert.ok(start-p.speed>=19.5,car.name)
    assert.ok(!p.boost&&p.nitro>=.65)
    for(let i=0;i<220&&p.speed>0;i++)drive(p,brake,dt)
    assert.equal(p.speed,0)
    const stopped=p.d
    step(p,brake,24)
    assert.equal(p.d,stopped)
    step(p,brake,32)
    assert.ok(p.speed<0&&p.d<stopped)
    step(p,{gas:true},60)
    assert.ok(p.speed>0&&p.reverseHold===0)
  }
})

test('the touch brake reverses across the starting line and auto throttle drives out again',()=>{
  const brake=driveInput(new Map(),new Map([[1,{current:'brake',first:'brake'}]]),true)
  const gas=driveInput(new Map(),new Map(),true)
  for(const track of ['coast','night','ridge']){
    selectCourse(track)
    const p=makePlayer(cars[0])
    step(p,brake,240)
    assert.ok(p.d< -8&&p.travel< -8&&p.speed===-11,track)
    assert.ok(!p.boost&&!p.drift&&!p.pad)
    const before=p.d
    step(p,gas,300)
    assert.ok(p.speed>0&&p.d>before&&p.d>0)
  }
})

test('rearward travel reverses yaw, with steering lock still matching the front wheels',()=>{
  for(const side of [-1,1]){
    const p=makePlayer(cars[0])
    Object.assign(p,{d:40,x:0,speed:-8})
    step(p,{...turn(side),gas:false,brake:true},38)
    assert.ok(p.wheel*side>.4&&p.heading*side<-.25)
    assert.ok(p.d<38&&p.travel<0)
    step(p,{},120)
    assert.equal(p.speed,0)
  }
})

test('backing across either timing line cannot skip a corner or count an extra lap',()=>{
  for(const track of ['coast','night','ridge']){
    selectCourse(track)
    const r=new Race(),p=r.player
    r.mode='race'
    for(const lap of [0,1]){
      if(lap){
        Object.assign(p,{d:LENGTH-.01,x:0,speed:5})
        r.step(dt,{gas:true})
      }
      for(let i=0;i<150;i++)r.step(dt,{brake:true})
      assert.ok(p.d<lap*LENGTH-1)
      for(let i=0;i<250;i++)r.step(dt,{gas:true})
      assert.ok(p.d>lap*LENGTH+1)
      assert.equal(r.score.turn,0)
      assert.equal(r.laps.length,lap)
      assert.equal(r.mode,'race')
    }
  }
})

test('a saved ghost reverses in real time and compares splits at the first crossing',()=>{
  for(const track of ['coast','ridge']){
    selectCourse(track)
    const values=new Map(),store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}
    const prefs=profile(store),trace=[]
    const sample=d=>trace.push(d,0,0,0,...(track==='ridge'?[0,0,0]:[]))
    for(const d of [0,-1,0,3,6,5,4,6,8])sample(d)
    for(let d=12;d<LENGTH;d+=4)sample(d)
    sample(LENGTH)
    const lap={model:0,trace,time:(trace.length/(track==='ridge'?7:4)-1)/10}
    assert.ok(validLap(lap))
    prefs.records.lap=lap
    prefs.saveRecords()
    const saved=profile(store).records.lap
    assert.deepEqual(saved,lap)
    assert.equal(playback(saved,.1,0).d,-1)
    assert.ok(Math.abs(playback(saved,.55,0).d-4.5)<1e-6)
    assert.ok(Math.abs(playback(saved,.7,6).delta-.3)<1e-6)
    assert.ok(Math.abs(playback(saved,.75,7).delta)<1e-6)
  }
})

test('lifting the brake while still steering passes through zero before resuming automatic throttle',()=>{
  selectCourse('ridge')
  for(const car of cars)for(const side of ['left','right']){
    const fingers=new Map([[1,{first:side,current:side}],[2,{first:'brake',current:'brake'}]])
    const read=()=>driveInput(new Map(),fingers,true)
    const p=makePlayer(car)
    Object.assign(p,{d:70,x:0})
    step(p,read(),108)
    assert.ok(p.speed< -4&&p.d<70&&Math.abs(p.wheel)>.4)
    fingers.delete(2)
    const gas=read()
    assert.ok(gas.gas&&gas[side]&&!gas.brake)
    for(let i=0;i<60&&p.speed<0;i++){
      const d=p.d
      drive(p,gas,dt)
      assert.ok(p.d<=d)
    }
    assert.equal(p.speed,0)
    const stop=p.d
    step(p,gas,72)
    assert.ok(p.d>stop+1&&p.speed>5&&p.reverseHold===0)
  }
})

test('reversing cannot harvest two lanes or repeatedly farm earlier refills',()=>{
  const race=new Race(),p=race.player
  const refill=features.find(f=>f.kind==='nitro'),shield=features.find(f=>f.kind==='shield')
  function cross(f,speed,lap=0){
    Object.assign(p,{x:f.x,speed,d:f.d+lap*LENGTH})
    applyFeatures(race,dt)
  }
  cross(refill,-4)
  assert.equal(p.nitro,.65)
  cross(refill,20,-1)
  assert.equal(p.nitro,.65)
  cross(refill,20)
  assert.equal(p.nitro,1)
  cross(shield,20)
  assert.equal(p.shield,true)
  p.nitro=.1
  race.time+=12
  cross(refill,-10)
  cross(refill,10)
  assert.ok(p.nitro===.1&&available(race,refill))
  cross(refill,20,1)
  assert.equal(p.nitro,1)
})

test('countersteering turns the nose in world space immediately and keeps it turning',()=>{
  for(const [track,d,side] of [['coast',4787,1],['coast',4992,-1],['night',4172,-1],['night',6016,1]]){
    selectCourse(track)
    for(const car of cars)for(const speed of [18,49,70]){
      const p=makePlayer(car)
      Object.assign(p,{x:0,d,speed})
      step(p,turn(side),14)
      const start=p.x
      let rotation=0
      for(let i=0;i<48&&Math.abs(p.x)<4;i++){
        const q=sample(p.d)
        assert.ok(q.k*side>0)
        const yaw=q.yaw-p.heading
        drive(p,turn(-side),dt)
        const delta=sample(p.d).yaw-p.heading-yaw
        const change=side*Math.atan2(Math.sin(delta),Math.cos(delta))
        assert.ok(change>0,track+' '+car.name+' '+speed+' '+i)
        rotation+=change
      }
      assert.ok(rotation>.012&&(start-p.x)*side>1,car.name)
    }
  }
})

test('ridge hairpins, alternating bends and both spurs respect successive opposite locks',()=>{
  selectCourse('ridge')
  // Probe both sides of a tight S, then the strongest bend on each alternate
  // line. Use the local track frame of the selected road for every reading.
  const bends=[]
  for(let d=90;d<shortcuts[0].start;d++){
    const k=sample(d).k
    if(Math.abs(k)<.024)continue
    const side=Math.sign(k)
    if(bends.at(-1)?.side!==side)bends.push({d,side,cut:false})
  }
  assert.ok(bends.length>=3)
  for(const f of shortcuts){
    let d=f.start+90
    for(let s=d;s<f.end-90;s++)if(Math.abs(sample(s,true).k)>Math.abs(sample(d,true).k))d=s
    const k=sample(d,true).k
    assert.ok(Math.abs(k)>.02)
    bends.push({d,side:Math.sign(k),cut:true})
  }
  for(const {d,side,cut} of bends)for(const car of cars){
    const p=makePlayer(car)
    Object.assign(p,{d:d-6,x:0,cut,speed:30})
    for(let change=0;change<2;change++){
      step(p,turn(side),10)
      for(let i=0;i<11;i++){
        const q=sample(p.d,p.cut),yaw=q.yaw-p.heading
        assert.ok(q.k*side>0)
        drive(p,turn(-side),dt)
        const delta=sample(p.d,p.cut).yaw-p.heading-yaw
        assert.ok(side*Math.sin(delta)>0,car.name+' at '+d)
      }
    }
    assert.ok(Math.abs(p.x)<3)
  }
})

test('nitro adds forward thrust in the air without moving the landing off the deck',()=>{
  selectCourse('ridge')
  for(const lip of jumps)for(const speed of [35,62,96]){
    function jump(boost){
      const p=makePlayer(tuned(cars[2],2))
      Object.assign(p,{d:lip-.1,x:0,speed})
      let peak=0
      for(let i=0;i<220;i++){
        p.prevD=p.d
        drive(p,{boost:boost&&p.lift>0,gas:true},dt)
        updateRoute(p,dt)
        peak=Math.max(peak,p.lift)
        if(!p.lift)break
      }
      assert.ok(peak>0&&p.lift===0&&p.d<lip+145)
      return p
    }
    const normal=jump(false),boosted=jump(true)
    assert.ok(boosted.speed>normal.speed&&boosted.d>normal.d)
    assert.ok(boosted.nitro<.65&&normal.nitro>=.65)
  }
})
