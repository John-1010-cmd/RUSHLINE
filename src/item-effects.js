import * as T from 'three'
import {at, sample, trackGap} from './track.js'
import {unlit} from './geometry.js'
import {kinds, isAttack} from './features.js'

// Render all six drivers' effects with two reusable batches, including any
// simultaneous shield saves. Trails sample the track so they also follow hills.
export function makeItemEffects(scene){
  const cursor=new T.Object3D(),tint=new T.Color()
  const batch=(geometry,capacity)=>{
    const obj=new T.InstancedMesh(geometry,unlit(0xffffff,{
      transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide,
    }),capacity)
    obj.frustumCulled=false
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
    obj.count=0
    scene.add(obj)
    return obj
  }
  const rings=batch(new T.RingGeometry(.944,1,64).rotateX(-Math.PI/2),6*5)
  const sparks=batch(new T.OctahedronGeometry(1),6*80)
  function stamp(obj,color){
    cursor.updateMatrix()
    obj.setMatrixAt(obj.count,cursor.matrix)
    obj.setColorAt(obj.count++,tint.set(color))
  }
  function ripple(car,age,kind){
    const q=sample(car.d,car.cut)
    cursor.rotation.set(Math.atan(q.slope)+(car.tilt||0),q.yaw,0,'YXZ')
    const wave=kind==='wave'
    const radius=wave?11:4.8
    for(let j=0;j<3;j++){
      const t=age*2-j*.145
      if(t<0||t>1)continue
      cursor.position.copy(at(q,car.x,.11+.21*(1-t)+(car.lift||0)))
      const r=1.3+radius*t
      cursor.scale.set(r,1,r)
      stamp(rings,t>.75?0xfff7e1:kinds[kind].color)
    }
  }
  function arc(a,b,age){
    const gap=trackGap(a.d,b.d)
    const n=Math.min(80,Math.max(24,Math.ceil(Math.abs(gap)*2)))
    const split=!!a.cut!==!!b.cut
    for(let i=0;i<n;i++){
      const t=(i+.5)/n
      const d=a.d+gap*t,q=sample(d,a.cut)
      const rise=Math.sin(Math.PI*t)
      const zigzag=Math.sin(t*51+age*24)*.14*rise
      const width=(1-age/.48)*(.06+.12*rise)
      const x=a.x+(b.x-a.x)*t+zigzag
      const height=1.05+rise*1.13+(a.lift||0)*(1-t)+(b.lift||0)*t
      cursor.position.copy(at(q,x,height))
      // A pursuit pulse can cross from a bypass to the longer main road.
      if(split)cursor.position.lerp(at(sample(d,b.cut),x,height),t)
      cursor.rotation.set(Math.atan(q.slope),q.yaw,age*9,'YXZ')
      cursor.scale.set(width,width,.79*Math.max(.14,Math.abs(gap)/n))
      stamp(sparks,i%4===0?0xfff4fd:kinds.pulse.color)
    }
  }
  return race=>{
    sparks.count=rings.count=0
    if(race.mode==='menu'||race.mode==='countdown')return
    for(const car of race.drivers){
      if(car.finish)continue
      const {impact,action}=car
      if(action){
        const age=race.time-action.time
        if(age<.65)ripple(car,age,action.kind)
        if(action.kind==='pulse'&&age<.48)arc(car,race.drivers[action.target],age)
      }
      if(!impact||(!impact.saved&&!isAttack(impact.kind)))continue
      const age=race.time-impact.time
      if(age>.58)continue
      const q=sample(car.d,car.cut),color=kinds[impact.saved?'shield':impact.kind].color
      for(let j=0;j<2;j++){
        const t=age/.58
        cursor.rotation.set(Math.atan(q.slope)+(car.tilt||0)+.045*Math.sin(t*8),q.yaw-car.heading,j?.21:-.21,'YXZ')
        cursor.position.copy(at(q,car.x,.38+t*1.68+(car.lift||0)))
        cursor.scale.set(1.35-t*.49,1,2.56-t*.81)
        stamp(rings,color)
      }
    }
    for(const obj of [rings,sparks]){
      if(!obj.count)continue
      obj.instanceMatrix.needsUpdate=true
      obj.instanceColor.needsUpdate=true
    }
  }
}
