import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,MeshBasicMaterial,Vector3} from 'three'
import {cars} from '../src/garage.js'
import {coachwork} from '../src/coachwork.js'
import {headLights} from '../src/headlights.js'
import {tailLights} from '../src/taillights.js'

const palette=keys=>Object.fromEntries(keys.map(key=>[key,new MeshBasicMaterial()]))
const materials={
  ...palette(['paint','trim','black','chrome']),
  finish:palette(['bright','projector','lens','housing','silver','amber','grid','frontGlow','rearGlow','amberGlow']),
  lights:palette(['red','ruby','white','pink']),
}

// Check the actual emitters, excluding decorative bezels and glow planes.
// A missing brake material or a flipped bank can look fine in a static mesh.
function bounds(build,spec,simple,emitters){
  const g=new Group()
  g.userData.simple=simple
  build(g,spec,materials)
  const {form}=coachwork(spec.id,spec.scale)
  const area=new Box3(),p=new Vector3()
  for(const part of g.children){
    if(!emitters.includes(part.material))continue
    part.updateMatrix()
    const points=part.geometry.attributes.position
    for(let i=0;i<points.count;i++){
      p.fromBufferAttribute(points,i).applyMatrix4(part.matrix)
      form(p.x,p.y,p.z,p)
      area.expandByPoint(p)
    }
  }
  assert.ok(!area.isEmpty(),spec.id+' missing light source')
  assert.ok(Math.abs(area.min.x+area.max.x)<.005,spec.id+' asymmetric light banks')
  return area
}

test('both headlamp banks span the nose in the showroom and on nearby opponents',()=>{
  const {bright,amber}=materials.finish
  for(const spec of cars)for(const simple of [false,true]){
    const {min,max}=bounds(headLights,spec,simple,[bright,amber,materials.lights.white])
    assert.ok(max.z< -1.94&&min.z> -2.5,spec.id)
    assert.ok(max.x>.815&&min.y>.43&&max.y<.92,spec.id)
  }
})

test('brake lights stay above the diffuser and retain their span at racing detail',()=>{
  for(const spec of cars){
    const pair=[false,true].map(simple=>bounds(tailLights,spec,simple,[materials.lights.red]))
    for(const {min,max} of pair){
      assert.ok(min.z>2&&max.z<2.46&&max.x>.86,spec.id)
      assert.ok(min.y>.62&&max.y<1.09&&max.y-min.y>.14,spec.id)
    }
    assert.ok(Math.abs(pair[0].max.x-pair[1].max.x)<.08,spec.id)
  }
})
