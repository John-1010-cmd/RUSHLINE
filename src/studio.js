import * as T from 'three'
import {canvasTexture,mesh,unlit} from './geometry.js'
import {seedRandom,course} from './track.js'
import {lensDistance,lensSlope} from './turntable.js'

// A floating-point panorama gives the clear coat real softbox reflections.
// Narrow, bright strips above the horizon trace the beltline as the car turns.
function studioLight(){
  const width=512,height=256,data=new Uint16Array(width*height*4)
  const boxes=[
    [.065,.558,.107,.018,4.2,.70,.87,1],[.30,.63,.091,.008,8,1,.97,.92],
    [.706,.605,.107,.01,7,.73,.87,1],[.927,.559,.094,.007,6.4,.8,.95,1],
    [.98,.466,.083,.014,2,.64,.84,1],[.54,.40,.13,.025,1.55,.61,.84,1],
    [.17,.70,.105,.013,6.7,1,.93,.82],[.17,.745,.104,.004,3.2,1,.96,.84],
    [.52,.59,.095,.019,5.1,.77,.91,1],[.52,.645,.071,.007,4.2,.95,.98,1],
    [.83,.703,.099,.039,5.8,.88,.94,1],[.86,.72,.005,.10,2.7,.73,.89,1],
    [.34,.54,.052,.024,4.1,1,.72,.41],[.66,.458,.039,.005,1.8,.62,.82,1],
  ]
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=x/width,v=y/height
    const sky=.10+.57*Math.exp(-Math.pow((v-.56)*5,2))+.24*v
    const floor=.023+.18*Math.pow(1-v*2,2)
    let r=v>=.522?sky*.64:floor,g=v>=.522?sky*.84:floor*1.09,b=v>=.522?sky:floor*1.23
    if(v>.46&&v<.526+.012*Math.sin(u*Math.PI*6)){
      r*=.25;g*=.27;b*=.28
    }
    for(const [cx,cy,w,h,l,red,green,blue] of boxes){
      const f=Math.max(0,Math.min(1,(1-Math.abs((u-cx)/w))*18,(1-Math.abs((v-cy)/h))*18))*l
      r+=f*red;g+=f*green;b+=f*blue
    }
    const i=(y*width+x)*4
    data[i]=T.DataUtils.toHalfFloat(r)
    data[i+1]=T.DataUtils.toHalfFloat(g)
    data[i+2]=T.DataUtils.toHalfFloat(b)
    data[i+3]=T.DataUtils.toHalfFloat(1)
  }
  const env=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType)
  env.mapping=T.EquirectangularReflectionMapping
  env.needsUpdate=true
  return env
}

function dais(scene){
  const platform=new T.Group()
  scene.add(platform)
  const brushed=canvasTexture(1536,1536,(c,w,h)=>{
    const rand=seedRandom(93)
    c.translate(w/2,h/2)
    c.fillStyle='#38424e';c.fillRect(-w/2,-h/2,w,h)
    const arc=(r,thickness,color,a=0,b=Math.PI*2)=>{
      c.beginPath();c.arc(0,0,r,a,b)
      c.strokeStyle=color;c.lineWidth=thickness;c.stroke()
    }
    for(let i=0;i<1900;i++){
      const a=rand()*6.28
      arc(rand()*767,.38+rand()*.82,i%3?'#14171b29':'#cedcf724',a,a+.14+rand()*2.1)
    }
    for(const r of [602,686,744]){arc(r,5,'#242930');arc(r+3,1,'#869096')}
    arc(718,38,'#242b33')
    for(let i=0;i<120;i++){
      const a=i*Math.PI/60
      arc(717,i%5?6:16,i%5?'#636c70':'#c7d0d4',a,a+.003)
    }
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3)
      c.fillStyle='#20262b';c.fillRect(602,-1,83,3)
      c.fillStyle='#75808a';c.fillRect(602,2,83,1)
      for(let j=0;j<3;j++){
        const a=.43+j*.036
        arc(717,20,'#ff632e',a,a+.019)
      }
    }
    arc(757,3,'#ccd3d8')
    arc(684,19,'#0a131c')
    arc(679,1,'#ebf9ff')
    arc(689,1,'#899199')
  })
  const top=new T.MeshStandardMaterial({map:brushed,color:0x95a2bb,metalness:.64,roughness:.39})
  const disc=mesh(platform,new T.CircleGeometry(3.03,160),top)
  disc.rotation.x=-Math.PI/2;disc.receiveShadow=true
  const lip=new T.MeshStandardMaterial({color:0x464e57,metalness:.8,roughness:.21})
  const rubber=new T.MeshStandardMaterial({color:0x12161c,metalness:.36,roughness:.52})
  for(const [radius,y,height,mat] of [[3.031,-.014,.025,lip],[3.023,-.062,.076,rubber],[3.035,-.101,.012,lip]]){
    mesh(platform,new T.CylinderGeometry(radius,radius,height,160,1,true),mat,0,y,0)
  }
  // Recessed strips inside the outer bezel, with a soft spill on the metal.
  const luminous=canvasTexture(4,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [at,color] of [[0,'#2587ff00'],[.35,'#419dff1d'],[.47,'#6ac5ff7e'],[.486,'#deffff'],[.515,'#ffffff'],[.53,'#a4edff8a'],[.6,'#328cff24'],[1,'#2874ff00']])g.addColorStop(at,color)
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  const neon=unlit(0xffffff,{map:luminous,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})
  for(const [radius,width] of [[2.70,.32],[3.011,.086]]){
    const ring=new T.RingGeometry(radius-width/2,radius+width/2,192)
    for(let i=0;i<ring.attributes.uv.count;i++)ring.attributes.uv.setXY(i,.5,i<193?0:1)
    mesh(platform,ring,neon,0,.002,0).rotation.x=-Math.PI/2
  }
  const light=unlit(0xff743d,{toneMapped:false})
  for(let i=0;i<6;i++){
    mesh(platform,new T.CylinderGeometry(3.026,3.026,.011,32,1,true,i*Math.PI/3+.02,.44),light,0,-.05,0)
  }
  const shade=canvasTexture(256,256,c=>{
    const gradient=c.createRadialGradient(128,128,100,128,128,128)
    gradient.addColorStop(0,'#020713fa');gradient.addColorStop(.8,'#03081175')
    gradient.addColorStop(1,'#0000')
    c.fillStyle=gradient;c.fillRect(0,0,256,256)
  })
  mesh(platform,new T.PlaneGeometry(7.06,7.06),unlit(0xffffff,{map:shade,transparent:true,depthWrite:false}),0,-.108,0).rotation.x=-Math.PI/2
  return {platform,top}
}

