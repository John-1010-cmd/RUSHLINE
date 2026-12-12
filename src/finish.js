import * as T from 'three'
import {box,canvasTexture,mesh,surface,unlit,matte} from './geometry.js'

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
    frontGlow:aura(0xa7deff),rearGlow:aura(0xff230e),
    belt:metal(0xc33919,.05,.59),fabric:metal(0x32343b,.04,.8),
  }
}

function ring(g,material,x,y,z,radius,tube){
  return mesh(g,new T.TorusGeometry(radius,tube,7,40),material,x,y,z)
}
function wash(g,material,x,y,z,w,h,front=false){
  mesh(g,new T.PlaneGeometry(w,h),material,x,y,z).rotation.y=front?Math.PI:0
}

// Nested rounded contours form the outside rim, bevel and recessed inner edge.
// Width and height describe the outside contour, d is the inset on each edge.
function bezel(g,material,x,y,z,width,height,r,profile,front=false){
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

export function lamps(g,spec,m,{cylinder,rounded,line}){
  const {lights,black,trim,finish:f}=m
  const v8=spec.id==='v8',nova=spec.id==='nova',rally=spec.id==='rally'
  function projector(x,y,z,r,auxiliary=false){
    // A turned reflector sits behind a convex optical element.
    const lathe=(mat,points)=>{
      const shape=points.map(([radius,d])=>new T.Vector2(radius*r,d*r))
      mesh(g,new T.LatheGeometry(shape,40),mat,x,y,z).rotation.x=-Math.PI/2
    }
    cylinder(g,f.housing,x,y,z+.015,r*1.107,.032)
    lathe(f.silver,[[1.07,-.075],[1.049,.092],[1,.116],[.966,.116],[.934,.03],[.89,.018]])
    lathe(f.silver,[[.73,.058],[.67,.047],[.62,.006],[.59,.009],[.532,.102],[.51,.104]])
    ring(g,f.bright,x,y,z-r*.091,r*.832,r*(auxiliary?.032:.048))
    for(let k=0;k<16;k++){
      const a=k*Math.PI/8
      box(g,f.housing,x+Math.cos(a)*r*.83,y+Math.sin(a)*r*.83,z-r*.139,
        r*.115,r*.023,.0018).rotation.z=a
    }
    const lens=mesh(g,new T.SphereGeometry(r*.515,24,12),f.projector,x,y,z-r*.084)
    lens.scale.z=.476
    lathe(f.bright,[[.188,.31],[.16,.343],[.001,.349]])
    lathe(f.lens,[[.99,.117],[.955,.23],[.855,.313],[.667,.35],[.39,.379],[.001,.39]])
    wash(g,f.frontGlow,x,y,z-r*.411,r*5.6,r*4.28,true)
  }
  if(v8){
    rounded(g,f.housing,0,.61,-2.198,1.917,.231,.171,.062)
  }
  if(nova){
    rounded(g,f.lens,0,.89,2.335,1.936,.07,.042,.02)
    for(let k=-16;k<=16;k++)box(g,lights.ruby,k*.056,.892,2.348,.002,.042,.003)
  }
  for(const s of [-1,1]){
    if(v8){
      for(const x of [.537,.784])projector(x*s,.612,-2.307,.089)
    }else{
      rounded(g,f.housing,.658*s,.63,-2.212,.574,.181,.17,.047)
      bezel(g,trim,s*.658,.63,-2.297,.564,.175,.04,[[0,-.019],[.004,.01],[.012,.012],[.018,0]],true)
      bezel(g,f.silver,s*.658,.63,-2.31,.551,.163,.034,[[0,-.003],[.002,0],[.004,-.003]],true)
      if(nova){
        for(const x of [.516,.635,.754]){
          const start=x*s
          const sweep=(height,offset,z)=>[start+s*(.052*(height-.577)/.095+offset),height,z]
          line(g,f.silver,[sweep(.571,-.008,-2.302),sweep(.67,-.008,-2.302)],.019)
          line(g,f.projector,[sweep(.571,-.004,-2.307),sweep(.67,-.004,-2.307)],.016)
          line(g,f.bright,[sweep(.577,0,-2.319),sweep(.669,0,-2.319)],.009)
          for(let k=0;k<4;k++){
            box(g,f.bright,...sweep(.581+k*.026,.031,-2.307),.024,.008,.012)
          }
          wash(g,f.frontGlow,start+s*.023,.625,-2.336,.222,.28,true)
        }
        line(g,f.bright,[[s*.432,.685,-2.305],[s*.766,.689,-2.303],[s*.897,.665,-2.303]],.006)
        rounded(g,f.lens,s*.658,.63,-2.307,.55,.162,.057,.028)
      }else if(rally){
        projector(.693*s,.631,-2.308,.067)
        for(const x of [.522,.551,.58])box(g,lights.pink,s*x,.632,-2.306,.018,.11,.012)
        for(const y of [.59,.63,.67])box(g,f.bright,s*.805,y,-2.306,.066,.012,.008)
      }else{
        for(const x of [.543,.744])projector(x*s,.637,-2.308,.059)
        line(g,f.bright,[[s*.429,.587,-2.311],[s*.465,.568,-2.311],[s*.695,.568,-2.311],
          [s*.814,.569,-2.311],[s*.858,.587,-2.311]],.005)
      }
      for(let i=0;i<4;i++)box(g,lights.pink,s*.887,.6+i*.018,-2.305,.018,.009,.009)
    }
    if(rally)for(const x of [.131,.373]){
      cylinder(g,black,x*s,.525,-2.316,.112,.139)
      projector(x*s,.525,-2.39,.091,true)
      for(const n of [-1,1])box(g,trim,s*x+n*.039,.525,-2.432,.007,.158,.009)
    }
    if(nova){
      for(let i=0;i<4;i++){
        const x=s*(.645+i*.083)
        box(g,lights.pink,x,.813,2.339,.009,.116,.004).rotation.z=-s*.57
      }
      wash(g,f.rearGlow,s*.724,.889,2.361,.81,.256)
    }else if(v8){
      for(let i=0;i<3;i++){
        const x=s*(.546+i*.149)
        bezel(g,f.housing,x,.836,2.334,.123,.263,.022,[[0,-.02],[.005,.011],[.011,.012],[.016,.004]])
        for(let j=-4;j<=4;j++){
          box(g,lights.ruby,x,.836+j*.021,2.355,.06,.0026,.004)
        }
        rounded(g,f.lens,x,.836,2.348,.093,.224,.029,.014)
        wash(g,f.rearGlow,x,.836,2.365,.264,.464)
      }
    }else if(rally){
      bezel(g,f.housing,s*.813,.862,2.308,.367,.394,.044,[[0,-.045],[.008,.014],[.019,.017],[.024,.003]])
      for(let j=0;j<3;j++){
        const y=.745+.104*j
        box(g,lights.pink,.828*s,y,2.336,.238,.009,.004)
        for(let i=-4;i<=4;i++)box(g,lights.ruby,s*(.828+.028*i),y,2.339,.003,.056,.003)
      }
      rounded(g,f.lens,.816*s,.862,2.327,.316,.346,.035,.017)
      wash(g,f.rearGlow,s*.83,.865,2.352,.51,.532)
    }else{
      for(const i of [0,1]){
        const x=s*(.554+.265*i),r=i?.101:.09
        ring(g,f.housing,x,.848,2.314,r*1.05,.009)
        ring(g,f.silver,x,.848,2.318,r*1.1,.0024)
        for(let j=0;j<24;j++){
          const a=j*Math.PI/12
          box(g,lights.ruby,x+Math.cos(a)*r*.82,.848+Math.sin(a)*r*.82,2.335,
            r*.33,.003,.004).rotation.z=a
        }
        ring(g,lights.pink,x,.848,2.334,r*.7,.0025)
        ring(g,lights.red,x,.848,2.334,r*.42,.005)
        const cover=mesh(g,new T.SphereGeometry(r*1.025,32,8,0,Math.PI*2,0,Math.PI/2),f.lens,x,.848,2.318)
        cover.rotation.x=Math.PI/2
        cover.scale.y=.35
        wash(g,f.rearGlow,x,.848,2.356,.46,.46)
      }
    }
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
