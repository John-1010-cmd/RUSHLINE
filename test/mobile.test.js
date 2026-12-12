import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bindTouch,driveInput,slideControl} from '../src/touch.js'
import {profile} from '../src/profile.js'
import {adaptiveScale,pixelRatio,qualityLevels} from '../src/quality.js'
import {Race} from '../src/race.js'
import {landscapeGuard} from '../src/landscape.js'

const pressed=state=>Object.keys(state).filter(key=>state[key]).sort()
const fingers=(...names)=>new Map(names.map((first,i)=>[i,{first,current:first}]))
const read=(touch,automatic=true,keys=new Map())=>pressed(driveInput(keys,touch,automatic))

test('auto throttle yields to the brake, then resumes while steering',()=>{
  const touch=fingers('left','boost')
  assert.deepEqual(read(touch),['boost','gas','left'])
  touch.set(2,{first:'brake',current:'brake'})
  assert.deepEqual(read(touch),['brake','drift','left'])
  touch.delete(2)
  assert.deepEqual(read(touch),['boost','gas','left'])
  touch.clear()
  assert.deepEqual(read(touch),['gas'])
  assert.deepEqual(read(touch,false),[])
})

test('two thumbs can slide independently, leave their zones and re-enter',()=>{
  const touch=fingers('left','brake')
  const move=(id,next)=>{
    const point=touch.get(id)
    point.current=slideControl(point.first,next)
  }
  assert.deepEqual(read(touch),['brake','drift','left'])
  move(0,'right');move(1,'boost')
  assert.deepEqual(read(touch),['boost','gas','right'])
  move(0,'brake');move(1,'left')
  assert.deepEqual(read(touch),['gas'])
  move(0,undefined);move(1,'brake')
  assert.deepEqual(read(touch),['brake'])
  move(0,'right');touch.delete(1)
  assert.deepEqual(read(touch),['gas','right'])
})

test('a manual throttle slide keeps the gas for boost and releases it when braking',()=>{
  const touch=fingers('gas')
  const slide=next=>{
    touch.get(0).current=slideControl('gas',next)
    return read(touch,false)
  }
  assert.deepEqual(slide('drift'),[])
  assert.deepEqual(slide('boost'),['boost','gas'])
  assert.deepEqual(slide('brake'),['brake'])
  assert.deepEqual(slide(null),[])
  assert.deepEqual(read(fingers('brake'),false),['brake'])
  assert.equal(slideControl('brake','gas'),null)
  assert.deepEqual(read(fingers('left'),false,new Map([['KeyW','gas']])),['gas','left'])
})

test('captured touches release one at a time on cancel, capture loss or lift',t=>{
  const pad=new EventTarget(),touch=new Map(),captured=[]
  pad.setPointerCapture=id=>captured.push(id)
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={getElementById:()=>pad}
  let enabled=true,output
  bindTouch(touch,()=>{output=read(touch,false)},()=>enabled)
  const send=(kind,pointerId,drive)=>{
    pad.closest=()=>({dataset:{drive}})
    pad.dispatchEvent(Object.assign(new Event(kind,{cancelable:true}),{pointerId,button:0}))
  }
  send('pointerdown',1,'left');send('pointerdown',2,'brake')
  assert.deepEqual(output,['brake','drift','left'])
  send('pointercancel',1);assert.deepEqual(output,['brake'])
  send('lostpointercapture',2);assert.deepEqual(output,[])
  send('pointerdown',3,'boost');send('pointerup',3)
  enabled=false;send('pointerdown',4,'gas')
  assert.deepEqual(output,[])
  assert.deepEqual(captured,[1,2,3])
})

