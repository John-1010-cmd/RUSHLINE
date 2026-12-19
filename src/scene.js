import * as T from 'three'
import { V, canvasTexture } from './geometry.js'
import { expressway } from './expressway.js'
import { ridge } from './ridge.js'
import { poseWheels, playerWheel, rivalWheel } from './wheel-motion.js'
import { buildHorizon } from './horizon.js'
import { buildRoad } from './road.js'
import { createCars } from './car.js'
import { reflection } from './paint.js'
import { createStudio } from './studio.js'
import { Turntable } from './turntable.js'
import { sample, at, clamp, trackGap, course, routeScale, shortcuts, wrap } from './track.js'
import { buildItems } from './track-items.js'
import { makeEffects } from './effects.js'
import { makeGhost, rivalEffects } from './replay-view.js'
import { landmarks } from './landmarks.js'
import {qualityLevels,pixelRatio,adaptiveScale} from './quality.js'

function makeSmoke(scene) {
  const texture=canvasTexture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'#fff');g.addColorStop(.42,'#ffffffaa');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const pool=Array.from({length:44},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}))
    sprite.visible=false
    scene.add(sprite)
    return {sprite,life:0}
  })
  let n=0,elapsed=0
  return (dt,p,q,emit,clear,density)=>{
    elapsed+=dt
    if(emit && elapsed>.025/density){
      elapsed=0
      for(const side of [-1,1]){
        const puff=pool[n++%pool.length]
        puff.life=.65
        const offset=p.spec.wheelbase*.5
        puff.sprite.position.copy(at(q,p.x+side*.94-offset*Math.sin(p.heading),.24,-offset*Math.cos(p.heading)))
        puff.sprite.visible=true
      }
    }
    for(const puff of pool)if(puff.life>0){
      puff.life=clear?0:Math.max(0,puff.life-dt)
      const s=puff.sprite
      s.visible=puff.life>0
      s.position.y+=dt*.77
      s.material.opacity=puff.life*.61
      s.scale.setScalar(2.3-2.75*puff.life)
    }
  }
}

