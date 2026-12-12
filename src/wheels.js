import * as T from 'three'
import {box,canvasTexture,mesh,surface} from './geometry.js'
import {seedRandom} from './track.js'

const tau=Math.PI*2
const alloy=(color,metalness=.79,roughness=.27,options={})=>
  new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...options})

// Keep the rolling radius fixed at .398 m. A larger wheel leaves less rubber
// above the bead. Each tyre wraps a slim rectangular map around the sidewall.
const compounds={
  gt:{rim:.289,grooves:[-.072,-.025,.025,.072],blocks:72,badge:'SPORT  GT',series:'285/35 ZR20'},
  rally:{rim:.248,grooves:[-.035,.035],blocks:36,badge:'GRAVEL  R2',series:'265/55 R17'},
  nova:{rim:.324,grooves:[-.059,.059],blocks:60,badge:'SPEED  X',series:'305/25 ZR23'},
  v8:{rim:.268,grooves:[-.061,0,.061],blocks:54,badge:'GRAND TOURING',series:'295/45 R18'},
}

function sidewallTexture(id){
  const {rim,badge,series,blocks}=compounds[id]
  const rally=id==='rally',classic=id==='v8',slick=id==='nova'
  const map=canvasTexture(2048,128,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,0,h)
    for(const [t,color] of [[0,'#16181a'],[.27,'#26272a'],[.5,'#303033'],[.82,'#232427'],[1,'#101114']])gradient.addColorStop(t,color)
    c.fillStyle=gradient;c.fillRect(0,0,w,h)
    for(let y=1;y<h;y+=3){
      c.fillStyle='#14171966';c.fillRect(0,y,w,1)
    }
    for(const y of [23,98,116]){
      c.fillStyle='#0e1014';c.fillRect(0,y,w,2)
      c.fillStyle='#54575b';c.fillRect(0,y+2,w,1)
    }
    if(classic){
      // A single redline and raised ivory lettering distinguish the V8.
      c.fillStyle='#c53d2e';c.fillRect(0,14,w,5)
      c.fillStyle='#ed6d45';c.fillRect(0,14,w,1)
    }else{
      for(let i=0;i<blocks;i++){
        const x=i*w/blocks,b=rally?15:4
        c.fillStyle='#111318';c.fillRect(x,0,b,rally?21:14)
        c.fillStyle='#484b4e';c.fillRect(x+b,0,2,13)
        if(rally){
          c.fillStyle='#3c4144';c.fillRect(x+b+3,2,w/blocks-b-8,12)
          c.fillStyle='#111418';c.fillRect(x+b+12,2,3,8)
        }
      }
    }
    const cap=(.388-rim)*970
    function label(msg,x,fraction,color){
      c.save();c.translate(x,60);c.scale(1,h/cap)
      c.font=(classic?'bold ':'italic 800 ')+Math.round(cap*fraction)+'px '+(classic?'Arial, sans-serif':'Display, sans-serif')
      c.textAlign='center';c.textBaseline='middle'
      c.fillStyle='#0b0c11';c.fillText(msg,1.5,2,377)
      c.fillStyle=color;c.fillText(msg,0,0,377)
      c.restore()
    }
    for(let i=0;i<4;i++){
      const x=w*(i+.5)/4
      if(i%2)label(i===3?series:'RUSHLINE  /  '+id.toUpperCase(),x,.32,'#77797b')
      else label(i===2?'RUSHLINE':badge,x,classic?.42:.56,rally?'#ffe1a1':classic?'#e2dcca':slick?'#797c82':'#999b98')
      if(classic)continue
      for(let j=-9;j<=9;j++){
        c.save();c.translate(x+256+j*6,43);c.transform(1,0,-.25,1,0,0)
        c.fillStyle=rally?'#585454':'#484a4d';c.fillRect(0,0,2,39)
        c.restore()
      }
      if(i%2===0)for(let j=0;j<3;j++){
        c.save();c.translate(x+141+j*15,41);c.transform(1,0,-.33,1,0,0)
        c.fillStyle=rally?'#e7ad51':slick?'#70b4e0':j?'#abacae':'#ea5d37'
        c.fillRect(0,0,9,38);c.restore()
      }
    }
  })
  map.wrapS=T.RepeatWrapping
  return map
}

