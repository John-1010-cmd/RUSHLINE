import * as T from 'three'
import {box,canvasTexture,mesh} from './geometry.js'
import {seedRandom} from './track.js'

const tau=Math.PI*2
const alloy=(color,metalness=.79,roughness=.27,options={})=>
  new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,...options})

function sidewallTexture(){
  return canvasTexture(1024,1024,(c,w,h)=>{
    c.fillStyle='#28292d';c.fillRect(0,0,w,h)
    c.translate(512,512)
    const arc=(r,width,color)=>{
      c.strokeStyle=color;c.lineWidth=width
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
    }
    for(let r=361;r<506;r+=3)arc(r,1,'#15191e')
    for(const r of [363,374,392,464,477,494])arc(r,2,'#48494b')
    for(let i=0;i<112;i++){
      c.rotate(tau/112)
      c.fillStyle='#151618';c.fillRect(-3,-512,7,24)
      c.fillStyle='#444649';c.fillRect(4,-502,3,16)
    }
    function type(label,angle,size,color){
      c.save()
      c.rotate(angle-(label.length-1)*size*.58/860)
      c.font='italic 800 '+size+'px Display,sans-serif'
      c.textAlign='center'
      c.textBaseline='middle'
      for(const ch of label){
        c.fillStyle='#131419';c.fillText(ch,2,-427)
        c.fillStyle=color;c.fillText(ch,0,-429)
        c.rotate(size*.58/430)
      }
      c.restore()
    }
    type('RUSHLINE',0,59,'#babbb6')
    type('RACING  SPORT',Math.PI,45,'#909293')
    type('285/35  ZR19',Math.PI/2,28,'#777b7e')
    type('TRACK  SERIES',-Math.PI/2,25,'#73787c')
    for(const a of [0,Math.PI]){
      c.save();c.rotate(a+.52)
      for(let j=0;j<3;j++){
        c.fillStyle=j===0?'#e28b52':'#999b9d'
        c.beginPath();c.moveTo(0,-452);c.lineTo(13,-452);c.lineTo(4,-406);c.lineTo(-9,-406);c.fill()
        c.rotate(.049)
      }
      c.restore()
    }
  })
}

function rotorTexture(){
  return canvasTexture(512,512,(c,w,h)=>{
    const rand=seedRandom(529)
    c.translate(w/2,h/2)
    c.fillStyle='#9ba2a7';c.fillRect(-256,-256,512,512)
    for(let r=80;r<256;r++){
      c.strokeStyle=rand()>.4?'#4b50555c':'#ffffff70'
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
    }
    for(let j=0;j<18;j++){
      c.rotate(tau/18)
      for(let k=0;k<3;k++){
        const x=k*15,y=155+35*k
        for(const [color,offset] of [['#ffffff99',2],['#21252c',0]]){
          c.fillStyle=color;c.beginPath();c.arc(x,y+offset,5,0,tau);c.fill()
        }
      }
      c.strokeStyle='#454a50';c.lineWidth=3.6
      c.beginPath();c.moveTo(25,142);c.lineTo(62,231);c.stroke()
    }
  })
}

function tire(g,rubber,tireSide){
  const lathe=(points,mat)=>{
    const geo=new T.LatheGeometry(points.map(([r,x])=>new T.Vector2(r,x)),80)
    geo.rotateZ(-Math.PI/2)
    if(mat===tireSide){
      const {position,uv}=geo.attributes
      for(let i=0;i<position.count;i++)uv.setXY(i,.5-position.getZ(i)/.8,.5+position.getY(i)/.8)
    }
    mesh(g,geo,mat)
  }
  const tread=[[.27,-.13],[.353,-.146],[.382,-.132],[.395,-.11],[.398,-.091]]
  for(const x of [-.072,-.025,.025,.072]){
    tread.push([.398,x-.005],[.392,x-.003],[.392,x+.003],[.398,x+.005])
  }
  lathe([...tread,[.398,.09],[.396,.112],[.388,.126]],rubber)
  lathe([[.388,.126],[.379,.136],[.356,.145],[.329,.148],[.298,.146],[.276,.137],[.265,.109]],tireSide)
}