test('the landscape gate waits for rotation, interrupts once and cannot be dismissed in portrait',async t=>{
  const portrait=Object.assign(new EventTarget(),{matches:true})
  const prompt=Object.assign(new EventTarget(),{
    open:false,
    showModal(){this.open=true},
    close(){this.open=false;this.dispatchEvent(new Event('close'))},
  })
  const hint={}
  const globals={window:new EventTarget(),matchMedia:()=>portrait,
    document:{body:{dataset:{mode:'menu'}},getElementById:id=>id==='landscape'?prompt:hint}}
  for(const [key,value] of Object.entries(globals)){
    const old=globalThis[key]
    t.after(()=>{if(old)globalThis[key]=old;else delete globalThis[key]})
    globalThis[key]=value
  }
  const guard=landscapeGuard()
  let ready=false,stops=0
  const loading=guard.wait().then(()=>{ready=true})
  guard.interrupt=()=>{stops++;document.body.dataset.mode='paused'}
  await Promise.resolve()
  assert.ok(prompt.open&&guard.blocked&&!ready)
  assert.equal(prompt.dispatchEvent(new Event('cancel',{cancelable:true})),false)
  portrait.matches=false
  window.dispatchEvent(new Event('resize'))
  await loading
  assert.ok(ready&&!prompt.open&&!guard.blocked)
  portrait.matches=true
  portrait.dispatchEvent(new Event('change'));window.dispatchEvent(new Event('resize'))
  assert.equal(stops,1)
  assert.match(hint.textContent,/暂停/)
})

test('a resume countdown freezes all six drivers, lap time and pickup deadlines',()=>{
  const race=new Race(),input={gas:true}
  race.mode='race'
  for(let i=0;i<240;i++)race.step(1/120,input)
  race.readyAt[0]=race.time+1
  const snapshot=()=>[race.time,race.lapStart,race.readyAt[0]-race.time,...race.drivers.map(p=>p.d)]
  const before=snapshot()
  race.mode='paused'
  race.step(1,input)
  race.countdown()
  assert.equal(race.count,3)
  for(let i=0;i<359;i++)race.step(1/120,input)
  assert.equal(race.mode,'countdown')
  assert.deepEqual(snapshot(),before)
  for(let i=0;i<4;i++)race.step(1/120,input)
  assert.equal(race.mode,'race')
  assert.ok(race.time>before[0]&&race.player.d>before[3])
})

test('legacy garage saves gain safe driving defaults and retain both settings and customization',()=>{
  const values=new Map([['rushline:garage:1',JSON.stringify({model:2,ghost:false,garage:[{wheel:2}]})]])
  const store={getItem:key=>values.get(key),setItem:(key,v)=>values.set(key,v)}
  const first=profile(store)
  assert.deepEqual(first.settings,{throttle:'auto',quality:'balanced',camera:'steady',volume:100,muted:false,musicVolume:55,musicMuted:false})
  Object.assign(first.settings,{throttle:'manual',quality:'low',camera:'dynamic',volume:35,muted:true,musicVolume:40,musicMuted:true})
  first.saveGarage()
  const restored=profile(store)
  assert.deepEqual(restored.settings,first.settings)
  assert.equal(restored.model,2)
  assert.equal(restored.ghost,false)
  assert.equal(restored.garage[0].wheel,2)
  for(const invalid of [null,{volume:123,quality:'toString',camera:'test',throttle:42,muted:'false',musicVolume:-7,musicMuted:'false'}]){
    values.set('rushline:garage:1',JSON.stringify({settings:invalid}))
    assert.deepEqual(profile(store).settings,profile().settings)
  }
})

test('quality tiers cap render pixels without applying the race scale to the showroom',()=>{
  for(const level of Object.values(qualityLevels)){
    for(const [w,h,dpr] of [[568,320,2],[844,390,3],[1366,1024,2],[3840,2160,1]]){
      const scale=pixelRatio(level,false,w,h,dpr,1)
      assert.ok(scale<=dpr&&scale<=level.dpr&&scale**2*w*h<=level.pixels+.01)
      assert.equal(pixelRatio(level,false,w,h,dpr,.7),scale*.7)
      const studio=pixelRatio(level,true,w,h,dpr,.6)
      assert.equal(pixelRatio(level,true,w,h,dpr,1),studio)
      assert.ok(studio**2*w*h<=level.studio+.01)
    }
    const target=level.fps
    assert.ok(adaptiveScale(1,15,target)<1)
    assert.equal(adaptiveScale(.6,4,target),.6)
    assert.equal(adaptiveScale(.8,target*.75,target),.8)
    assert.ok(adaptiveScale(.8,target,target)>.8)
    assert.equal(adaptiveScale(1,target,target),1)
  }
})