function treadTexture(id){
  // Six staggered tread blocks per repeat, from gravel lugs to a semi-slick.
  const map=canvasTexture(256,320,(c,w,h)=>{
    c.fillStyle='#242526';c.fillRect(0,0,w,h)
    const rand=seedRandom(331)
    for(let i=0;i<4200;i++){
      c.fillStyle=rand()<.5?'#17181a80':'#4444467d'
      c.fillRect(rand()*w,rand()*h,1,1)
    }
    for(let i=-1;i<=6;i++)for(const sign of [-1,1]){
      c.save()
      c.translate(i*w/6+(sign<0?16:0),h/2);c.scale(1,sign)
      const gap={gt:7,rally:12,v8:5,nova:3}[id]
      for(const [width,color] of [[gap+3,'#37383a'],[gap,'#0d0e11'],[gap*.6,'#07080a']]){
        c.lineWidth=width;c.strokeStyle=color
        c.beginPath();c.moveTo(0,160)
        if(id==='rally'){
          c.lineTo(0,98);c.lineTo(19,84);c.lineTo(19,35)
          c.moveTo(7,38);c.lineTo(-8,0)
        }else if(id==='v8'){
          c.lineTo(2,107);c.lineTo(28,68)
          c.moveTo(12,68);c.lineTo(27,28);c.lineTo(25,0)
        }else if(id==='nova'){
          c.quadraticCurveTo(0,103,36,84)
        }else{
          c.lineTo(0,124);c.quadraticCurveTo(0,98,19,80)
          c.moveTo(2,75);c.lineTo(32,36)
        }
        c.stroke()
      }
      c.restore()
    }
  })
  map.wrapS=T.RepeatWrapping;map.repeat.x=compounds[id].blocks/6
  return map
}

function rotorTexture(){
  return canvasTexture(512,512,(c,w,h)=>{
    const rand=seedRandom(529)
    c.translate(w/2,h/2)
    const swept=c.createRadialGradient(0,0,100,0,0,256)
    for(const [t,color] of [[0,'#212329'],[.21,'#534d46'],[.3,'#978f82'],[.54,'#807e78'],[.91,'#a59f91'],[1,'#646566']])swept.addColorStop(t,color)
    c.fillStyle=swept;c.fillRect(-256,-256,512,512)
    for(let r=80;r<256;r++){
      c.strokeStyle=rand()>.4?'#28283048':'#ffffff47'
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
    }
    for(let j=0;j<24;j++){
      c.rotate(tau/24)
      for(let k=0;k<4;k++){
        const x=k*(4+k*1.4),y=152+26*k
        for(const [color,offset,r] of [['#fff4dfbf',1.5,4.6],['#423f3a',0,4.5],['#101115',0,3.4]]){
          c.fillStyle=color;c.beginPath();c.arc(x,y+offset,r,0,tau);c.fill()
        }
      }
      if(j%2===0){
        c.strokeStyle='#3c3835';c.lineWidth=3
        c.beginPath();c.moveTo(18,147);c.quadraticCurveTo(31,204,66,231);c.stroke()
      }
    }
  })
}

function revolve(g,mat,points,segments=80){
  const geo=new T.LatheGeometry(points.map(([r,x])=>new T.Vector2(r,x)),segments)
  geo.rotateZ(-Math.PI/2)
  return mesh(g,geo,mat).geometry.attributes
}