// Each spoke is a bevelled forging. The face sweeps inward from the rolled lip
// to a recessed hub. A shared wheel is cloned for the other three corners.
function spokes(g,style,id,mat){
  const design=style===1?'split':style===2?'turbine':id
  const count={gt:6,rally:10,v8:5,nova:5,split:6,turbine:14}[design]
  const split=design==='split'||design==='gt'
  const profiles={
    rally:[[-.017,.05],[-.014,.24],[-.02,.267],[.018,.267],[.012,.231],[.016,.05]],
    v8:[[-.027,.054],[-.027,.131],[-.045,.264],[.044,.264],[.027,.135],[.027,.054]],
    nova:[[-.034,.052],[-.039,.157],[-.084,.253],[-.001,.268],[.026,.155],[.024,.054]],
    turbine:[[-.012,.059],[-.01,.135],[.055,.264],[.085,.256],[.021,.127],[.012,.059]],
  }
  function forging(points,rotation){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const geo=new T.ExtrudeGeometry(shape,{depth:.027,steps:1,bevelSegments:2,bevelThickness:.004,bevelSize:.0035})
    const pos=geo.attributes.position
    for(let i=0;i<pos.count;i++){
      const t=(pos.getY(i)-.05)/.216
      pos.setZ(i,pos.getZ(i)+.117+.028*Math.sin(t*2.59)-.16*Math.abs(pos.getX(i)))
    }
    geo.rotateY(Math.PI/2)
    geo.computeVertexNormals()
    mesh(g,geo,mat).rotation.x=rotation
  }
  for(let i=0;i<count;i++){
    const a=tau*i/count
    if(split){
      const spread=style?.084:.065
      for(const s of [-1,1]){
        const shape=[[-.004,.052],[.006,.121],[spread-.025,.259],[spread,.257],[.031,.121],[.02,.052]]
        forging(shape.map(([x,y])=>[x*s,y]),a)
      }
    }else forging(profiles[design],a)
  }
}

export function wheelBuilder({cylinder,combine,rounded}){
  const dark=alloy(0x161b20,.4,.36)
  const steel=alloy(0xc6d0d5,.83,.22)
  const rubber=alloy(0x202328,.03,.68)
  const tireMap=sidewallTexture()
  const side=alloy(0xffffff,.03,.63,{map:tireMap,bumpMap:tireMap,bumpScale:.0007})
  const disc=alloy(0xffffff,.56,.4,{map:rotorTexture()})
  const red=alloy(0xe32512,.18,.23)
  const graphite=alloy(0x323a47,.62,.34)
  function caliper(parent,n){
    const g=new T.Group()
    parent.add(g)
    if(n<0)g.rotation.y=Math.PI
    g.position.z=.177
    g.rotation.x=-.14
    rounded(g,red,.094,0,0,.042,.196,.07,.019)
    rounded(g,red,.098,0,.024*n,.039,.147,.051,.012)
    for(const y of [-.062,.062])cylinder(g,dark,.116,y,0,.008,.007,'x',8)
    for(let j=-1;j<=1;j++)box(g,steel,.116,j*.019,0,.004,.011,.035).rotation.x=.35
    combine(g)
  }
  function build(id,style=0){
    const g=new T.Group()
    const ring=(mat,x,r,t)=>{mesh(g,new T.TorusGeometry(r,t,7,72),mat,x,0,0).rotation.y=Math.PI/2}
    const finish=style===1?0xf6b34e:style===2?0xe8f1ff:
      {gt:0x919cab,rally:0xffc572,nova:0x717c8b,v8:0xbac2cd}[id]
    const face=alloy(finish,.77,.215)
    tire(g,rubber,side)
    cylinder(g,dark,-.028,0,0,.279,.188,'x',64)
    cylinder(g,graphite,.069,0,0,.226,.018,'x',64)
    mesh(g,new T.CircleGeometry(.225,72),disc,.079,0,0).rotation.y=Math.PI/2
    ring(steel,.078,.224,.002)
    ring(graphite,.08,.124,.005)
    ring(dark,.147,.279,.014)
    ring(steel,.154,.284,.004)
    ring(face,.153,.266,.012)
    ring(graphite,.143,.253,.003)
    ring(rubber,.147,.368,.002)
    spokes(g,style,id,face)
    cylinder(g,graphite,.102,0,0,.123,.045,'x',48)
    cylinder(g,face,.133,0,0,.077,.037,'x',48)
    ring(dark,.15,.075,.0027)
    for(let i=0;i<5;i++){
      const a=tau*i/5+.32,y=.055*Math.cos(a),z=.055*Math.sin(a)
      cylinder(g,dark,.153,y,z,.013,.008,'x',14)
      cylinder(g,steel,.159,y,z,.009,.012,'x',6)
      cylinder(g,dark,.166,y,z,.004,.003,'x',6)
    }
    cylinder(g,dark,.162,0,0,.035,.019,'x',40)
    ring(steel,.17,.035,.0025)
    for(let j=-1;j<=1;j++)box(g,j?steel:red,.174,0,j*.013,.004,.034,.007).rotation.x=-.39
    for(let j=0;j<24;j++){
      const a=tau*j/24
      cylinder(g,steel,.165,.267*Math.cos(a),.267*Math.sin(a),.0038,.004,'x',6)
    }
    combine(g)
    return g
  }
  return {build,caliper}
}
