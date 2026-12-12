import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Batch, V, box, mesh, surface, matte, unlit } from './geometry.js'
import { carTextures } from './paint.js'
import { lerp } from './track.js'
import { cars, rivals } from './garage.js'
import { aero, details, graphics } from './parts.js'
import { finishMaterials, lamps, cockpit } from './finish.js'
import { wheelBuilder } from './wheels.js'
import { fascia } from './grilles.js'
import { coachwork, contour, doors } from './coachwork.js'
import { bodywork } from './bodywork.js'
import { gtCabin } from './gt-cabin.js'

const wheelZ=[-1.397,1.376]
const metal=(color,metalness=.65,roughness=.32)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
function rounded(parent,mat,x,y,z,w,h,l,r=.025) {
  return mesh(parent,new RoundedBoxGeometry(w,h,l,parent.userData.simple?1:2,r),mat,x,y,z)
}
function cylinder(parent,mat,x,y,z,r,l,axis='z',seg=32) {
  const part=mesh(parent,new T.CylinderGeometry(r,r,l,seg),mat,x,y,z)
  if(axis==='z')part.rotation.x=Math.PI/2
  else part.rotation.z=Math.PI/2
  return part
}
function line(parent,mat,pts,r=.008) {
  const geo=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>V(...v))),Math.max(5,pts.length*2),r,5,false)
  mesh(parent,geo,mat)
}
function combine(g) {
  g.updateMatrixWorld(true)
  const groups=new Map()
  for(const part of [...g.children]){
    if(!part.isMesh || Array.isArray(part.material))continue
    const mat=part.material
    if(!groups.has(mat))groups.set(mat,[])
    const geo=part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()
    geo.applyMatrix4(part.matrix)
    groups.get(mat).push(g.userData.curved?contour(geo,g.userData.simple?.39:.156):geo)
    part.geometry.dispose()
    part.removeFromParent()
  }
  for(const [mat,parts] of groups) {
    const m=mesh(g,mergeGeometries(parts),mat)
    m.castShadow=!mat.transparent
    m.receiveShadow=!mat.transparent
    for(const p of parts)p.dispose()
  }
}
const baseSections=[
  // length, half width, bonnet or deck height, shoulder
  [-2.272,.79,.555,.544],[-2.235,.902,.635,.64],[-2.112,.966,.706,.734],
  [-1.88,1.025,.751,.854],[-1.49,1.056,.801,.94],[-1.22,1.046,.848,.948],
  [-.94,1.001,.885,.902],[-.71,.976,.915,.889],[.12,.968,.932,.913],
  [.617,.999,.956,.96],[.94,1.05,.987,1.026],[1.27,1.09,1.002,1.069],
  [1.52,1.094,1.013,1.055],[1.88,1.068,1.036,1.049],[2.102,1.034,1.049,1.05],
  [2.213,.981,1.019,1.008],[2.24,.935,.97,.949],
]
// Keep the hatch shoulders nearly level. On the V8 the waist rises in a
// single long sweep rather than pinching in and out behind the front arch.
const flanks={
  rally:[
    [1.027,.86],[1.042,.933],[1.035,.929],[1.018,.916],[1.009,.922],[1.004,.955],
    [1.015,.982],[1.039,1.003],[1.067,1.03],[1.071,1.041],[1.064,1.052],
  ],
  v8:[
    [1.015,.838],[1.042,.936],[1.039,.947],[1.023,.932],[1.011,.92],[.999,.937],
    [1.019,.98],[1.049,1.023],[1.079,1.057],[1.09,1.068],[1.069,1.064],
  ],
}
function bodySections(id){
  const profile=flanks[id]
  if(!profile)return baseSections
  return baseSections.map(([z,w,y,h],i)=>{
    const [width,shoulder]=profile[i-3]??[w,h]
    return [z,width,y,shoulder]
  })
}
function sectionAt(crossSections,z){
  const last=crossSections.length-1
  const i=z>=crossSections[last][0]?last:Math.max(1,crossSections.findIndex(s=>s[0]>=z))
  const a=crossSections[i-1],b=crossSections[i],size=b[0]-a[0],t=(z-a[0])/size
  const before=crossSections[Math.max(0,i-2)],after=crossSections[Math.min(last,i+1)]
  // Continuous shoulder tangents keep strip reflections smooth across panels.
  return a.map((v,j)=>{
    const m0=(b[j]-before[j])/(b[0]-before[0])
    const m1=(after[j]-v)/(after[0]-a[0])
    return lerp(v,b[j],t*t*(3-2*t))+size*t*(1-t)*((1-t)*m0-t*m1)
  })
}
function panelRow([z,w,y,peak],detail){
  const d=Math.min(...wheelZ.map(center=>Math.abs(z-center)))
  const arch=d<=.45001
  const low=arch?.392+Math.sqrt(Math.max(0,.45**2-d**2)):.177
  const shoulder=peak-.061
  const half=[
    [w*.48,y-.002,z],[w*.74,y+(peak-y)*.54,z],
    [w*.832,peak-.004,z],[w*.885,peak,z],[w*.939,peak-.008,z],
    [w*.965,peak-.019,z],[w*.982,peak-.034,z],[w*.995,peak-.048,z],[w*.999,shoulder,z],
  ]
  // Follow the shoulder roll in even bands so the bright reflection across
  // a door doesn't zigzag along the diagonals of its triangles.
  const bands=detail?12:2
  for(let i=1;i<=bands;i++){
    const t=i/bands
    half.push([w*(1-.001*(2*t-1)**2),lerp(shoulder,low,.37*t),z])
  }
  half.push([w*.986,lerp(shoulder,low,.76),z],[w*(arch?.994:.964),low,z],
    [w*.80,low+(arch?.032:-.016),z])
  return [...half.map(([x,y,z])=>[-x,y,z]).reverse(),[0,y,z],...half]
}

