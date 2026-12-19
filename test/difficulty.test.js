import {test,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {grid,driveRivals} from '../src/rivals.js'
import {difficulties} from '../src/difficulty.js'
import {selectCourse,features,available} from '../src/features.js'
import {shortcuts,jumps,LENGTH,LAPS} from '../src/track.js'
import {targets} from '../src/items.js'
import {profile} from '../src/profile.js'

const dt=1/120
afterEach(()=>selectCourse('coast'))

function raceAt(level){
  const race=new Race()
  race.difficulty=level
  race.reset()
  race.mode='race'
  return race
}

test('the garage remembers difficulty across all three tracks without mixing their records',()=>{
  const data=new Map()
  const store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  const prefs=profile(store)
  assert.equal(prefs.difficulty,0)
  const ids=['coast','night','ridge']
  for(const [i,id] of ids.entries()){
    selectCourse(id)
    assert.equal(prefs.records.time,undefined)
    prefs.records.time=200+i
    prefs.saveRecords()
    prefs.difficulty=i
    prefs.saveGarage()
    assert.equal(profile(store).difficulty,i)
  }
  const saved=profile(store)
  for(const [i,id] of ids.entries()){
    selectCourse(id)
    assert.equal(saved.records.time,200+i)
    assert.equal(saved.difficulty,2)
  }
  for(const difficulty of [-1,3,1.5,'1',null])
    assert.equal(profile({getItem:()=>JSON.stringify({difficulty})}).difficulty,0)
})

test('rookie keeps the original grid and launch, restarts preserve the selected challenge',()=>{
  const race=new Race()
  assert.equal(race.difficulty,0)
  assert.deepEqual(grid(),grid(-1))
  const start=grid()
  race.mode='race'
  for(let i=0;i<120;i++)race.step(dt,{})
  for(const [i,b] of race.bots.entries()){
    assert.equal(b.cruise,49+i*3.85)
    assert.ok(Math.abs(b.speed-(7.4+.34*i))<1e-8)
  }
  for(const level of [1,2,0]){
    race.difficulty=level
    race.reset()
    race.reset()
    assert.equal(race.difficulty,level)
    assert.equal(race.player.spec,raceAt(0).player.spec)
    for(const [i,b] of race.bots.entries()){
      const original=start[i]
      assert.equal(b.skill,difficulties[level])
      assert.equal(b.spec,original.spec)
      assert.deepEqual([b.d,b.x,b.nitro],[original.d,original.x,original.nitro])
      assert.ok(b.cruise>=original.cruise&&b.cruise<=b.spec.top)
    }
  }
})

test('skilled drivers anticipate a closing gap and only gain nitro on a live pickup',()=>{
  for(const level of [0,1,2]){
    const r=raceAt(level),p=r.player,b=r.bots[0]
    r.drivers=[p,b]
    r.bots=[b]
    Object.assign(b,{d:0,x:0,speed:52,nitro:0})
    Object.assign(p,{d:20,x:-.5,speed:30})
    driveRivals(r,dt)
    assert.ok(level?b.lat>0:b.lat<0)
  }
  const station=features.find(f=>f.kind==='nitro')
  for(const live of [false,true]){
    const r=raceAt(2),b=r.bots[0]
    r.drivers=[r.player,b]
    r.bots=[b]
    Object.assign(b,{d:station.d-80,x:0,speed:50,nitro:0})
    if(!live)r.readyAt[station.index]=10
    for(let i=0;i<240&&b.d<station.d;i++)r.step(dt,{})
    assert.ok(b.d>=station.d)
    assert.equal(available(r,station),false)
    assert.ok(live?b.nitro>.9:b.nitro===0)
  }
})

test('both ridge gates reward actual lane choices and separate local attacks',()=>{
  selectCourse('ridge')
  assert.equal(shortcuts.length,2)
  for(const fork of shortcuts){
    for(const level of [0,1,2]){
      let taken=0
      for(let i=0;i<5;i++){
        const race=raceAt(level),bot=race.bots[i]
        race.drivers=[race.player,bot]
        race.bots=[bot]
        Object.assign(bot,{d:fork.start-95,x:0,speed:50})
        // Count the road actually driven after the island. The driver
        // can still cross the mouth freely on either side of the seam.
        for(let n=0;n<600&&bot.d<fork.start+60;n++)race.step(dt,{})
        assert.ok(bot.d>=fork.start+60)
        if(bot.cut)taken++
      }
      assert.equal(taken,[1,2,4][level])
    }
    const race=raceAt(2),p=race.player,b=race.bots[0]
    Object.assign(p,{d:(fork.start+fork.end)/2,cut:true,item:'wave'})
    Object.assign(b,{d:p.d+5,x:p.x})
    assert.deepEqual(targets(race,p),[])
    p.item='pulse'
    assert.equal(targets(race,p)[0].car,b)
  }
})

test('rivals may boost over each ramp but regain steering only after landing',()=>{
  selectCourse('ridge')
  for(const lip of jumps){
    const race=raceAt(2),b=race.bots[0]
    race.drivers=[race.player,b]
    race.bots=[b]
    Object.assign(b,{d:lip-.1,x:0,speed:55,nitro:.6})
    race.step(dt,{})
    assert.ok(b.lift>0)
    const {speed,heading,nitro}=b
    for(let i=0;i<240&&b.lift;i++){
      race.step(dt,{})
      assert.equal(b.heading,heading)
      assert.ok(b.nitro<nitro)
      assert.ok(b.boost&&!b.pad&&b.speed>speed)
    }
    assert.equal(b.lift,0)
    assert.ok(b.d>lip+40)
  }
})

test('the five-car field improves its two-lap mean at each level under the same conditions',()=>{
  const means=[]
  for(const level of [0,1,2]){
    const r=raceAt(level)
    for(let i=0;i<120*300&&r.bots.some(b=>!b.finish);i++)r.step(dt,{})
    assert.ok(r.bots.every(b=>b.finish&&b.d>=LENGTH*LAPS))
    means.push(r.bots.reduce((total,b)=>total+b.finish,0)/r.bots.length)
  }
  assert.ok(means[0]>means[1]+3&&means[1]>means[2]+3,means.join(', '))
})
