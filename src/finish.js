import * as T from 'three'
import {box,canvasTexture,cylinder,mesh,surface,unlit,matte} from './geometry.js'

const metal=(color,metalness=.55,roughness=.25,options={})=>
  new T.MeshStandardMaterial({color,metalness,roughness,...options})

export function finishMaterials(){
  // Each honeycomb has a deep throat, six differently lit facets and a narrow lip.
  const grid=canvasTexture(1536,192,(ctx,w,h)=>{
    ctx.fillStyle='#424851';ctx.fillRect(0,0,w,h)
    const shades=['#adb4bc','#666e78','#1c222b','#141923','#363f4b','#848d98']
    const corners=Array.from({length:6},(_,i)=>[Math.sin(i*Math.PI/3),Math.cos(i*Math.PI/3)])
    for(let j=-1;j<11;j++)for(let i=-1;i<59;i++){
      const x=(i+(j%2)*.5)*16*Math.sqrt(3),y=j*24
      ctx.fillStyle='#04060a';ctx.fillRect(x-11,y-13,22,26)
      for(let k=0;k<6;k++){
        const [a,b]=corners[k],[c,d]=corners[(k+1)%6]
        ctx.beginPath()
        ctx.moveTo(x+a*15,y+b*15);ctx.lineTo(x+c*15,y+d*15)
        ctx.lineTo(x+c*11,y+d*11-1);ctx.lineTo(x+a*11,y+b*11-1)
        ctx.closePath();ctx.fillStyle=shades[k];ctx.fill()
      }
    }
    const shade=ctx.createLinearGradient(0,0,0,h)
    shade.addColorStop(0,'#010309ee');shade.addColorStop(.28,'#02050933')
    shade.addColorStop(.78,'#0000');shade.addColorStop(1,'#010309cb')
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
  })
  const glow=canvasTexture(128,128,(c,w,h)=>{
    const radial=c.createRadialGradient(64,64,0,64,64,64)
    radial.addColorStop(0,'#ffffff51');radial.addColorStop(.28,'#ffffff42')
    radial.addColorStop(.5,'#ffffff1a');radial.addColorStop(1,'#ffffff00')
    c.fillStyle=radial;c.fillRect(0,0,w,h)
  })
  const aura=color=>unlit(color,{map:glow,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})
  return {
    grid:metal(0xf2f3f5,.14,.56,{map:grid}),
    housing:metal(0x10151b,.61,.23),
    bright:unlit(0xedf9ff,{toneMapped:false}),
    projector:metal(0x1a324b,.72,.11,{envMapIntensity:1.63}),
    lens:metal(0x5a7087,.45,.09,{transparent:true,opacity:.2,depthWrite:false,envMapIntensity:1.85}),
    silver:metal(0xbac4d3,.87,.19),
    amber:unlit(0xffbf51,{toneMapped:false}),amberGlow:aura(0xffae43),
    frontGlow:aura(0xa7deff),rearGlow:aura(0xff230e),
    belt:metal(0xc33919,.05,.59),fabric:metal(0x32343b,.04,.8),
  }
}

export function ring(g,material,x,y,z,radius,tube){
  return mesh(g,new T.TorusGeometry(radius,tube,7,40),material,x,y,z)
}
export function wash(g,material,x,y,z,w,h,front=false){
  mesh(g,new T.PlaneGeometry(w,h),material,x,y,z).rotation.y=front?Math.PI:0
}

// Nested rounded contours form the outside rim, bevel and recessed inner edge.
// Width and height describe the outside contour, d is the inset on each edge.
export function bezel(g,material,x,y,z,width,height,r,profile,front=false){
  const rows=profile.map(([d,depth])=>{
    const points=[]
    for(let i=0;i<4;i++){
      const cx=(i===0||i===3?1:-1)*(width*.5-r)
      const cy=(i<2?1:-1)*(height*.5-r)
      for(let k=0;k<=4;k++){
        const a=(i+k/4)*Math.PI/2
        points.push([cx+(r-d)*Math.cos(a),cy+(r-d)*Math.sin(a),depth])
      }
    }
    points.push(points[0])
    return points
  })
  const rim=surface(g,material,rows)
  rim.position.set(x,y,z)
  if(front)rim.rotation.y=Math.PI
}

export function rearTrim(g,spec,{trim,finish:f}){
  const v8=spec.id==='v8',nova=spec.id==='nova',rally=spec.id==='rally'
  for(const s of [-1,1]){
    const outlets=v8?[[.738,2.423,.102]]:rally?[[.762,2.418,.095]]:nova?[]:[[.616,2.365,.074],[.78,2.365,.074]]
    for(const [x,z,r] of outlets){
      const y=rally?.296:.285
      ring(g,f.silver,s*x,y,z,r,.006)
      ring(g,trim,s*x,y,z+.001,r*.83,.004)
      ring(g,f.housing,s*x,y,z+.002,r*.665,.003)
    }
    cylinder(g,f.silver,s*.218,rally?.576:nova?.608:v8?.575:.568,nova||v8||rally?2.298:2.289,.008,.006,'z',6)
  }
}

