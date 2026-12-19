import * as T from 'three'
import {at,sample,trackGap,clamp} from './track.js'
import {mesh,unlit} from './geometry.js'
import {cars} from './garage.js'
import {kinds} from './features.js'
import {poseWheels,wheelMount} from './wheel-motion.js'

export function makeGhost(scene,bots){
  const bodies=new Map()
  let active
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:true,
    uniforms:{fade:{value:0}},
    vertexShader:`
      varying float edge;
      varying float h;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));
        h=(modelMatrix*vec4(position,1.)).y;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform float fade;
      varying float edge;
      varying float h;
      void main(){
        float shine=pow(max(0.,edge),2.);
        float lines=smoothstep(.8,.94,sin(h*92.));
        gl_FragColor=vec4(mix(vec3(.02,.69,1.),vec3(.71,1.,1.),shine),fade*(.23+.52*shine+.14*lines));
      }`
  })
  function build(model){
    const source=bots.find(b=>b.spec===model)
    const root=new T.Group()
    root.scale.copy(source.root.scale)
    const body=source.body.clone()
    body.rotation.set(0,0,0)
    root.add(body)
    const rims=source.rims.map(({n,hub,wheel})=>{
      const rim=wheelMount(root,model,n,hub.position.z)
      rim.wheel=wheel.clone()
      rim.steer.add(rim.wheel)
      return rim
    })
    root.traverse(m=>{
      m.visible=true
      if(!m.isMesh)return
      m.visible=!m.material.map&&!m.userData.exhaust
      m.castShadow=m.receiveShadow=false
      m.material=material
      m.renderOrder=4
    })
    scene.add(root)
    const car={root,rims,spec:model}
    bodies.set(model,car)
    return car
  }
  return race=>{
    if(active)active.root.visible=false
    const ghost=race.ghost
    if(!ghost||ghost.finished||!race.ghostEnabled||race.mode==='menu'||race.mode==='finish')return
    const d=trackGap(race.player.d,ghost.d)
    if(d< -7||d>145)return
    const alpha=clamp((Math.hypot(d,ghost.x-race.player.x)-1.7)/3,0,1)
    if(!alpha)return
    const model=cars[ghost.model]
    active=bodies.get(model)||build(model)
    active.root.visible=true
    material.uniforms.fade.value=alpha*clamp((145-d)/48,0,1)
    const q=sample(ghost.d,ghost.cut)
    active.root.position.copy(at(q,ghost.x,.088+(ghost.lift||0)))
    active.root.rotation.set(Math.atan(q.slope)+(ghost.tilt||0),q.yaw-ghost.heading,0,'YXZ')
    poseWheels(active,ghost.wheel,ghost.d)
  }
}

export function rivalEffects(car){
  const aura=mesh(car.root,new T.SphereGeometry(1,16,10),unlit(0xae76ff,{
    transparent:true,opacity:.155,depthWrite:false}),0,.69)
  aura.scale.set(1.4,1.29,2.73)
  const ring=mesh(car.root,new T.RingGeometry(1.14,1.23,32),
    unlit(0xffffff,{transparent:true,opacity:.83,depthWrite:false,side:T.DoubleSide}),0,.063,0)
  ring.scale.y=2.03
  ring.rotation.x=-Math.PI/2
  return (race,b,dist)=>{
    const pulse=b.pickup&&race.time-b.pickup.time<.55
    const saved=!!b.impact?.saved&&race.time-b.impact.time<.35
    aura.visible=dist<75&&(b.shield||saved)
    aura.material.opacity=saved?.38:.16
    ring.visible=dist<83 && !!(pulse||b.gripTime>0||b.shield)
    if(ring.visible)ring.material.color.set(kinds[pulse?b.pickup.kind:b.gripTime?'grip':'shield'].color)
  }
}