export function createScene(canvas,mobileQuality=null) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(49,1,.135,2200)
  const sky=new T.HemisphereLight(0xfffcfa,0xc1ccf1,1.84)
  scene.add(sky)
  scene.fog=new T.FogExp2(0xc3e1f0,.00251)

  const sun=new T.DirectionalLight(0xffefd5,2.18)
  let level=qualityLevels[mobileQuality??'high']
  sun.castShadow=level.shadow>0
  if(sun.castShadow)sun.shadow.mapSize.setScalar(level.shadow)
  sun.shadow.normalBias=.024
  sun.shadow.bias=-.00024
  Object.assign(sun.shadow.camera,{left:-33,right:33,top:33,bottom:-33,near:1,far:142})
  scene.add(sun,sun.target)
  // Only the active route is visible. Its world is built once on first use.
  const worlds=new Map()
  let active,night,canyon,preview=null
  function changeCourse(){
    night=course.id==='night'
    canyon=course.id==='ridge'
    if(active)active.group.visible=false
    if(!worlds.has(course)){
      const group=new T.Group()
      scene.add(group)
      const items=buildItems(group)
      let world
      if(night)world=expressway(group)
      else if(canyon)world=ridge(group)
      else{
        const horizon=buildHorizon(group),road=buildRoad(group),places=landmarks(group)
        world={env:reflection(),draw(race,t,camera,level,menu){
          places(t,menu?preview?.d??47:race.player.d)
          horizon(t,camera)
          road(camera.position,menu?445:level.scenery)
        }}
      }
      worlds.set(course,{group,items,...world})
    }
    active=worlds.get(course)
    active.group.visible=true
    scene.environment=active.env
    scene.fog.color.set(night?0x243854:canyon?0xf0aa86:0xc3e1f0)
    scene.fog.density=night?.0032:canyon?.0021:.00251
    sky.color.set(night?0xbad8ff:canyon?0xffdfc7:0xfffcfa)
    sky.groundColor.set(night?0x516194:canyon?0xc79496:0xc1ccf1)
    sky.intensity=night?.91:canyon?1.75:1.84
    sun.color.set(night?0xc1dcff:canyon?0xffcc91:0xffefd5)
    sun.intensity=night?1.31:canyon?2.28:2.18
    dirty=true
  }
  const effects=makeEffects(scene)
  const {getPlayer,bots}=createCars()
  let hero=getPlayer(0)
  for(const car of [hero,...bots])scene.add(car.root)
  const smoke=makeSmoke(scene)
  const replay=makeGhost(scene,bots)
  const badges=bots.map(car=>rivalEffects(car))
  const view=new Turntable(),studio=createStudio(renderer,view,scene,camera)
  let w,h,ratio,menu,clock=0,follow=0,extraFov=0,reverseView=0,lastCut=false
  let quality=1,frames=0,elapsed=0,dirty=true,previousMode
  changeCourse()
  function resolution(){
    renderer.setPixelRatio(pixelRatio(level,menu!==false,w,h,window.devicePixelRatio,quality))
  }
  function setQuality(name){
    if(level===qualityLevels[name])return
    level=qualityLevels[name]
    sun.shadow.map?.dispose()
    sun.shadow.map=null
    sun.castShadow=level.shadow>0
    if(sun.castShadow)sun.shadow.mapSize.setScalar(level.shadow)
    frames=elapsed=0
    quality=1
    dirty=true
    resolution()
  }
  function adapt(dt){
    elapsed+=dt
    frames++
    if(elapsed<1.2)return
    const next=adaptiveScale(quality,frames/elapsed,level.fps)
    if(next!==quality){quality=next;resolution()}
    frames=elapsed=0
  }
  function resize() {
    if(window.innerWidth<=window.innerHeight)return
    w=window.innerWidth;h=window.innerHeight;ratio=w/h
    dirty=true
    resolution()
    renderer.setSize(w,h,false)
    camera.aspect=ratio;camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize',resize)
  function park(car,driver,steering,dist,far=false){
    const {d,x,heading,cut,lift=0,tilt=0}=driver
    const q=sample(d,cut)
    car.root.position.copy(at(q,x,.022+lift))
    car.root.rotation.set(Math.atan(q.slope)+tilt,q.yaw-heading,0,'YXZ')
    // The contact patch stays on the landing deck as the chassis pitches up.
    const {contactShadow,root:{scale}}=car
    contactShadow.position.set(0,.028-lift*Math.cos(tilt)/scale.y,lift*Math.sin(tilt)/scale.z)
    contactShadow.rotation.x=-Math.PI/2-Math.atan(Math.tan(tilt)*scale.z/scale.y)
    contactShadow.material.opacity=.87/(1+lift*.65)
    if(car.far)car.far.visible=far
    car.body.visible=!far
    car.body.rotation.set(0,0,0)
    poseWheels(car,steering,dist,menu,far)
    return q
  }
  function draw(race,input,dt){
    const isMenu=race.mode==='menu'
    const p=race.player
    const switching=menu!==isMenu
    menu=isMenu
    const frozen=race.mode==='paused'||race.mode==='finish'
    if(frozen && !dirty && previousMode===race.mode)return
    if(switching){resolution();frames=elapsed=0}
    if(race.mode==='race'||race.mode==='countdown')adapt(dt)
    if(!frozen)clock+=dt
    renderer.shadowMap.autoUpdate=race.mode==='race'
    const capture=dirty||switching
    renderer.shadowMap.needsUpdate=!menu&&(dirty||previousMode!==race.mode)
    previousMode=race.mode
    dirty=false
    // Reuse the course backdrop while rotating or zooming the model.
    if(menu&&!capture){
      if(!preview)studio(hero,dt,{w,h,capture})
      return
    }
    let q
    if(menu&&preview){
      // Use the actual track, fog and daylight pass for each scouting shot.
      hero.root.removeFromParent()
      const {d,eye,aim,fov}=preview
      q=sample(d)
      camera.position.copy(at(q,...eye))
      camera.lookAt(at(q,...aim))
      camera.fov=fov
      camera.setViewOffset(w,h,-w*.094,-h*.04,w,h)
      sun.target.position.copy(at(q,...aim))
      renderer.shadowMap.needsUpdate=true
    }else if(menu) {
      q=park(hero,{d:47,x:1.51,heading:0},0,0)
      const a=.776,distance=7.83
      camera.position.copy(at(q,1.51+Math.sin(a)*distance,2.48,-Math.cos(a)*distance))
      camera.lookAt(at(q,1.51,night?2.54:1.31,-.05))
      const span=ratio<=.94?6.86:9.42
      camera.fov=2*Math.atan(Math.max(span/ratio,3.92)/(2*distance))*180/Math.PI
      camera.setViewOffset(w,h,ratio<=.94?0:-w*.164,0,w,h)
      sun.target.position.copy(at(q,0,0,3))
    } else {
      if(hero.root.parent!==scene)scene.add(hero.root)
      q=park(hero,p,playerWheel(p),p.travel)
      hero.body.rotation.set(p.pitch,0,p.roll)
      if(switching || race.mode==='countdown') { follow=p.x;extraFov=0;reverseView=0 }
      if(lastCut!==p.cut)follow=p.x
      lastCut=p.cut
      follow+=(p.x-follow)*(1-Math.exp(-6*dt))
      // Give the longer chassis and their plumes room above the centre HUD.
      reverseView+=((p.speed<0?1:0)-reverseView)*(1-Math.exp(-6*dt))
      const back=(mobileQuality?8.78:8.03)+reverseView*3.4
      const metres=1/routeScale(p.d,p.cut)
      const behind=sample(p.d-back*metres,p.cut)
      const target=sample(p.d+12.4*metres,p.cut)
      const pace=Math.abs(p.speed)/70
      const liftY=p.lift||0
      const cameraPoint=at(behind,follow*.9,3.24+reverseView*2.8+liftY*.87+(race.stable?0:pace*.14))
      const look=at(target,follow*.84,-.78+liftY*.57-Math.max(0,1-ratio)*2.6)
      // Temper the look-ahead in hairpins, especially on narrow phone screens.
      const focus=clamp(ratio*.39,.23,.68)
      const center=hero.root.position
      look.x=T.MathUtils.lerp(cameraPoint.x+(center.x-cameraPoint.x)*2.61,look.x,focus)
      look.z=T.MathUtils.lerp(cameraPoint.z+(center.z-cameraPoint.z)*2.61,look.z,focus)
      // Keep the camera in the same world frame while the player can move
      // freely across the junction. The local offset changes at the seam.
      for(const f of shortcuts){
        const d=wrap(p.d),distance=Math.min(Math.abs(d-f.start),Math.abs(d-f.end))
        if(distance>=77)continue
        const blend=T.MathUtils.smoothstep(distance,43,77)
        const axis=Math.sign(f.tx)
        cameraPoint.x=T.MathUtils.lerp(center.x-axis*back,cameraPoint.x,blend)
        cameraPoint.z=T.MathUtils.lerp(center.z,cameraPoint.z,blend)
        look.x=T.MathUtils.lerp(center.x+axis*12.4,look.x,blend)
        look.z=T.MathUtils.lerp(center.z,look.z,blend)
      }
      look.y-=reverseView*2
      const hit=race.impact
      if(!race.stable && hit && !hit.saved){
        const age=race.time-hit.time
        cameraPoint.y+=Math.sin(age*55)*Math.exp(-age*14)*hit.power*.126
      }
      camera.position.copy(cameraPoint)
      camera.lookAt(look)
      const surge=p.boost || (p.pad && !input.brake)
      extraFov+=((surge?4.5:0)-extraFov)*(1-Math.exp(-4*dt))
      camera.fov=clamp((race.stable?54:50+4.2*pace+extraFov)+Math.max(0,1.35-ratio)*27,46,84)
      // On shorter displays, leave room below the rear bumper for the speedometer.
      const lift=mobileQuality?h*.034+clamp((492-h)*.10,0,h*.066):0
      if(lift)camera.setViewOffset(w,h,0,lift,w,h)
      else if(camera.view?.enabled)camera.clearViewOffset()
      sun.target.position.copy(at(q,0,0,12))
    }
    camera.updateProjectionMatrix()
    hero.jets.update(dt,race.mode,p.boost,p.pad&&!input.brake,p.speed,night)
    hero.red.color.set(!menu&&input.brake?0xff9c61:0xff2519)
    bots.forEach((car,i)=>{
      const b=race.bots[i],dist=trackGap(p.d,b.d)
      car.root.visible=!menu && !b.finish && dist<335 && dist> -18
      const far=dist>level.detail
      if(car.root.visible&&!far){
        car.jets.update(dt,race.mode,b.boost,b.pad,b.speed,night)
      }else car.jets.reset()
      if(car.root.visible){
        park(car,b,rivalWheel(b),b.d,far)
        car.body.rotation.set(b.pitch,0,b.roll)
        badges[i](race,b,dist)
      }
    })
    replay(race)
    smoke(dt,p,q,!night&&race.mode==='race'&&!p.lift&&p.drift,menu||night||race.mode==='countdown',level.particles)
    effects(race,frozen?0:dt,hero,input.brake,level.particles)
    if(night){
      // Passing under alternating pools of warm and cool road lighting.
      const light=Math.pow(.5+.5*Math.cos((p.d-23)*Math.PI/18),3)
      sun.intensity=1.04+light*1.68
      sun.color.setRGB(.54+.42*light,.72+.06*light,1-.32*light)
    }
    active.items(race,clock)
    active.draw(race,clock,camera,level,menu,hero.jets)
    sun.position.copy(sun.target.position).add(canyon?V(46,38,-56):V(43,65,39))
    if(menu&&!preview)studio(hero,dt,{w,h,capture})
    else renderer.render(scene,camera)
  }
  function select(model){
    hero.jets.reset()
    hero.root.removeFromParent()
    hero=getPlayer(model)
    scene.add(hero.root)
    dirty=true
  }
  return {draw,select,view,changeCourse,setQuality,get fps(){return level.fps},
    preview(shot){preview=shot;dirty=true},
    configure(settings){hero.configure(settings);dirty=true},
  }
}