function tire(g,id,{rubber,side}){
  const {rim,grooves,blocks}=compounds[id]
  const rally=id==='rally',segments=rally?blocks*4:80
  const groove=rally?.008:id==='nova'?.003:.005
  const tread=[[rim-.022,-.13],[.353,-.146],[.382,-.132],[.395,-.11],[.398,-.091]]
  for(const x of grooves){
    tread.push([.398,x-groove],[.398-groove,x-groove*.6],[.398-groove,x+groove*.6],[.398,x+groove])
  }
  tread.push([.398,.09],[.396,.112],[.388,.126])
  const belt=revolve(g,rubber,tread,segments)
  for(let i=0;i<belt.position.count;i++){
    const x=belt.position.getX(i)
    belt.uv.setY(i,.5+x/.292)
    if(rally&&Math.abs(x)>.08&&Math.abs(x)<.12){
      // A true stepped shoulder silhouettes the gravel blocks at grazing angles.
      const notch=(Math.floor(i/tread.length)+(x<0?2:0))%4===0
      if(notch){
        belt.position.setY(i,belt.position.getY(i)*.973)
        belt.position.setZ(i,belt.position.getZ(i)*.973)
      }
    }
  }
  const r=t=>rim+(.388-rim)*t
  const bulge=({rally:.158,gt:.148,nova:.145,v8:.153})[id]
  const {position,uv}=revolve(g,side,[[.388,.126],[r(.91),.136],[r(.68),bulge-.003],[r(.41),bulge],
    [r(.13),.146],[r(.06),.149],[rim,.147],[rim-.013,.137],[rim-.024,.109]])
  for(let i=0;i<position.count;i++){
    const radius=Math.hypot(position.getY(i),position.getZ(i))
    uv.setXY(i,1.375-uv.getX(i),(radius-rim)/(.388-rim))
  }
}

// Each section gives the radius, lateral sweep and half width of a spoke.
// The turned face and darker pockets share edges but keep independent normals.
function spokes(g,style,id,face,pocket,steel){
  const design=style===1?'split':style===2?'turbine':id
  const count={gt:6,rally:10,v8:5,nova:5,split:6,turbine:14}[design]
  const split=design==='split'||design==='gt'
  const sections={
    gt:[[.065,.012,.016],[.104,.014,.014],[.142,.024,.011],[.205,.045,.010],[.249,.057,.012],[.264,.06,.016]],
    split:[[.065,.013,.016],[.104,.021,.012],[.142,.035,.011],[.205,.057,.010],[.249,.069,.011],[.261,.073,.016]],
    rally:[[.065,0,.02],[.091,0,.015],[.154,0,.012],[.216,0,.012],[.251,0,.016],[.269,0,.025]],
    v8:[[.065,0,.032],[.099,0,.026],[.161,0,.022],[.22,0,.029],[.253,0,.043],[.269,0,.048]],
    nova:[[.065,0,.029],[.098,.002,.024],[.157,.012,.026],[.22,.035,.033],[.248,.046,.041],[.261,.049,.044]],
    turbine:[[.065,0,.013],[.113,.001,.012],[.157,-.011,.014],[.21,-.037,.016],[.251,-.062,.017],[.266,-.071,.021]],
  }
  const wide=design==='nova'||design==='v8'
  for(let i=0;i<count;i++)for(const sign of split?[-1,1]:[1]){
    const rows=sections[design].map(([r,sweep,w],j)=>{
      const z=sweep*sign,x=[.132,.14,.155,.166,.16,.143][j]
      const edge=Math.min(.004,w*.24)
      // Cut the spoke ends along the rim arc, including the wide swept tips.
      const radius=Math.min(r,.262)
      const point=(p,d)=>[x-d-p*(design==='nova'?.32:.1),Math.sqrt(radius**2-(z+p)**2),z+p]
      return [
        point(-w,.03),point(-w,.005),point(-w+edge,0),
        point(-w*.24,.001),point(0,wide?.007:.001),point(w*.24,.001),
        point(w-edge,0),point(w,.005),point(w,.03),
      ]
    })
    function cut(mat,...indices){
      const strip=rows.map(row=>indices.map(k=>row[k]))
      surface(g,mat,strip,true).rotation.x=tau*i/count
    }
    cut(pocket,7,8,0,1)
    cut(style===1||design==='rally'?face:steel,1,2)
    if(wide){
      cut(face,2,3);cut(pocket,3,4,5);cut(face,5,6)
    }else cut(face,2,4,6)
    cut(face,6,7)
  }
}

