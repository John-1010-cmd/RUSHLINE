import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Group,MeshBasicMaterial,Vector3} from 'three'
import {coachwork,contour} from '../src/coachwork.js'
import {gtCabin} from '../src/gt-cabin.js'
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

test('GT roof and both windscreens share the full edge and a smooth tangent at each join',()=>{
  const glass=new MeshBasicMaterial(),paint=new MeshBasicMaterial()
  const cabin=new Group()
  gtCabin(cabin,{glass,paint},{line(){}})
  const point=new Vector3()
  // Follow the panels crossing the centreline in order from nose to tail.
  const panels=cabin.children.filter(m=>{
    m.geometry.computeBoundingBox()
    const {min,max}=m.geometry.boundingBox
    return min.x<0&&max.x>0
  }).sort((a,b)=>a.geometry.boundingBox.min.z-b.geometry.boundingBox.min.z)
  assert.equal(panels.length,3)
  assert.ok(panels[0].material===glass&&panels[1].material===paint&&panels[2].material===glass)
  const edge=(mesh,end)=>{
    const {position,normal}=mesh.geometry.attributes
    const result=[]
    for(let i=0;i<position.count;i++){
      if(position.getZ(i)!==mesh.geometry.boundingBox[end].z)continue
      result.push({p:point.fromBufferAttribute(position,i).clone(),n:point.fromBufferAttribute(normal,i).clone()})
    }
    return result
  }
  for(let i=1;i<panels.length;i++){
    const before=edge(panels[i-1],'max'),after=edge(panels[i],'min')
    assert.ok(before.length>=5)
    assert.equal(before.length,after.length)
    before.forEach(({p,n},j)=>{
      assert.ok(p.distanceTo(after[j].p)<1e-6)
      assert.ok(n.angleTo(after[j].n)<.07)
    })
  }
})

test('longer chassis match handling wheelbases and maintain clearance at both wheel arches',()=>{
  for(const spec of cars){
    const {form}=coachwork(spec.id,spec.scale)
    const [sx,,sz]=spec.scale
    const front=form(.894,.396,-1.397,new Vector3())
    const rear=form(.931,.396,1.376,new Vector3())
    assert.ok(Math.abs((rear.z-front.z)*sz-spec.wheelbase)<1e-6)
    for(const centre of [-1.397,1.376]){
      for(const sign of [-1,1]){
        const rim=form(1.035,.392,centre+sign*.45,new Vector3())
        const clearance=Math.abs((rim.z-centre)*sz)-spec.radius
        assert.ok(clearance>.015&&clearance<.1,spec.id+' '+clearance)
        assert.ok(rim.x*sx>spec.halfWidth*.94)
      }
    }
  }
})