// Arch samples are dense near a tyre and sparse on the bonnet. Compute the
// surface tangents at uniform distances so highlights don't follow the triangles.
function finishPanelNormals(geo,shape,body,{section,panelRow}){
  const normals=geo.attributes.normal,along=V(),across=V(),from=V()
  for(let i=0;i<body.length;i++){
    const z=body[i][0],row=shape[i]
    const before=panelRow(section(z-.0001)),after=panelRow(section(z+.0001))
    for(let j=1;j<row.length-1;j++){
      along.fromArray(after[j]).sub(from.fromArray(before[j]))
      across.fromArray(row[j+1]).sub(from.fromArray(row[j-1]))
      across.cross(along).normalize()
      normals.setXYZ(i*row.length+j,across.x,across.y,across.z)
    }
  }
}
function shell(g,spec,mats,helpers) {
  const {paint,black,trim}=mats
  const {section,crossSections,panelRow}=helpers
  const zs=new Set(crossSections.map(p=>p[0]))
  if(!g.userData.simple)for(let i=0;i<crossSections.length-1;i++){
    const a=crossSections[i][0],b=crossSections[i+1][0]
    const steps=Math.max(7,Math.ceil((b-a)/.045))
    for(let k=1;k<steps;k++)zs.add(lerp(a,b,k/steps))
  }
  for(const center of wheelZ)for(let i=0;i<=36;i++)zs.add(center+.45*Math.cos(i*Math.PI/36))
  for(const center of wheelZ)for(const side of [-1,1])zs.add(center+.451*side)
  const body=[...zs].sort((a,b)=>a-b).map(section)
  const shape=body.map(panelRow)
  const panels=surface(g,paint,shape)
  if(!g.userData.simple)finishPanelNormals(panels.geometry,shape,body,helpers)
  for(const n of [-1,1]) {
    for(const center of wheelZ){
      const contour=[]
      for(let i=0;i<=32;i++){
        const theta=i*Math.PI/32, z=center+.449*Math.cos(theta)
        const w=section(z)[1]
        contour.push([n*w*.995,.39+.449*Math.sin(theta),z])
      }
      if(!g.userData.simple){
        // Roll the arch back towards the tread below the axle. The jamb
        // closes the view through the rocker from a low close-up camera.
        for(const sign of [-1,1]){
          const lip=[],flange=[]
          const end=center+sign*.45
          const sill=Math.abs(end)<1
          const reach=sill?1.04:section(end)[1]*.962
          for(let j=0;j<=10;j++){
            const t=j/10,dy=.22*t
            const z=center+sign*Math.sqrt(.45**2-dy**2)
            const w=lerp(section(end)[1]*.995,reach,t)
            lip.push([n*w,.392-dy,z])
            flange.push([n*(section(end)[1]*(.996-.032*t)),.392-dy,end+sign*.052])
          }
          surface(g,paint,[lip,flange])
          if(sign<0)contour.push(...lip.slice(1))
          else contour.unshift(...lip.slice(1).reverse())
        }
      }
      line(g,trim,contour,.013)
      const inner=contour.map(([,y,z])=>[n*.72,y,z])
      surface(g,black,[contour,inner])
      cylinder(g,black,n*.78,.406,center,.43,.075,'x')
    }
    if(!g.userData.simple){
      doors(g,n,spec.id,mats,helpers)
      continue
    }
    // Simplified sills and mirrors on the other drivers.
    surface(g,paint,[
      [[n*1.04,.362,-.945],[n*.982,.257,-.714],[n*.968,.26,.43],[n*1.052,.405,.925]],
      [[n*1.045,.19,-.945],[n*1.001,.162,-.714],[n*1.015,.161,.43],[n*1.068,.194,.925]],
    ])
    surface(g,black,[
      [[n*1.05,.208,-.954],[n*1.012,.177,-.69],[n*1.02,.177,.57],[n*1.074,.204,.936]],
      [[n*1.077,.147,-.954],[n*1.063,.127,-.69],[n*1.07,.127,.57],[n*1.103,.142,.936]],
      [[n*.945,.126,-.95],[n*.94,.122,-.69],[n*.94,.122,.57],[n*.953,.139,.936]],
    ])
    const seam=[[-.79,.866],[-.795,.60],[-.734,.327],[-.589,.276],[.466,.275],[.6,.414],[.711,.792],[.69,.942]]
    line(g,trim,seam.map(([z,h])=>[n*section(z)[1]*(h<.36?.978:.999),h,z]),.006)
    rounded(g,black,n*1.001,.812,.514,.028,.044,.231,.014)
    rounded(g,paint,n*1.013,.819,.512,.038,.023,.165,.009)
    line(g,trim,[[.931*n,.895,-.758],[1.016*n,.976,-.723],[1.104*n,.991,-.782]],.028)
    rounded(g,paint,n*1.122,1.012,-.78,.25,.123,.19,.047)
    rounded(g,black,n*1.13,1.005,-.697,.22,.088,.032,.013)
  }
  box(g,black,0,.344,0,1.59,.393,4.18)
}
function tail(g,paint,black,trim,chrome,lights,tex,detail,spoiler){
  // Wraparound bumper and sculpted diffuser, under a black lamp panel.
  rounded(g,paint,0,.531,2.066,2.051,.541,.381,.139)
  rounded(g,paint,0,.376,2.023,1.998,.281,.42,.112)
  rounded(g,paint,0,.875,2.081,2.036,.345,.333,.116)
  rounded(g,black,0,.842,2.227,1.963,.289,.098,.046)
  rounded(g,trim,0,.681,2.248,1.608,.017,.018,.006)
  rounded(g,black,0,.298,2.206,1.871,.276,.148,.062)
  rounded(g,black,0,.171,2.193,2.063,.076,.205,.026)
  rounded(g,black,0,.523,2.261,.631,.209,.046,.023)
  mesh(g,new T.PlaneGeometry(.552,.144),tex.plate,0,.523,2.286)
  for(let i=-2;i<=2;i++)box(g,trim,i*.177,.232,2.27,.025,.166,.12)
  const ring=(mat,x,y,z,r,t)=>mesh(g,new T.TorusGeometry(r,t,8,36),mat,x,y,z)
  for(const n of [-1,1]){
    for(const i of [0,1]){
      const x=n*(.554+.265*i),y=.848,r=i?.101:.09
      cylinder(g,trim,x,y,2.28,r+.025,.038)
      cylinder(g,lights.ruby,x,y,2.304,r,.023)
      ring(lights.red,x,y,2.318,r*.819,.017)
      if(detail){
        ring(lights.pink,x,y,2.326,r*.835,.005)
        cylinder(g,lights.center,x,y,2.319,r*.53,.008)
        ring(lights.ruby,x,y,2.326,r*.35,.004)
      }
    }
    if(!detail)rounded(g,lights.red,n*.798,.482,2.259,.217,.032,.026,.01)
    rounded(g,lights.white,n*.358,.826,2.282,.087,.038,.013,.006)
    for(const i of [0,1]){
      const x=n*(.616+.164*i)
      cylinder(g,chrome,x,.285,2.292,.077,.122)
      cylinder(g,black,x,.285,2.356,.061,.011)
      if(detail)ring(trim,x,.285,2.363,.047,.007)
    }
    const support=box(spoiler,black,n*.714,1.157,1.945,.046,.25,.165)
    support.rotation.x=.32
    rounded(spoiler,trim,n*.713,1.052,1.913,.175,.039,.256,.014)
    const blade=rounded(spoiler,paint,n*1.082,1.295,2.02,.046,.157,.392,.019)
    blade.rotation.x=-.118
    box(spoiler,black,n*1.107,1.298,2.034,.012,.034,.241).rotation.x=-.118
  }
  if(detail){
    const foil=Array.from({length:33},(_,i)=>{
      const t=(i-16)/16
      return [[-.167,0],[-.153,.018],[-.097,.023],[.021,.019],[.14,.026],[.177,.052],[.175,.029],[.134,.005],[-.029,-.032],[-.145,-.024],[-.167,0]]
        .map(([z,y])=>[t*1.081,1.282+y+.028*t*t,2.015+z+.048*t*t])
    })
    surface(spoiler,trim,foil)
  }else{
  const wing=rounded(spoiler,trim,0,1.291,2.015,2.182,.063,.312,.03)
  wing.rotation.x=-.11
  const lip=box(spoiler,black,0,1.319,2.164,2.174,.067,.028)
  lip.rotation.x=-.25
  }
  rounded(spoiler,lights.red,0,1.301,2.186,.624,.023,.013,.004)
  for(let i=-1;i<=1;i++){
    const emblem=box(g,chrome,i*.057,.858,2.287,.036,.122,.021)
    emblem.rotation.z=-.43
  }
  if(detail) for(let j=0;j<4;j++) box(g,chrome,.528+j*.055,.624,2.257,.039,.024,.012).rotation.z=-.21
}
function nose(g,paint,trim,black,lights,section) {
  rounded(g,paint,0,.401,-2.064,1.949,.45,.413,.151)
  if(g.userData.simple)rounded(g,black,0,.338,-2.267,1.64,.22,.052,.025)
  if(g.userData.simple)rounded(g,trim,0,.174,-2.154,2.04,.079,.359,.021)
  for(const n of [-1,1]){
    if(g.userData.simple){
      rounded(g,black,n*.662,.63,-2.188,.546,.174,.139,.057).rotation.y=-n*.22
      rounded(g,lights.white,n*.662,.632,-2.244,.471,.089,.098,.039).rotation.y=-n*.22
    }
    if(g.userData.simple)box(g,paint,n*.481,.335,-2.279,.059,.218,.052).rotation.z=-n*.25
    if(!g.userData.simple){
      const seam=[-2.19,-2.14,-2.08,-2,-1.88,-1.74,-1.62,-1.49,-1.32,-1.22,-1.1,-.95,-.866]
      line(g,trim,seam.map(z=>{
        const [,width,h]=section(z)
        return [width*.48*n,h-.002,z]
      }),.004)
    }
  }
}

