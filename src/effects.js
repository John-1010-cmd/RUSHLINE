import * as T from 'three'
import { V, unlit, mesh } from './geometry.js'
import { at, sample, clamp, trackGap, routeScale } from './track.js'
import { kinds } from './features.js'
import { makeItemEffects } from './item-effects.js'

// Join the last two contact patches on each rear tyre, using a fixed-size ring buffer.
function makeTracks(scene){
  const capacity=180
  const positions=new T.BufferAttribute(new Float32Array(capacity*18),3)
  positions.setUsage(T.DynamicDrawUsage)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',positions)
  geometry.setDrawRange(0,0)
  const trail=mesh(scene,geometry,unlit(0x0c1421,{transparent:true,opacity:.46,
    depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}))
  trail.frustumCulled=false
  let previous=null,cursor=0
  return (race,braking)=>{
    const p=race.player,hit=race.impact
    if(race.mode==='menu'||race.mode==='countdown'){
      geometry.setDrawRange(0,0)
      cursor=0;previous=null
      return
    }
    const skid=hit && !hit.saved && hit.power>.4 && race.time-hit.time<.21
    if(race.mode!=='race'||p.lift>0||p.speed<10||!(p.drift||braking||skid)){
      previous=null
      return
    }
    if(previous && p.d-previous.d<.47)return
    const sin=Math.sin(p.heading),cos=Math.cos(p.heading)
    const half=p.spec.wheelbase*.5
    const next={d:p.d,edges:[]}
    for(const s of [-1,1]){
      const center=s*p.spec.halfWidth*.866
      const road=sample(p.d-(half*cos+center*sin)/routeScale(p.d,p.cut),p.cut)
      const x=p.x-half*sin+center*cos
      const edge=[at(road,x-.121,.049),at(road,x+.121,.049)]
      if(previous && p.d-previous.d<12){
        const [a,b]=previous.edges[next.edges.length]
        const vertices=[a,b,edge[1],edge[1],edge[0],a]
        const offset=(cursor++%capacity)*6
        vertices.forEach((v,i)=>positions.setXYZ(offset+i,v.x,v.y,v.z))
      }
      next.edges.push(edge)
    }
    previous=next
    positions.needsUpdate=true
    geometry.setDrawRange(0,Math.min(cursor,capacity)*6)
  }
}

// Reuse one lightweight instanced mesh for hot metal, shield fragments and pickups.
export function makeEffects(scene){
  const tracks=makeTracks(scene)
  const items=makeItemEffects(scene)
  const count=96
  const sprite=new T.InstancedMesh(new T.BoxGeometry(.032,.032,1),
    unlit(0xffffff,{transparent:true,opacity:.94,depthWrite:false}),count)
  sprite.frustumCulled=false
  sprite.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(sprite)
  const pieces=Array.from({length:count},()=>({origin:V(),velocity:V(),tint:new T.Color(),life:0}))
  const dummy=new T.Object3D(),forward=V(0,0,1),direction=V()
  let lastHit=null,lastPrize=null,cursor=0,friction=0
  const rivalHits=new Map()
  const aura=mesh(scene,new T.SphereGeometry(1,24,14),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying float edge; void main(){ vec4 v=modelViewMatrix*vec4(position,1.);edge=1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}',
      fragmentShader:'varying float edge;void main(){gl_FragColor=vec4(.644,.358,1.,.014+.59*pow(edge,2.7));}',
    }))
  let density=1
  function burst(p,amount,x,d,color,spread){
    amount=Math.round(amount*density)
    const q=sample(d,p.cut)
    for(let i=0;i<amount;i++){
      const o=pieces[cursor++%count]
      const angle=Math.random()*Math.PI*2
      const dx=spread?Math.sin(angle)*1.23:0
      o.origin.copy(at(q,x+dx,(p.lift||0)+(spread?.65:.45),spread?Math.cos(angle)*1.9:0))
      const side=(spread?dx:Math.random()-.5)*(2+Math.random()*9)
      const speed=p.speed*(.33+Math.random()*.55)-Math.random()*11
      o.velocity.set(q.tx*speed-q.tz*side,Math.random()*(spread?4:8.7)+q.slope*speed,q.tz*speed+q.tx*side)
      o.tint.set(i%4===0?0xfffbe1:color||[0xff6c17,0xffe758,0xff9c21][i%3])
      o.life=o.max=.16+Math.random()*.29
      o.width=spread?1.8:1.34
    }
  }
  return (race,dt,hero,braking,particles=1)=>{
    density=particles
    tracks(race,braking)
    items(race)
    const p=race.player,hit=race.impact,prize=race.pickup
    if(race.mode==='menu'||race.mode==='countdown'){
      sprite.count=0;aura.visible=false;lastHit=lastPrize=null
      rivalHits.clear()
      for(const piece of pieces)piece.life=0
      return
    }
    if(hit && hit!==lastHit){
      lastHit=hit
      burst(p,Math.round(14+hit.power*27),hit.x,hit.d,hit.saved?0xbf82ff:kinds[hit.kind]?.color,false)
    }
    for(const b of race.bots){
      const impact=b.impact
      if(!impact||rivalHits.get(b.id)===impact)continue
      rivalHits.set(b.id,impact)
      if(b.finish||Math.abs(trackGap(p.d,b.d))>75)continue
      // One burst per computer-car contact. Player impacts already have sparks.
      if(!kinds[impact.kind]&&impact.source<b.id)continue
      burst(b,14,impact.x,impact.d,impact.saved?0xbf82ff:kinds[impact.kind]?.color,false)
    }
    if(prize && prize!==lastPrize){
      lastPrize=prize
      burst(p,24,p.x,p.d,kinds[prize.kind].color,true)
    }
    friction+=dt
    if(p.scrape && friction>.04 && p.speed>8){
      burst(p,7,p.x+Math.sign(p.x)*1.14,p.d-.36,0,false)
      friction=0
    }
    aura.visible=p.shield
    if(p.shield){
      aura.position.copy(hero.root.position)
      aura.position.y+=.51
      aura.quaternion.copy(hero.root.quaternion)
      aura.scale.set(p.spec.halfWidth*1.37,1.37,p.spec.halfLength*1.26)
    }
    let i=0
    for(const piece of pieces){
      if(piece.life<=0)continue
      const age=piece.max-piece.life+.025
      const t=clamp(piece.life/piece.max,.02,1)
      dummy.position.copy(piece.origin).addScaledVector(piece.velocity,age)
      dummy.position.y-=9.8*age*age
      direction.copy(piece.velocity);direction.y-=19.6*age
      dummy.quaternion.setFromUnitVectors(forward,direction.normalize())
      dummy.scale.set(t*piece.width,t*piece.width,t*(.18+Math.abs(piece.velocity.y)*.063))
      dummy.updateMatrix()
      sprite.setMatrixAt(i,dummy.matrix);sprite.setColorAt(i++,piece.tint)
      piece.life-=dt
    }
    sprite.count=i
    if(i){sprite.instanceMatrix.needsUpdate=true;sprite.instanceColor.needsUpdate=true}
  }
}
