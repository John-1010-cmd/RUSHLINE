import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {cars} from '../src/garage.js'
import {coachwork} from '../src/coachwork.js'
import {exhaustJets} from '../src/exhaust.js'

test('all jets follow the individual tailpipes through body deformation, pitch and roll',()=>{
  const mouths={
    gt:[[.616,.780],.285,2.365],rally:[[.762],.296,2.418],
    nova:[[.748],.573,2.358],v8:[[.738],.285,2.423],
  }
  for(const spec of cars){
    const root=new Group(),body=new Group()
    root.add(body)
    root.scale.set(...spec.scale)
    const {form}=coachwork(spec.id,spec.scale)
    const jets=exhaustJets(body,spec,form)
    const [xs,y,z]=mouths[spec.id]
    body.rotation.set(.022,0,-.066)
    const pipes=[-1,1].flatMap(s=>xs.map(x=>body.localToWorld(form(s*x,y,z,new Vector3()))))
    assert.equal(jets.outlets.length,pipes.length)
    assert.equal(body.children.length,1)
    const {position}=jets.mesh.geometry.attributes
    for(const [i,pipe] of pipes.entries()){
      const anchor=jets.mesh.localToWorld(jets.outlets[i].clone())
      assert.ok(anchor.distanceTo(pipe)<.01,spec.id)
      const emitter=new Vector3().fromBufferAttribute(position,i*8)
      assert.ok(emitter.distanceTo(jets.outlets[i])<1e-6)
    }
  }
})

test('boost flames build, hold on pause, taper off and reset before another race',()=>{
  const jets=exhaustJets(new Group(),cars[0],coachwork('gt').form)
  assert.equal(jets.mesh.visible,false)
  jets.update(.1,'race',true,false,65,false)
  assert.equal(jets.intensity,1)
  assert.equal(jets.mesh.visible,true)
  const {clock,reach}=jets.mesh.material.uniforms
  const time=clock.value,full=reach.value
  jets.update(.25,'paused',false,false,0,false)
  assert.equal(clock.value,time)
  assert.equal(jets.intensity,1)
  jets.update(.06,'race',false,false,65,false)
  assert.ok(jets.intensity>0&&jets.intensity<1)
  assert.ok(reach.value<full)
  jets.update(.12,'race',false,false,65,false)
  assert.equal(jets.mesh.visible,false)
  for(const mode of ['menu','countdown']){
    jets.update(.1,'race',false,true,30,true)
    assert.ok(jets.mesh.visible&&jets.intensity>0&&jets.intensity<1)
    jets.update(0,mode,true,true,60,true)
    assert.equal(jets.intensity,0)
    assert.equal(jets.mesh.visible,false)
    assert.equal(clock.value,0)
  }
})