// Close-up forged parts are only allocated for selectable cars.
function rivalWheel(black,chrome,id){
  const g=new T.Group()
  const rubber=matte(0x181b22,{side:T.DoubleSide})
  const tyre=[[.27,-.128],[.35,-.146],[.398,-.084],[.398,.087],[.361,.146],[.274,.135],[.267,-.116]]
  mesh(g,new T.LatheGeometry(tyre.map(p=>new T.Vector2(...p)),20),rubber).rotation.z=-Math.PI/2
  mesh(g,new T.TorusGeometry(.284,.013,6,20),chrome,.138).rotation.y=Math.PI/2
  cylinder(g,black,0,0,0,.277,.216,'x',20)
  cylinder(g,chrome,.151,0,0,.055,.017,'x')
  const count=id==='rally'?10:6
  for(let j=0;j<count;j++){
    const a=j*Math.PI*2/count
    box(g,chrome,.138,Math.cos(a)*.169,Math.sin(a)*.169,.039,.234,.042).rotation.x=a
  }
  combine(g)
  return g
}

// At distance the whole opponent is one draw call, including wheels and rear lamps.
function distantCar(root,color,material,id) {
  const b=new Batch(),dark=0x151d27
  b.block(V(0,.575,0),2.01,.803,4.36,color)
  b.block(V(0,.842,2.19),1.97,.27,.05,dark)
  b.block(V(0,.266,2.182),1.92,.215,.05,dark)
  b.block(V(0,.525,2.2),.54,.151,.018,0xfff3cd)
  const rally=id==='rally',height=rally?1.66:id==='nova'?1.279:1.43
  const back=rally?1.68:.65
  if(id!=='v8')b.block(V(0,rally?1.69:id==='nova'?1.137:1.295,rally?1.78:2),2.12,.078,.32,dark)
  b.block(V(0,height,(back-.29)/2),1.52,.055,back+.29,color)
  for(const n of [-1,1]){
    b.quad(V(-.76,height,n>0?back:-.29),V(.76,height,n>0?back:-.29),
      V(.9,.966,n>0?back+.5:-1.1),V(-.9,.966,n>0?back+.5:-1.1),0x182d43)
    b.quad(V(.76*n,height,-.29),V(.76*n,height,back),V(.9*n,.97,back+.5),V(.9*n,.97,-1.1),0x172a40)
    if(id==='gt')b.block(V(n*.71,1.15,1.94),.054,.3,.18,dark)
    for(const z of wheelZ)b.block(V(n*.89,.391,z),.284,.777,.81,dark)
    for(const x of [.55,.82])b.block(V(x*n,.85,2.23),.188,.18,.022,0xff2119)
  }
  if(id==='nova')b.block(V(0,.88,2.24),1.92,.065,.049,0xff3121)
  return b.finish(root,material,false)
}