function caliperTexture(){
  return canvasTexture(512,160,(c,w,h)=>{
    c.fillStyle='#c61509';c.fillRect(0,0,w,h)
    c.fillStyle='#fff7e7';c.font='italic 800 72px Display, sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.fillText('RUSHLINE',256,80)
  })
}

export function wheelBuilder({cylinder,combine,rounded}){
  const dark=alloy(0x101418,.4,.36)
  const steel=alloy(0xd8dcd9,.86,.167)
  const tires=new Map()
  function rubberFor(id){
    if(!tires.has(id)){
      const tread=treadTexture(id),wall=sidewallTexture(id)
      tires.set(id,{
        rubber:alloy(0xffffff,.015,.72,{map:tread,bumpMap:tread,bumpScale:.002}),
        side:alloy(0xffffff,.03,.63,{map:wall,bumpMap:wall,bumpScale:.0007}),
      })
    }
    return tires.get(id)
  }
  const disc=alloy(0xffffff,.65,.41,{map:rotorTexture()})
  const red=alloy(0xffffff,.22,.22,{map:caliperTexture()})
  const graphite=alloy(0x303741,.68,.33)
  function caliper(parent,n,spec){
    const g=new T.Group()
    parent.add(g)
    if(n<0)g.rotation.y=Math.PI
    const k=compounds[spec.id].rim/.289
    g.scale.set(spec.scale[1]/spec.scale[0],k,k*spec.scale[1]/spec.scale[2])
    g.position.z=.181*g.scale.z
    // Both calipers stay fixed to the steering knuckle while the rotors spin.
    const casting=rounded(g,red,.095,0,0,.04,.205,.079,.017)
    const {position,uv,normal}=casting.geometry.attributes
    const norm=new T.Vector3()
    for(let i=0;i<position.count;i++){
      const y=position.getY(i),z=position.getZ(i)
      uv.setXY(i,.5+y/.184,.5+z/.065)
      // Curve the housing around the brake disc, keeping the enamel lettering straight.
      position.setZ(i,z-n*2.35*y*y)
      norm.fromBufferAttribute(normal,i)
      norm.y+=n*4.7*y*norm.z
      norm.normalize()
      normal.setXYZ(i,norm.x,norm.y,norm.z)
    }
    for(const s of [-1,1]){
      cylinder(g,dark,.114,s*.077,-.014*n,.009,.005,'x',12)
      cylinder(g,steel,.117,s*.077,-.014*n,.0055,.004,'x',6)
      box(g,dark,.095,s*.055,.034*n,.026,.043,.012).rotation.x=-.26*n*s
    }
    box(g,steel,.102,0,.046*n,.013,.052,.011)
    combine(g)
    return g
  }

  // The chase camera only sees a few pixels across the tyre wall. Retain
  // the actual rim size, spoke pattern, lettering and tread, omit fasteners.
  function racingWheel(id,style,face){
    const g=new T.Group(),{rubber,side}=rubberFor(id)
    const radius=compounds[id].rim,k=radius/.289
    const belt=revolve(g,rubber,[[radius-.01,-.13],[.365,-.144],[.398,-.084],
      [.398,.09],[.388,.126]],32)
    for(let i=0;i<belt.uv.count;i++)belt.uv.setY(i,.5+belt.position.getX(i)/.292)
    const wall=revolve(g,side,[[.388,.126],[(.388+radius)/2,.15],[radius,.147]],32)
    for(let i=0;i<wall.uv.count;i++)wall.uv.setXY(i,1.375-wall.uv.getX(i),1-wall.uv.getY(i))
    const alloyGroup=new T.Group()
    cylinder(alloyGroup,graphite,0,0,0,.284,.218,'x',32)
    cylinder(alloyGroup,face,.13,0,0,.072,.03,'x',16)
    revolve(alloyGroup,face,[[.289,.12],[.289,.156],[.257,.159],[.252,.109]],32)
    spokes(alloyGroup,style,id,face,graphite,steel)
    combine(alloyGroup)
    for(const m of [...alloyGroup.children]){
      m.geometry.scale(1,k,k)
      g.add(m)
    }
    combine(g)
    return g
  }
  function build(id,style=0){
    const g=new T.Group()
    const ring=(mat,x,r,t)=>{mesh(g,new T.TorusGeometry(r,t,5,r>.2?72:40),mat,x,0,0).rotation.y=Math.PI/2}
    const finish=style===1?0xeab762:style===2?0xd9e1e8:
      {gt:0x9ea7b2,rally:0xdbab67,nova:0x8993a0,v8:0xc2c5c7}[id]
    const face=alloy(finish,.83,.214)
    const tireGroup=new T.Group()
    tire(tireGroup,id,rubberFor(id))
    const k=compounds[id].rim/.289
    cylinder(g,dark,-.028,0,0,.279,.188,'x',64)
    cylinder(g,graphite,.069,0,0,.229,.018,'x',64)
    mesh(g,new T.CircleGeometry(.229,80),disc,.079,0,0).rotation.y=Math.PI/2
    ring(steel,.078,.228,.002)
    revolve(g,graphite,[[.125,.079],[.126,.084],[.116,.089],[.091,.09],[.082,.112],[.074,.116]],56)
    ring(steel,.085,.119,.0018)
    for(let j=0;j<12;j++){
      const a=tau*(j+.5)/12,y=.106*Math.cos(a),z=.106*Math.sin(a)
      cylinder(g,dark,.09,y,z,.008,.004,'x',10)
      cylinder(g,steel,.093,y,z,.005,.005,'x',6)
    }
    // Stepped barrel, diamond-cut rim and a darker recessed fastener bed.
    revolve(g,graphite,[[.286,.127],[.289,.145],[.287,.151],[.277,.153],[.265,.154],[.254,.15],[.252,.124],[.251,.058]])
    revolve(g,steel,[[.288,.143],[.288,.151],[.285,.157],[.282,.158],[.28,.154],[.28,.151]])
    revolve(g,face,[[.268,.15],[.267,.161],[.262,.165],[.258,.165],[.253,.157],[.252,.149]])
    spokes(g,style,id,face,graphite,steel)
    cylinder(g,graphite,.115,0,0,.078,.03,'x',48)
    revolve(g,face,[[.078,.121],[.078,.135],[.075,.142],[.055,.14],[.036,.144],[.028,.143]],56)
    ring(dark,.14,.073,.0021)
    for(let i=0;i<5;i++){
      const a=tau*i/5+.32,y=.055*Math.cos(a),z=.055*Math.sin(a)
      cylinder(g,dark,.14,y,z,.014,.007,'x',16)
      cylinder(g,steel,.145,y,z,.0095,.011,'x',6)
      cylinder(g,dark,.151,y,z,.004,.002,'x',6)
    }
    cylinder(g,dark,.141,0,0,.035,.019,'x',40)
    ring(steel,.15,.035,.0022)
    for(let j=-1;j<=1;j++)box(g,steel,.152,0,j*.013,.004,.034,.007).rotation.x=-.39
    for(let j=0;j<24;j++){
      const a=tau*j/24
      const y=.274*Math.cos(a),z=.274*Math.sin(a)
      cylinder(g,dark,.154,y,z,.0046,.004,'x',8)
      cylinder(g,steel,.156,y,z,.0032,.004,'x',6)
    }
    // The same hardware follows the rim diameter. Keep the tyre diameter fixed.
    for(const part of g.children){
      part.position.y*=k;part.position.z*=k
      part.geometry.applyQuaternion(part.quaternion).scale(1,k,k)
      part.quaternion.identity()
      if(id==='v8'){
        const pos=part.geometry.attributes.position
        for(let i=0;i<pos.count;i++){
          const r=Math.hypot(pos.getY(i),pos.getZ(i))/k
          pos.setX(i,pos.getX(i)+.031*T.MathUtils.smoothstep(r,.251,.277))
        }
        part.geometry.computeVertexNormals()
      }
    }
    g.add(...tireGroup.children.slice())
    combine(g)
    const racing=racingWheel(id,style,face)
    racing.visible=false
    return {showroom:g,racing}
  }
  return {build,caliper}
}
