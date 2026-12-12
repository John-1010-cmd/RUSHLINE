import * as T from 'three'
import {box,canvasTexture,mesh,unlit} from './geometry.js'

const metal=(color,metalness=.55,roughness=.25,options={})=>
  new T.MeshStandardMaterial({color,metalness,roughness,...options})

export function finishMaterials(){
  const grid=canvasTexture(1024,160,(ctx,w,h)=>{
    ctx.fillStyle='#080a0e';ctx.fillRect(0,0,w,h)
    for(let j=-1;j<13;j++)for(let i=-1;i<62;i++){
      const x=i*17.32+(j%2)*8.66,y=j*15
      ctx.beginPath()
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3
        ctx.lineTo(x+10*Math.sin(a),y+10*Math.cos(a))
      }
      ctx.closePath();ctx.lineWidth=2.2;ctx.strokeStyle='#39414d';ctx.stroke()
      ctx.beginPath();ctx.moveTo(x-8,y+5);ctx.lineTo(x,y+10);ctx.lineTo(x+8,y+5)
      ctx.strokeStyle='#6c7279';ctx.lineWidth=1.4;ctx.stroke()
    }
  })
  const glow=canvasTexture(128,128,(c,w,h)=>{
    const radial=c.createRadialGradient(64,64,0,64,64,64)
    radial.addColorStop(0,'#ffffffd4');radial.addColorStop(.22,'#ffffff61')
    radial.addColorStop(.5,'#ffffff1e');radial.addColorStop(1,'#ffffff00')
    c.fillStyle=radial;c.fillRect(0,0,w,h)
  })
  const aura=color=>unlit(color,{map:glow,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})
  return {
    grid:metal(0xd3dae8,.23,.46,{map:grid}),
    housing:metal(0x151925,.46,.25),
    bright:unlit(0xe4f9ff,{toneMapped:false}),
    projector:metal(0x276393,.6,.09,{envMapIntensity:1.28}),
    silver:metal(0xbac4d3,.81,.24),
    frontGlow:aura(0x86caff),rearGlow:aura(0xff2710),
    belt:metal(0xcf451e,.18,.57),fabric:metal(0x21252e,.09,.66),
  }
}

function ring(g,material,x,y,z,radius,tube){
  return mesh(g,new T.TorusGeometry(radius,tube,7,40),material,x,y,z)
}
function wash(g,material,x,y,z,w,h,front=false){
  mesh(g,new T.PlaneGeometry(w,h),material,x,y,z).rotation.y=front?Math.PI:0
}

