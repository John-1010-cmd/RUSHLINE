import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as touch from '../src/touch.js'
import {bindFullscreen} from '../src/landscape.js'
import {drive,makePlayer} from '../src/driving.js'
import {cars} from '../src/garage.js'

test('browser zoom is cancelled across controls, with ordinary taps and dialog scrolling preserved',()=>{
  const surface=new EventTarget()
  let driveKey=false
  surface.closest=selector=>selector==='[data-drive]'&&driveKey
  touch.bindPageGestures(surface)
  function cancelled(type,count=1){
    const e=Object.assign(new Event(type,{cancelable:true}),{touches:Array(count).fill({})})
    return !surface.dispatchEvent(e)
  }
  for(const type of ['gesturestart','gesturechange','gestureend','touchstart','touchmove']){
    assert.ok(cancelled(type,2),type)
  }
  for(const type of ['touchstart','touchmove','touchend'])assert.ok(!cancelled(type))
  driveKey=true
  for(const type of ['touchstart','touchmove','touchend','dblclick'])assert.ok(cancelled(type))
})

test('the touch brake enters a drift only while steering at speed and cuts nitro',()=>{
  const fingerInput=(...buttons)=>touch.driveInput(new Map(),buttons.map(first=>({first,current:first})),true)
  const p=makePlayer(cars[0])
  p.speed=40
  const brake=fingerInput('brake','left','boost')
  for(let i=0;i<12;i++)drive(p,brake,1/120)
  assert.ok(p.speed<40&&p.drift&&!p.boost)
  drive(p,fingerInput('brake'),1/120)
  assert.equal(p.drift,false)
  p.speed=8
  drive(p,brake,1/120)
  assert.equal(p.drift,false)
  const keyboard=touch.driveInput(new Map([['KeyS','brake'],['KeyA','left']]),new Map(),false)
  assert.equal(keyboard.drift,false)
  assert.ok(touch.driveInput(new Map([['Space','drift']]),new Map(),false).drift)
})

test('the steering gap is neutral even while the other thumb holds nitro',()=>{
  const turn={first:'left',current:'left'},boost={first:'boost',current:'boost'}
  const input=()=>touch.driveInput(new Map(),[turn,boost],true)
  assert.ok(input().left&&input().boost)
  turn.current=touch.slideControl(turn.first,undefined)
  assert.ok(!input().left&&!input().right&&input().boost)
  turn.current=touch.slideControl(turn.first,'right')
  assert.ok(input().right&&input().boost)
})

function fullscreenFixture(t){
  const old=globalThis.document
  const doc=globalThis.document=Object.assign(new EventTarget(),{documentElement:{},fullscreenEnabled:false})
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  const button={hidden:false,blur(){}}
  let guides=0,icon
  bindFullscreen(button,true,(_,name)=>{icon=name},()=>guides++)
  return {button,doc,get guides(){return guides},get icon(){return icon}}
}
test('unsupported fullscreen keeps an actionable button and shows a guide',async t=>{
  const f=fullscreenFixture(t)
  assert.ok(!f.button.hidden)
  await f.button.onclick()
  assert.equal(f.guides,1)
})
test('denied fullscreen can be tried again and WebKit entry and exit update the icon',async t=>{
  const f=fullscreenFixture(t)
  f.doc.fullscreenEnabled=true
  f.doc.documentElement.requestFullscreen=async()=>{throw Error('denied')}
  await f.button.onclick()
  assert.equal(f.guides,1)
  assert.ok(!f.button.hidden)
  delete f.doc.documentElement.requestFullscreen
  f.doc.documentElement.webkitRequestFullscreen=()=>{
    f.doc.webkitFullscreenElement=f.doc.documentElement
    f.doc.dispatchEvent(new Event('webkitfullscreenchange'))
  }
  f.doc.webkitExitFullscreen=()=>{
    f.doc.webkitFullscreenElement=null
    f.doc.dispatchEvent(new Event('webkitfullscreenchange'))
  }
  await f.button.onclick()
  assert.equal(f.icon,'shrink')
  await f.button.onclick()
  assert.equal(f.icon,'enlarge')
  assert.equal(f.guides,1)
})
