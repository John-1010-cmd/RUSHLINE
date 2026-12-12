import * as T from 'three'
import {Batch,canvasTexture,mesh,unlit} from './geometry.js'
import {sample,at} from './track.js'

const signs=[
  [65,'夜雨高速','NIGHT EXPRESS'],
  [713,'金融中心','FINANCIAL DISTRICT'],
  [1887,'海湾大桥','BAY BRIDGE'],
  [3150,'临港码头','LINGANG PORT'],
  [4838,'西区立交','WEST INTERCHANGE'],
  [5760,'计时线','TIMING LINE'],
]

// One atlas for the bilingual retroreflective panels and their LED lane lights.
function signAtlas(){
  return canvasTexture(1024,216*signs.length,c=>{
    c.textAlign='center'
    c.lineJoin='round'
    for(const [i,[,cn,en]] of signs.entries()){
      const enamel=c.createLinearGradient(0,0,0,216)
      enamel.addColorStop(0,'#107c78');enamel.addColorStop(.42,'#006067')
      enamel.addColorStop(1,'#003c51')
      c.fillStyle=enamel;c.fillRect(0,0,1024,216)
      c.lineWidth=5;c.strokeStyle='#c5faf5';c.strokeRect(9,9,748,198)
      c.fillStyle='#093e4b';c.fillRect(0,0,1024,4)
      c.fillStyle='#f4ffff';c.fillRect(38,43,132,129)
      c.fillStyle='#bb371c';c.fillRect(42,47,124,29)
      c.fillStyle='#00564b';c.fillRect(42,76,124,92)
      c.fillStyle='#fff';c.font='600 23px Label, sans-serif'
      c.fillText('EXPRESS',104,70)
      c.font='600 84px Label, sans-serif';c.fillText('R7',104,153)
      c.shadowColor='#80f4ff';c.shadowBlur=5
      c.font='bold 89px "Microsoft YaHei", "PingFang SC", sans-serif'
      c.fillText(cn,399,111,380)
      c.font='600 52px Label, sans-serif'
      c.fillText(en,399,174,392)
      c.beginPath()
      for(const [x,y] of [[675,40],[729,105],[690,92],[690,171],[660,171],[660,92],[621,105]])c.lineTo(x,y)
      c.fill()
      c.shadowBlur=0
      c.fillStyle='#081420';c.fillRect(766,0,258,216)
      c.fillStyle='#ff632c'
      for(let j=0;j<3;j++){
        const x=785+j*13
        c.beginPath();c.moveTo(x,88);c.lineTo(x+9,88)
        c.lineTo(x+27,42);c.lineTo(x+18,42);c.fill()
      }
      c.fillStyle='#fff';c.font='italic 800 61px Display, sans-serif'
      c.fillText('RUSHLINE',919,88,157)
      c.fillStyle='#294761';c.fillRect(780,106,230,3)
      c.shadowColor='#15ffa1';c.shadowBlur=12
      c.lineWidth=9;c.strokeStyle='#65ffd0'
      for(const x of [824,895,966]){
        c.beginPath();c.moveTo(x,131);c.lineTo(x,180)
        c.moveTo(x-24,156);c.lineTo(x,180);c.lineTo(x+24,156);c.stroke()
      }
      c.shadowBlur=0
      c.fillStyle='#0010255e'
      for(let y=112;y<206;y+=4)c.fillRect(780,y,230,1)
      c.translate(0,216)
    }
  })
}

function gantries(group,metal){
  const frame=new Batch(),coords=[],uv=[],indices=[]
  for(const [i,[d]] of signs.entries()){
    const q=sample(d),p=(x,y,z=0)=>at(q,x,y,z)
    const beam=(x,y,z,w,h,l,c)=>frame.block(p(x,y,z),w,h,l,c,q.yaw)
    for(const s of [-1,1]){
      beam(s*8.95,3.9,0,.46,9,1.08,0x30435a)
      beam(s*8.95,4,-.56,.27,7.6,.06,0x6988a6)
      beam(s*8.95,1,0,.87,2.4,1.54,0x1c2b41)
      for(let j=0;j<3;j++)beam(s*8.95,1.23+j*.33,-.79,.82,.12,.06,0xffb549)
      frame.rod(p(s*8.95,4.27),p(s*7.05,6.37),.16,.16,0x48637b,5)
    }
    for(const y of [6.12,8.82])beam(0,y,0,18.5,.26,1.35,0x465a71)
    for(let j=0;j<14;j++){
      const x=-9+j*18/14
      frame.rod(p(x,j%2?8.82:6.12,.31),p(x+18/14,j%2?6.12:8.82,.31),.09,.09,0x526e85,4)
    }
    beam(0,7.57,-.57,17.24,3.85,.53,0x132235)
    for(const y of [5.68,9.47])beam(0,y,-.84,17.25,.11,.22,0x7897aa)
    for(const x of [-6,-2,2,6]){
      beam(x,5.56,-.66,2.62,.16,.62,0x143048)
      beam(x,5.5,-.91,2.3,.09,.23,0xbbfaff)
    }
    const k=coords.length/3
    for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){
      coords.push(...p(x*8.5,5.78+y*3.58,-.86))
      uv.push((x+1)/2,1-(i+1-y)/signs.length)
    }
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  frame.finish(group,metal,false)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  mesh(group,geo,unlit(0xffffff,{map:signAtlas()}))
}