export function lamps(g,spec,m,{cylinder,rounded,line}){
  const {lights,black,trim,finish:f}=m
  const v8=spec.id==='v8',nova=spec.id==='nova',rally=spec.id==='rally'
  function projector(x,y,z,r){
    cylinder(g,black,x,y,z+.021,r*1.15,.043)
    ring(g,f.silver,x,y,z,r,.009)
    ring(g,f.bright,x,y,z-.006,r*.825,.006)
    cylinder(g,f.housing,x,y,z-.004,r*.7,.009)
    const lens=mesh(g,new T.SphereGeometry(r*.51,16,10),f.projector,x,y,z-.01)
    lens.scale.z=.48
    ring(g,f.silver,x,y,z-.015,r*.52,.003)
    cylinder(g,f.bright,x,y,z-r*.26-.011,r*.22,.003,'z',20)
    wash(g,f.frontGlow,x,y,z-.038,r*5.6,r*4.28,true)
  }
  // A continuous grille carries the cooling mesh behind the splitter strakes.
  rounded(g,f.housing,0,.339,-2.272,1.87,.235,.065,.031)
  mesh(g,new T.PlaneGeometry(1.784,.19),f.grid,0,.34,-2.307).rotation.y=Math.PI
  if(v8){
    rounded(g,f.housing,0,.61,-2.198,1.917,.231,.171,.062)
    mesh(g,new T.PlaneGeometry(.794,.163),f.grid,0,.608,-2.286).rotation.y=Math.PI
  }
  for(const s of [-1,1]){
    if(v8){
      for(const x of [.537,.784])projector(x*s,.612,-2.307,.089)
    }else{
      rounded(g,f.housing,.658*s,.63,-2.212,.574,.181,.17,.047)
      if(nova){
        for(const x of [.516,.635,.754]){
          const start=x*s
          line(g,f.bright,[[start,.577,-2.306],[start+s*.052,.672,-2.306]],.013)
          wash(g,f.frontGlow,start,.625,-2.321,.24,.3,true)
        }
        line(g,f.bright,[[s*.432,.687,-2.298],[s*.766,.689,-2.302],[s*.897,.669,-2.29]],.009)
      }else{
        for(const x of [.543,.744])projector(x*s,.637,-2.308,rally?.064:.059)
        rounded(g,f.bright,s*.658,.56,-2.299,.416,.012,.014,.006)
      }
      rounded(g,lights.pink,s*.887,.631,-2.294,.015,.07,.015,.006)
    }
    if(rally)for(const x of [.131,.373]){
      cylinder(g,black,x*s,.525,-2.316,.112,.139)
      projector(x*s,.525,-2.39,.091)
      for(const n of [-1,1])box(g,trim,s*x+n*.039,.525,-2.432,.007,.158,.009)
    }
    if(nova){
      wash(g,f.rearGlow,s*.724,.889,2.361,.71,.206)
    }else if(v8){
      for(let i=0;i<3;i++){
        const x=s*(.546+i*.149)
        rounded(g,lights.red,x,.836,2.351,.057,.209,.007,.003)
        rounded(g,lights.pink,x,.836,2.356,.017,.178,.006,.002)
        wash(g,f.rearGlow,x,.836,2.362,.242,.466)
      }
    }else if(rally){
      wash(g,f.rearGlow,s*.83,.865,2.349,.478,.51)
    }else{
      for(const i of [0,1]){
        const x=s*(.554+.265*i),r=i?.101:.09
        ring(g,lights.pink,x,.848,2.336,r*.84,.004)
        ring(g,lights.red,x,.848,2.334,r*.42,.006)
        wash(g,f.rearGlow,x,.848,2.346,.436,.436)
      }
    }
    const outlets=v8?[[.738,2.423,.102]]:rally?[[.762,2.418,.095]]:nova?[]:[[.616,2.365,.074],[.78,2.365,.074]]
    for(const [x,z,r] of outlets){
      const y=rally?.296:.285
      ring(g,f.silver,s*x,y,z,r,.006)
      ring(g,trim,s*x,y,z+.001,r*.83,.004)
      ring(g,f.housing,s*x,y,z+.002,r*.665,.003)
    }
    // Fasteners and a brushed sill inlay follow the width of the rocker.
    for(const z of [-.77,-.47,-.17,.13,.43,.73]){
      cylinder(g,f.silver,s*(1.081+.022*z),.154,z,.0055,.012,'x',6)
    }
    cylinder(g,f.silver,s*.218,rally?.576:nova?.608:v8?.575:.568,nova||v8||rally?2.298:2.289,.008,.006,'z',6)
  }
}

// Tinted glazing still reveals the head restraints, harnesses, dashboard and wheel.
export function cockpit(g,spec,m,{rounded,line}){
  const {black,trim,finish:f}=m
  const nova=spec.id==='nova',rally=spec.id==='rally'
  const z=nova?.231:.29,top=nova?1.219:rally?1.506:1.363
  const height=top-.928
  const dash=nova?-.614:-.52
  rounded(g,black,0,.938,.08,1.776,.088,1.61,.041)
  rounded(g,trim,0,.986,dash,1.53,.105,.283,.039)
  for(const s of [-1,1]){
    const x=.417*s
    rounded(g,f.fabric,x,.94+height*.39,z,.473,height*.85,.163,.069).rotation.x=.15
    rounded(g,black,x,top-.088,z+.044,.31,.178,.13,.051).rotation.x=.15
    for(const n of [-1,1]){
      rounded(g,trim,x+n*.177,top-.176,z-.022,.086,.143,.155,.034)
      line(g,f.belt,[[x+n*.086,top-.12,z-.061],[x+n*.106,top-.18,z-.115],
        [x+n*.138,.973,z-.138]],.022)
    }
    line(g,f.fabric,[[s*.799,.934,.549],[s*.66,top,.523],[s*.451,top+.008,.524]],.024)
  }
  const steering=ring(g,black,-.416,nova?1.023:1.061,dash+.172,nova?.115:.147,.016)
  steering.rotation.x=-.31
  rounded(g,trim,-.416,1.043,dash+.182,.203,.034,.034,.014)
  rounded(g,black,0,top-.034,-.242,.279,.066,.054,.018)
  line(g,black,[[0,top-.02,-.242],[0,top+.04,-.265]],.009)
}
