import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {buildItems} from '../src/track-items.js'
import {makeEffects} from '../src/effects.js'
import {features,kinds,selectCourse} from '../src/features.js'
import {at,sample,shortcuts,jumps} from '../src/track.js'
import {makePlayer} from '../src/driving.js'
import {cars} from '../src/garage.js'

test('solid pickup icons turn continuously with readable back faces, hide and refill together with the glow',t=>{
  // Only texture generation requires canvas. Exercise the actual Three meshes.
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  t.after(()=>{delete globalThis.document})
  const scene=new Group(),draw=buildItems(scene)
  const race={player:{d:0},mode:'race',readyAt:new Float64Array(features.length),time:3}
  for(const kind of ['shield','grip','wave','pulse']){
    const f=features.find(f=>f.kind===kind)
    const group=scene.children[f.index]
    race.player.d=f.d-12
    draw(race,0)
    assert.equal(group.visible,true)
    const [icon,,,halo]=group.children
    const {position,normal,uv}=icon.geometry.attributes
    const faces=new Set()
    for(let i=0;i<normal.count;i++){
      const z=normal.getZ(i)
      if(Math.abs(z)<.5)continue
      faces.add(Math.sign(z))
      assert.ok(Math.abs(uv.getX(i)-.5-position.getX(i)*z/2.48)<1e-6)
      assert.ok(Math.abs(uv.getY(i)-.5-position.getY(i)/2.48)<1e-6)
    }
    assert.equal(faces.size,2)
    const angle=icon.rotation.y,glow=halo.rotation.y
    for(let i=1;i<=40;i++){
      const last=icon.rotation.y
      draw(race,i/10)
      assert.ok(icon.rotation.y>last)
      const sibling=features.find(s=>s!==f&&s.d===f.d)
      const other=scene.children[sibling.index].children
      assert.equal(other[0].rotation.y,icon.rotation.y)
      assert.equal(other[3].rotation.y,halo.rotation.y)
    }
    assert.ok(icon.rotation.y-angle>2*Math.PI)
    assert.ok(halo.rotation.y!==glow&&halo.material.opacity<.5)
    race.readyAt[f.index]=race.time+kinds[kind].respawn
    draw(race,4)
    assert.equal(group.visible,false)
    race.time=race.readyAt[f.index]
    draw(race,5)
    assert.equal(group.visible,true)
  }
  race.mode='menu'
  draw(race,6)
  assert.ok(scene.children.every(group=>!group.visible))
})

test('skid marks stay on the shortcut and stop in mid-air, item effects follow the jump',t=>{
  selectCourse('ridge')
  t.after(()=>selectCourse('coast'))
  const scene=new Group(),draw=makeEffects(scene),p=makePlayer(cars[0])
  Object.assign(p,{d:shortcuts[0].start+165,x:0,speed:55,cut:true,drift:true})
  const race={mode:'race',time:5,bots:[],drivers:[p],player:p}
  draw(race,.016,{},false)
  p.d+=2
  draw(race,.016,{},false)
  const [tracks,rings]=scene.children
  assert.equal(tracks.geometry.drawRange.count,12)
  const frame=sample(p.d-2,true)
  const expected=at(frame,-p.spec.halfWidth*.866-.121,.049,-p.spec.wheelbase*.5)
  const tyre=new Vector3().fromBufferAttribute(tracks.geometry.attributes.position,0)
  assert.ok(tyre.distanceTo(expected)<.08)
  Object.assign(p,{d:jumps[0]+42,lift:2.7,cut:false,action:{kind:'wave',time:5}})
  draw(race,.016,{},false)
  p.d+=2
  draw(race,.016,{},false)
  assert.equal(tracks.geometry.drawRange.count,12)
  const instance=new Matrix4()
  assert.ok(rings.count>0)
  rings.getMatrixAt(0,instance)
  assert.ok(new Vector3().setFromMatrixPosition(instance).y>sample(p.d).y+p.lift)
})