export function createCars(){
  const textures=cars.map(spec=>carTextures(spec))
  const trim=metal(0x202634,.47,.32),black=matte(0x10131a,{side:T.DoubleSide}),chrome=metal(0xd7d9d4,.83,.18)
  const finish=finishMaterials()
  const darkGlass=metal(0x102034,.14,.225)
  // Only the outward face catches light. The far window behind a seat
  // shouldn't reflect a second, flipped copy of the overhead softboxes.
  const tint=unlit(0x0b1621,{side:T.BackSide,transparent:true,opacity:.81,depthWrite:false})
  const glazing=new T.MeshStandardMaterial({
    color:0x081421,metalness:0,roughness:.128,envMapIntensity:.43,
    transparent:true,opacity:.745,depthWrite:false,
  })
  glazing.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 sight=normalize(vViewPosition);
      float edge=pow(1.0-clamp(dot(normal,sight),0.,1.),4.);
      vec3 reflected=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
      float sky=smoothstep(-.12,.76,reflected.y);
      // Compress only the studio glare, preserving the view of the interior.
      outgoingLight-=.76*reflectedLight.directSpecular;
      outgoingLight=outgoingLight/(1.+outgoingLight*2.8);
      outgoingLight+=mix(vec3(.002,.005,.009),vec3(.030,.056,.085),sky)*(.44+edge);
      diffuseColor.a+=.28*edge;
      #include <opaque_fragment>
    `)
  }
  const ruby=metal(0x980816,.23,.31),center=unlit(0x640714),white=unlit(0xfffdef),pink=unlit(0xffab86)
  const wheels=new Map(),forged=wheelBuilder({rounded,cylinder,combine})
  const farMaterial=matte(0xffffff,{vertexColors:true,side:T.DoubleSide})
  function buildCar({color,model},detail){
    const spec=cars[model],tex=textures[model]
    const key=spec.id+detail
    if(!wheels.has(key))wheels.set(key,detail?forged.build(spec.id):rivalWheel(black,chrome,spec.id))
    const glass=detail?glazing:darkGlass
    const paint=new T.MeshPhysicalMaterial({color,roughness:.237,metalness:detail?.365:.21,clearcoat:.95,
      clearcoatRoughness:.124,side:T.DoubleSide,envMapIntensity:detail?1.01:.76})
    const red=unlit(0xff2619,{toneMapped:false})
    const lights={red,ruby,center,white,pink}
    const root=new T.Group(),body=new T.Group(),rims=[]
    const spoiler=detail?new T.Group():body
    if(detail)body.add(spoiler)
    const mats={paint,trim,glass,black,chrome,lights,tex,spoiler,finish}
    const crossSections=bodySections(spec.id),section=z=>sectionAt(crossSections,z)
    const helpers={line,rounded,cylinder,combine:join,section,crossSections,panelRow:row=>panelRow(row,detail)}
    root.add(body)
    root.scale.set(...spec.scale)
    body.userData.simple=!detail
    body.userData.curved=spoiler.userData.curved=true
    const {bend,form}=coachwork(spec.id,spec.scale)
    function join(g){g.userData.curved=true;combine(g)}
    shell(body,spec,mats,helpers)
    if(spec.id==='gt'){
      gtCabin(body,mats,helpers)
      tail(body,paint,black,trim,chrome,lights,tex,detail,spoiler)
    }else bodywork(body,spec,mats,helpers)
    nose(body,paint,trim,black,lights,section)
    let wings,wraps
    if(detail){
      fascia(body,spec,mats,helpers)
      details(body,spec,mats,helpers)
      lamps(body,spec,mats,helpers)
      cockpit(body,spec,mats,helpers)
      combine(spoiler)
      wings=[spoiler,...aero(body,spec,mats,helpers)]
      wraps=graphics(body,spec,section,tex,join)
      for(const g of [...wings.slice(1),...wraps.slice(1)])g.visible=false
    }
    combine(body)
    body.traverse(node=>{if(node.isMesh)bend(node.geometry)})
    if(detail){
      // Transmitted light crosses the far pane first. Share the mesh and
      // use a single absorbing layer behind the seats, without a second glare.
      const window=body.children.find(part=>part.material===glazing)
      mesh(body,window.geometry,tint).renderOrder=-1
    }
    function mount(rim,code){
      const parts=wheels.get(code)
      const install=template=>{
        const wheel=template.clone()
        wheel.rotation.y=rim.n<0?Math.PI:0
        rim.steer.add(wheel)
        return wheel
      }
      rim.wheel=install(detail?parts.showroom:parts)
      if(detail)rim.racing=install(parts.racing)
    }
    for(const n of [-1,1])for(const z of wheelZ){
      const steer=new T.Group()
      root.add(steer)
      steer.position.set(n*(z>0?.931:.894),.396,z)
      // Cancel the body proportions outside the rolling transform so tyres
      // remain circular at speed, including while the brake disc rotates.
      steer.scale.set(spec.scale[1]/spec.scale[0],1,spec.scale[1]/spec.scale[2])
      const rim={steer,n,front:z<0}
      mount(rim,key)
      if(detail)rim.caliper=forged.caliper(steer,n,spec)
      rims.push(rim)
    }
    mesh(root,new T.PlaneGeometry(3.35,6.63),tex.ao,0,.028,0).rotation.x=-Math.PI/2
    const fire=[]
    const exhaust={gt:[.616,.285,2.36],rally:[.762,.296,2.41],nova:[.748,.572,2.354],v8:[.738,.285,2.422]}[spec.id]
    form(...exhaust,V()).toArray(exhaust)
    for(const n of [-1,1])for(const i of (spec.id==='gt'&&detail?[0,1]:[0])){
      const mat=unlit(i?0x9ffaff:0x18beff,{transparent:true,opacity:.81,blending:T.AdditiveBlending,depthWrite:false})
      const f=mesh(root,new T.ConeGeometry(spec.id==='gt'?.078:.097,.78,10),mat,n*(exhaust[0]+i*.147),exhaust[1],exhaust[2]+.39)
      f.rotation.x=Math.PI/2
      f.visible=false;fire.push(f)
    }
    const far=detail?null:distantCar(root,color,farMaterial,spec.id)
    let current=0
    function configure({color,wing,wheel,wrap}){
      paint.color.set(color)
      const black=color===0x242c38,pearl=color===0xf6f7f4
      paint.metalness=black?.78:pearl?.46:.65
      paint.roughness=spec.id==='rally'?.304:pearl?.24:.202
      paint.clearcoat=1
      paint.clearcoatRoughness=spec.id==='rally'?.153:.101
      paint.color.multiplyScalar(black?1.35:pearl?.81:.84)
      wings.forEach((g,i)=>g.visible=i===wing)
      wraps.forEach((g,i)=>g.visible=i===wrap)
      if(current===wheel)return
      current=wheel
      const code=wheel?key+'sport'+wheel:key
      if(!wheels.has(code))wheels.set(code,forged.build(spec.id,wheel))
      for(const rim of rims){
        rim.steer.remove(rim.wheel,rim.racing)
        mount(rim,code)
      }
    }
    return {root,body,paint,red,rims,fire,far,spec,exhaust,configure}
  }
  const garage=new Map()
  return {
    bots:rivals.map(r=>buildCar(r,false)),
    getPlayer(model){
      if(!garage.has(model))garage.set(model,buildCar({model,color:cars[model].color},true))
      return garage.get(model)
    },
  }
}