// Tapered portal legs with recessed lighting on the approach and departure faces.
function tower(b,d,back,front){
  const q=sample(d),p=(x,y,z=0)=>at(q,x,y,z)
  const beam=(x,y,z,w,h,l,c)=>b.block(p(x,y,z),w,h,l,c,q.yaw)
  // Height, lateral centre, half width. The tops are open between the masts.
  const profile=[[-3,12.28,1.72],[11,14.4,1.54],[43,3.4,1.26],[73,3.4,1.26],[78,3.4,.75]]
  for(const s of [-1,1]){
    beam(s*12.28,-q.y*.5-1,0,4.1,q.y+6,6.5,0x233952)
    for(let j=1;j<profile.length;j++){
      const [ay,ax,aw]=profile[j-1],[by,bx,bw]=profile[j]
      const a=(edge,z)=>p(s*(ax+edge*aw),ay,z)
      const h=(edge,z)=>p(s*(bx+edge*bw),by,z)
      for(const n of [-1,1]){
        b.quad(a(n,-2),a(n,2),h(n,2),h(n,-2),n<0?0x507290:0x263f65)
        const bands=[[-1,-.81,0x8bbdd4],[-.81,-.52,0xe2ffff],[-.52,.52,0x324e72],
          [.52,.75,0x39cfee],[.75,1,0x648cb5]]
        for(const [u,v,c] of bands)b.quad(a(u,n*2),a(v,n*2),h(v,n*2),h(u,n*2),c)
      }
    }
    beam(s*3.4,78,0,1.58,.26,4,0x53dcff)
    beam(s*3.4,78.64,0,.82,1.04,.82,0xff563e)
    for(const n of [-1,1])for(let j=0;j<14;j++){
      const t=j/13,offset=24+t*((n>0?front:back)-24)
      const anchor=sample(d+n*offset)
      const a=at(anchor,s*11.15,.91),h=p(s*3.4,44+t*28,n*1.95)
      b.rod(a,h,.138,.114,j%3?0x89abc6:0xd7fbff,4)
      const boot=a.clone().lerp(h,2.3/a.distanceTo(h))
      b.rod(a,boot,.34,.19,0x6b89a5,5)
      b.block(at(anchor,s*11.15,.41),1.25,1.27,2.8,0x304b6b,anchor.yaw)
      b.block(at(anchor,s*10.52,.91),.08,.13,2.32,0xffba62,anchor.yaw)
    }
  }
  beam(0,-2,0,28,2.5,6.5,0x223450)
  for(const y of [41,70]){
    beam(0,y,0,8.62,2.6,3.88,0x395775)
    beam(0,y-1.3,0,8.62,.29,3.92,0xafedff)
  }
}

export function buildGantries(group){
  const metal=unlit(0xffffff,{vertexColors:true,side:T.DoubleSide})
  gantries(group,metal)
  const bridge=new Batch()
  // The cable shoes sit on cantilevers outside the guardrails.
  for(let d=2100;d<2940;d+=15){
    const q=sample(d),r=sample(d+15)
    for(const s of [-1,1]){
      const a=(x,y)=>at(q,x*s,y),b=(x,y)=>at(r,x*s,y)
      bridge.quad(a(7.75,-.14),a(11.94,-.14),b(11.94,-.14),b(7.75,-.14),0x24334b)
      bridge.quad(a(11.94,-.14),a(11.94,-.55),b(11.94,-.55),b(11.94,-.14),0x62c1ce)
      bridge.quad(a(11.94,-.55),a(8.2,-2.3),b(8.2,-2.3),b(11.94,-.55),0x1c2d47)
    }
  }
  tower(bridge,2272,164,222)
  tower(bridge,2736,222,196)
  bridge.finish(group,metal,false)
}
