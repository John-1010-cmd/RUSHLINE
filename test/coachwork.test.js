import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Vector3} from 'three'
import {coachwork,contour} from '../src/coachwork.js'
import {cars} from '../src/garage.js'

// The common diagonal must keep the same vertices whichever third corner
// the adjacent panel has. Otherwise a bent door can reveal pinholes.
function panel(a,b,c){
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute([...a,...b,...c],3))
  geo.setAttribute('uv',new Float32BufferAttribute([0,0,1,1,0,1],2))
  geo.computeVertexNormals()
  return contour(geo,.156)
}

test('asymmetric panels agree on every point along a curved seam',()=>{
  const a=[1,.25,-.75],b=[1,.875,.5]
  const panels=[panel(a,b,[1,.995,-.87]),panel(b,a,[1,.1,.644])]
  const seams=panels.map(geo=>{
    const {position,normal,uv}=geo.attributes
    const points=new Set()
    for(let i=0;i<position.count;i++){
      const y=position.getY(i),z=position.getZ(i)
      if(2*(y-.25)===z+.75)points.add(z)
      assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1)
    }
    assert.equal(normal.count,position.count)
    return points
  })
  assert.ok(seams[0].size>=10)
  assert.deepEqual(seams[0],seams[1])
  for(const geo of panels){
    coachwork('gt').bend(geo)
    const {position,normal}=geo.attributes
    assert.ok(position.array.every(Number.isFinite))
    for(let i=0;i<normal.count;i++){
      assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5)
    }
  }
})

test('all four bodies have distinct and mirror-symmetric roof, waist and fender profiles',()=>{
  const samples=[[.58,1.48,.12],[.974,.51,0],[1.064,.911,1.4],[.8,.62,-2.29]]
  for(const [x,y,z] of samples){
    const profiles=cars.map(({id})=>{
      const {form}=coachwork(id)
      const right=form(x,y,z,new Vector3())
      const left=form(-x,y,z,new Vector3())
      assert.ok(right.x>0&&right.y>0)
      assert.deepEqual([-left.x,left.y,left.z],right.toArray())
      return right.toArray().join(',')
    })
    assert.equal(new Set(profiles).size,4)
  }
})