// The bucket shell widens at the shoulders and wraps around the ribs. Normalised
// heights keep each harness slot and the webbing aligned on different rooflines.
export function cockpit(g,spec,m,{rounded,line}){
  const {black,trim,finish:f}=m
  const nova=spec.id==='nova',rally=spec.id==='rally',classic=spec.id==='v8'
  const z=nova?.231:.29,top=nova?1.219:rally?1.506:1.363
  const height=top-.95
  const dash=nova?-.614:-.52
  // The low X windscreen narrows sharply above the front of the dashboard.
  rounded(g,black,0,.938,.08,nova?1.54:1.65,.088,1.61,.041)
  rounded(g,f.fabric,0,.976,dash,1.53,.106,.283,.045)
  rounded(g,black,-.416,1.017,dash,.36,.111,.214,.055)
  for(let i=-2;i<=2;i++)box(g,black,.055*i,1.03,dash,.018,.003,.085)
  // The rear shelf keeps the painted deck below the cabin sight line.
  // A hatch has a longer luggage cover than the two-seat coupe.
  const rear=nova?1.41:rally?1.97:1.54
  const cloth=matte(0x0b1017,{side:T.DoubleSide})
  const shelf=[[.46,.989,.81],[.72,1.016,.84],[rear-.18,1.054,.812],[rear,1.055,.76]]
  surface(g,cloth,shelf.map(([z,y,w])=>[-1,-.86,0,.86,1].map(t=>[w*t,y-.012*t*t,z])),true)
  rounded(g,cloth,0,1.012,.693,1.608,.112,.15,.032)
  if(rally){
    rounded(g,cloth,0,1.07,1.21,1.55,.186,.136,.041)
    for(const s of [-1,1])rounded(g,cloth,.478*s,1.186,1.209,.297,.127,.09,.04)
  }
  const upholstery=classic?metal(0x854a31,.035,.55):f.fabric
  const webbing=rally?metal(0xffbd37,.05,.61):nova?metal(0x53aab5,.07,.47):classic?black:f.belt
  const shape=classic?
    [[-.02,.222,.056],[.36,.22,.049],[.66,.216,.038],[.773,.19,.014],[.797,.153,.003]]:
    [[-.02,.215,.108],[.29,.222,.107],[.51,.24,.092],[.6,.236,.07],
      [.68,.191,.043],[.72,.146,.02],[.93,.131,.012],[.99,.106,.006],[1,.079,0]]
  for(const s of [-1,1]){
    const x=.417*s
    const seat=(t,a,d)=>[x+a,.95+t*height,z-.098+t*(nova?.191:rally?.111:.145)+d]
    surface(g,upholstery,shape.map(([t,w,lip])=>{
      const side=[[.52,0],[.67,-lip*.35],[.78,-lip],[.904,-lip-.012],[1,-lip+.015],
        [.986,.065],[.841,.098],[0,.113]]
      return [seat(t,0,0),...side.map(([a,d])=>seat(t,w*a,d)),
        ...side.slice(0,-1).reverse().map(([a,d])=>seat(t,-w*a,d)),seat(t,0,0)]
    }),true)
    const pad=seat(.89,0,.04)
    rounded(g,classic?upholstery:black,...pad,classic?.264:.221,height*.226,.107,.028)
    for(let i=-1;i<=1;i++)box(g,f.silver,pad[0]+i*.019,pad[1],pad[2]-.055,.012,.036,.005).rotation.z=.4
    if(classic){
      for(let j=-3;j<=3;j++)line(g,trim,[seat(.03,j*.037,-.004),seat(.742,j*.037,-.004)],.0025)
    }
    if(rally)line(g,trim,[[s*.692,1.519,.517],[-s*.693,.94,.704]],.021)
    for(const n of [-1,1]){
      line(g,nova?webbing:trim,shape.slice(0,7).map(([t,w,lip])=>seat(t,n*w*.883,-lip-.01)),.005)
      if(classic){
        line(g,f.silver,[seat(.762,n*.079,.038),seat(.84,n*.079,.038)],.008)
        continue
      }
      const slot=seat(.629,n*.079,-.012)
      rounded(g,black,...slot,.093,.042,.032,.013)
      const strap=[[.002,.116,-.066],[.325,.105,-.059],[.53,.091,-.041],[.595,.079,-.036],[.634,.079,-.028]]
      surface(g,webbing,strap.map(([t,a,d])=>[-.025,.025].map(dx=>seat(t,a*n+dx,d))),true)
      box(g,f.silver,...seat(.45,n*.095,-.054),.058,.01,.008)
    }
    line(g,f.fabric,[[s*.799,.934,.549],[s*.66,top,.523],[s*.451,top+.008,.524]],.024)
  }
  const radius=nova?.115:.147,wheelY=nova?1.023:1.061
  const steering=ring(g,black,-.416,wheelY,dash+.172,radius,.016)
  steering.rotation.x=-.31
  box(g,classic?upholstery:webbing,-.416,wheelY+radius*.952,dash+.172-radius*.305,.019,.033,.033).rotation.x=-.31
  rounded(g,trim,-.416,1.043,dash+.182,.203,.034,.034,.014)
  rounded(g,black,0,top-.034,-.242,.279,.066,.054,.018)
  const mount={gt:[1.392,-.169],v8:[1.443,-.144],rally:[1.623,-.314],nova:[1.271,-.238]}
  line(g,black,[[0,top-.02,-.242],[0,...mount[spec.id]]],.009)
}