// Mirror the actual car at a lower resolution. Only the stand samples this
// texture. The waterline stays fixed when the user pans a close-up.
function polishedFloor(renderer,scene,lens,platform,top){
  const reflected=new T.PerspectiveCamera(),projection=new T.Matrix4()
  const target=new T.WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  top.onBeforeCompile=shader=>{
    shader.uniforms.reflectionMap={value:target.texture}
    shader.uniforms.mirrorVP={value:projection}
    shader.vertexShader='uniform mat4 mirrorVP; varying vec4 mirrorCoord;\n'+shader.vertexShader.replace(
      '#include <project_vertex>','#include <project_vertex>\n mirrorCoord=mirrorVP*modelMatrix*vec4(transformed,1.);')
    shader.fragmentShader='uniform sampler2D reflectionMap; varying vec4 mirrorCoord;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec2 pos=.5+.5*mirrorCoord.xy/mirrorCoord.w;
        float edge=min(min(pos.x,pos.y),min(1.-pos.x,1.-pos.y));
        vec3 reflection=textureLod(reflectionMap,pos,1.75).rgb;
        outgoingLight+=reflection*.33*smoothstep(.0,.022,edge);
        #include <opaque_fragment>
      `)
  }
  return (w,h,x,y,z)=>{
    const ratio=Math.min(.55,768/w,480/h)
    target.setSize(Math.round(w*ratio),Math.round(h*ratio))
    reflected.copy(lens)
    reflected.position.y*=-1
    reflected.lookAt(x,-y,z)
    reflected.view.offsetY*=-1
    reflected.updateProjectionMatrix()
    reflected.updateMatrixWorld()
    projection.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
    platform.visible=false
    renderer.setRenderTarget(target)
    renderer.render(scene,reflected)
    renderer.setRenderTarget(null)
    platform.visible=true
  }
}

// Only the course backdrop is defocused. All car details, including glass and decals,
// are drawn afterwards at native resolution, so no depth halo leaks onto them.
function background(scene,target){
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{night:{value:0},coast:{value:target.texture},aspect:{value:1},zoom:{value:1}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`
      uniform sampler2D coast;
      uniform float aspect,zoom,night;
      varying vec2 v;
      void main(){
        vec2 uv=(v-.5)/(1.+.045*(zoom-1.))+.5;
        float blur=(.0011+smoothstep(.23,.65,uv.y)*.0047)*(1.+.94*(zoom-1.));
        vec2 scale=vec2(blur/aspect,blur);
        // Sample a prefiltered level so distant highlights stay continuous
        // even at maximum magnification and on very tall screens.
        float lod=max(0.,log2(blur*float(textureSize(coast,0).y)*.56));
        vec3 c=textureLod(coast,uv,lod).rgb;
        vec2 d=vec2(1.,0.);
        for(int i=0;i<15;i++){
          d=mat2(-.737,.675,-.675,-.737)*d;
          c+=textureLod(coast,uv+d*scale*sqrt((float(i)+.5)/15.),lod).rgb;
        }
        c=pow(c/16.,vec3(.54));
        float luminance=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(luminance),c,.92);
        vec2 flare=(uv-vec2(.737,.80))*vec2(aspect,1.);
        float glow=exp(-dot(flare,flare)*6.);
        c*=mix(vec3(.74,.86,.99),vec3(1.05,.996,.935),smoothstep(.3,.94,luminance));
        c+=mix(vec3(.16,.097,.04),vec3(.04,.09,.21),night)*glow;
        c*=mix(.81,.97,night);
        c*=1.-dot(v-.5,v-.5)*.4;
        gl_FragColor=vec4(c,1.);
      }`
  })
  const plane=mesh(scene,new T.PlaneGeometry(2,2),material)
  plane.frustumCulled=false;plane.renderOrder=-100
  return material.uniforms
}

export function createStudio(renderer,view,world,camera){
  const panel=document.getElementById('panel')
  const scene=new T.Scene()
  const lens=new T.PerspectiveCamera(35,1,.1,35)
  const {platform,top}=dais(scene)
  const reflect=polishedFloor(renderer,scene,lens,platform,top)
  scene.environment=studioLight()
  scene.environmentIntensity=.85
  const key=new T.DirectionalLight(0xfff0d9,2.32)
  key.position.set(-4.3,6.5,3.25)
  key.castShadow=true
  key.shadow.mapSize.set(1536,1536)
  key.shadow.normalBias=.006;key.shadow.bias=-.00024
  Object.assign(key.shadow.camera,{left:-3.5,right:3.5,bottom:-3.5,top:3.5,near:1,far:18})
  key.shadow.camera.updateProjectionMatrix()
  const rim=new T.DirectionalLight(0xffd2a8,2.65)
  rim.position.set(2,3,-4)
  const fill=new T.DirectionalLight(0x9acbff,1.08)
  fill.position.set(5,2,3)
  scene.add(key,rim,fill,new T.HemisphereLight(0xd2eaff,0x9aa1b4,.69))
  const target=new T.WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const uniforms=background(scene,target)
  let previous
  return function display(car,dt,{w,h,capture}){
    const aspect=w/h
    // Keep the turntable in the free space beside the touch controls.
    if(capture&&document.documentElement.classList.contains('mobile')){
      const rail=document.getElementById(view.tuning?'bench':'confirmCar').getBoundingClientRect()
      if(rail.width)view.rail=Math.min(.5,(rail.right+6)/w)
    }
    const frame=view.step(dt,aspect,car.spec.scale,panel.open)
    if(!capture&&previous&&frame.angle===previous.angle&&frame.span===previous.span&&
      frame.anchor.x===previous.anchor.x&&frame.anchor.y===previous.anchor.y&&
      frame.aim.every((coord,i)=>coord===previous.aim[i]))return
    if(car.root.parent!==scene)scene.add(car.root)
    car.root.position.set(0,.004,0)
    car.root.rotation.set(0,0,0)
    if(capture||target.width===1){
      const ratio=Math.min(1,1580/w,1050/h)
      target.setSize(Math.round(w*ratio),Math.round(h*ratio))
      renderer.setRenderTarget(target)
      renderer.render(world,camera)
      renderer.setRenderTarget(null)
    }
    const night=course.id==='night'
    uniforms.night.value=night?1:0
    rim.color.set(night?0x4bbcff:0xffd2a8)
    key.color.set(night?0xabbfff:0xfff0d9)
    fill.color.set(night?0xff9490:0x9acbff)
    uniforms.aspect.value=aspect
    uniforms.zoom.value=frame.zoom
    platform.rotation.y=car.root.rotation.y=-frame.angle
    const [x,y,z]=frame.aim
    lens.position.set(x,y+lensDistance*lensSlope,z+lensDistance)
    lens.lookAt(x,y,z)
    lens.fov=2*Math.atan(frame.span/(aspect*lensDistance*2))*180/Math.PI
    lens.setViewOffset(w,h,w*(.5-frame.anchor.x),h*(.5-frame.anchor.y),w,h)
    lens.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate=capture||previous?.angle!==frame.angle
    previous=frame
    reflect(w,h,x,y,z)
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.04
    renderer.render(scene,lens)
    renderer.toneMapping=T.NoToneMapping
    renderer.toneMappingExposure=1
  }
}
