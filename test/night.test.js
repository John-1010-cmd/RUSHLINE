import {test,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {LAPS,LENGTH,course,point,sample,trackGap} from '../src/track.js'
import {selectCourse,features,corners,kinds,onPad,available,upcoming} from '../src/features.js'
import {applyFeatures} from '../src/driving.js'
import {Race} from '../src/race.js'
import {profile} from '../src/profile.js'
import {cars} from '../src/garage.js'
import {validLap} from '../src/laps.js'

const dt=1/120
afterEach(()=>selectCourse('coast'))

test('Night Express is a closed 6.21 km circuit with signed turns and a continuous bridge',()=>{
  selectCourse('night')
  assert.equal(course.id,'night')
  assert.equal((LENGTH/1000).toFixed(2),'6.21')
  assert.ok(point(LENGTH-.1).distanceTo(point(.1))<.21)
  assert.ok(Math.abs(trackGap(LENGTH-5,3)-8)<1e-8)
  for(let d=0;d<LENGTH;d+=10){
    const a=sample(d),b=sample(d+10)
    assert.ok(Math.abs(point(d).distanceTo(point(d+10))-10)<.08)
    assert.ok(a.tx*b.tx+a.tz*b.tz>.97)
    if(d>=2100&&d<=2940)assert.ok(a.y>45&&a.tz>.98)
  }
  assert.deepEqual(new Set(corners.map(c=>c.side)),new Set([-1,1]))
  for(const c of corners){
    assert.ok(c.d>0&&c.d<LENGTH)
    assert.equal(c.side,Math.sign(sample(c.d).k))
    // A very short reverse kink should not dictate the sign of an entire bend.
    let total=0
    for(let d=c.d-36;d<=c.d+33;d++)total+=sample(d).k
    assert.equal(c.side,Math.sign(total),'direction through turn at '+c.d)
  }
})

test('night pickup intervals stay ordered, shared pickups respawn and bridge strips remain on both laps',()=>{
  selectCourse('night')
  const race=new Race()
  assert.deepEqual(new Set(features.map(f=>f.kind)),new Set(Object.keys(kinds)))
  for(const [i,f] of features.entries()){
    assert.equal(f.index,i)
    assert.ok(f.d>0&&f.d+f.length<LENGTH&&Math.abs(f.x)+f.halfWidth<7.7)
    if(i)assert.ok(features[i-1].d<=f.d)
  }
  const strip=features.find(f=>f.kind==='pad'&&f.d>2100&&f.d<2940)
  for(const lap of [0,1]){
    const start=lap*LENGTH+strip.d
    assert.ok(onPad({x:strip.x,d:start+.1}))
    assert.ok(!onPad({x:strip.x,d:start+strip.length+.1}))
    assert.ok(!onPad({x:strip.x+strip.halfWidth+.1,d:start+1}))
  }
  const attack=features.find(f=>f.kind==='pulse')
  const p=race.player,bot=race.bots[0]
  Object.assign(p,{x:attack.x,d:attack.d-40})
  assert.deepEqual(upcoming(race).map(f=>f.kind).sort(),['pulse','wave'])
  Object.assign(bot,{x:attack.x,d:attack.d})
  applyFeatures(race,dt,[bot])
  assert.equal(bot.item,'pulse')
  assert.ok(!available(race,attack))
  p.d=attack.d
  applyFeatures(race,dt)
  assert.equal(p.item,null)
  race.time=kinds.pulse.respawn
  applyFeatures(race,dt)
  assert.equal(p.item,'pulse')
})

test('course changes replace pad and corner lookups and clear race state on every return',()=>{
  selectCourse('coast')
  const race=new Race()
  const coast={length:LENGTH,first:features[0].d,turn:corners[0].d}
  const lastPad=features.findLast(f=>f.kind==='pad')
  const probe={d:lastPad.d+1,x:lastPad.x}
  assert.ok(onPad(probe))
  for(const id of ['night','coast','night','unknown']){
    race.readyAt.fill(9)
    race.player.item='wave'
    selectCourse(id)
    race.reset()
    const night=id==='night'
    assert.equal(course.id,night?'night':'coast')
    assert.equal(onPad(probe),!night)
    assert.equal(race.readyAt.length,features.length)
    assert.ok(race.readyAt.every(t=>t===0))
    assert.equal(race.player.item,null)
    assert.equal(race.ghost,null)
    const current={length:LENGTH,first:features[0].d,turn:corners[0].d}
    if(night)assert.notDeepEqual(current,coast)
    else assert.deepEqual(current,coast)
  }
})

// Exercise the complete countdown, traffic, scoring and lap recorder at the game timestep.
function finish(race){
  race.reset()
  const p=race.player,input={gas:true}
  for(let i=0;i<120*270&&race.mode!=='finish';i++){
    if(i%14===0){
      const steer=sample(p.d+12).k*p.speed**2*.134-p.x*.9-p.lat*.92
      input.left=steer< -3
      input.right=steer>3
    }
    race.step(dt,input)
  }
  assert.equal(race.mode,'finish')
  assert.equal(race.laps.length,2)
  assert.ok(p.d>=LENGTH*LAPS&&p.d<LENGTH*LAPS+1)
  assert.ok(Math.abs(race.laps[0]+race.laps[1]-race.time)<1e-6)
  assert.equal(race.bots.length,5)
  assert.ok(race.bots.every(b=>Number.isFinite(b.d)&&b.d>LENGTH))
  assert.ok(validLap(race.records.lap))
  assert.equal(race.records.lap.time,Math.min(...race.laps))
  assert.equal(race.records.time,race.time)
  assert.equal(race.records.points,race.score.points)
}

test('all four models can finish two night laps and record their fastest ghost',()=>{
  selectCourse('night')
  for(const i of cars.keys()){
    const race=new Race()
    race.model=i
    finish(race)
    assert.equal(race.records.lap.model,i)
  }
})

test('garage is shared but times, score and ghost stay on their own circuit after reload',()=>{
  const values=new Map()
  const store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}
  selectCourse('coast')
  const prefs=profile(store),race=new Race(prefs.records,prefs.saveRecords)
  prefs.garage[0].wheel=2
  prefs.garage[0].wrap=3
  prefs.saveGarage()
  finish(race)
  const day=structuredClone(prefs.records),dayKey=course.key
  selectCourse('night')
  assert.notEqual(course.key,dayKey)
  assert.deepEqual(prefs.records,{})
  assert.ok(!validLap(day.lap))
  race.records=prefs.records
  race.model=2
  finish(race)
  const night=structuredClone(prefs.records)
  assert.deepEqual(JSON.parse(values.get(dayKey)),day)
  assert.deepEqual(JSON.parse(values.get(course.key)),night)
  const restored=profile(store)
  for(const [id,expected] of [['night',night],['coast',day],['night',night]]){
    selectCourse(id)
    assert.equal(restored.garage[0].wheel,2)
    assert.equal(restored.garage[0].wrap,3)
    assert.deepEqual(restored.records,expected)
    assert.deepEqual(prefs.records,expected)
    race.records=restored.records
    race.reset()
    assert.deepEqual(race.reference,expected.lap)
    assert.ok(validLap(race.reference))
  }
})
