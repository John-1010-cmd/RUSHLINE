import * as T from 'three'
import {Batch,V,mesh,matte,unlit,canvasTexture} from './geometry.js'
import {sample,at,LENGTH,seedRandom,shortcuts,jumps,rampLength} from './track.js'
import {reflection} from './paint.js'
import {pavement,chevron,banner} from './road.js'
import {canyonSky} from './ridge-horizon.js'

const dark=0x202538,ivory=0xfff2d6,amber=0xffb11f,mint=0x46ffbb
const stone=[0xc46a42,0xe68b52,0x9a4938,0xd5794b,0xb05334]
const portal=0x8b3e30

// All lane instructions are physically over the corresponding lane.
function gate(group,b,d,title,subtitle,fork=0,jump=false){
  const q=sample(d),pt=(x,y,z=0)=>at(q,x,y,z)
  const tint=fork?mint:jump?amber:0xff5927
  for(const s of [-1,1]){
    b.block(pt(s*8.66,3.72),.85,7.93,1.17,dark,q.yaw)
    b.block(pt(s*8.66,2.7,-.61),.35,5.3,.06,tint,q.yaw)
    b.rod(pt(s*8.6,3.6),pt(s*6.26,6.6),.13,.13,dark,5)
  }
  b.block(pt(0,6.86),18.4,2.18,.92,dark,q.yaw)
  b.block(pt(0,5.72),18.4,.11,.94,tint,q.yaw)
  const tex=canvasTexture(1280,160,(c,w,h)=>{
    c.fillStyle='#162236';c.fillRect(0,0,w,h)
    c.fillStyle=fork?'#096052':jump?'#8e311c':'#eb4621'
    if(fork)c.fillRect(fork>0?w/2:0,0,w/2,h)
    else for(const x of [0,w-225])for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const left=x+60*i+48-j*12,y=j*40
      if((i+j)%2===0)c.fillRect(left,y,58,39)
    }
    c.textAlign='center';c.fillStyle='#fff7ea'
    if(fork){
      for(const s of [-1,1]){
        const x=w/2+s*w/4
        c.fillStyle=s===fork?'#7bffce':'#fff8e5'
        c.font='900 78px "Microsoft YaHei", sans-serif'
        c.fillText(s===fork?title:'主赛道',x-61,88,350)
        c.font='italic 800 47px Display, sans-serif'
        c.fillText(s===fork?subtitle:'MAIN ROUTE',x-61,140,364)
        c.beginPath()
        for(const [u,v] of [[-14,-47],[14,-47],[14,0],[43,0],[0,51],[-43,0],[-14,0]])c.lineTo(x+163+u,81+v)
        c.fill()
      }
    }else{
      c.font='italic 800 116px Display, sans-serif'
      c.fillText(title,w/2,99,780)
      c.font='600 48px Label, sans-serif'
      c.fillStyle=jump?'#ffc047':'#ff8356'
      c.fillText(subtitle,w/2,149,770)
    }
  })
  const panel=mesh(group,new T.PlaneGeometry(17.74,2.15),unlit(0xffffff,{map:tex}))
  panel.position.copy(pt(0,6.86,-.48))
  panel.rotation.y=q.yaw
}

function cactus(b,q,s,random){
  const h=2.2+random()*3.3,green=random()>.5?0x557346:0x718044
  const p=(x,y)=>at(q,s*(11.9+x*h),h*y-.5)
  b.rod(p(0,-.4),p(0,1),.23,.143,green,6)
  for(const a of [-1,1]){
    const y=a===1?.36:.54
    b.rod(p(0,y),p(a*.22,y+.08),.14,.143,green,6)
    b.rod(p(a*.22,y+.08),p(a*.22,y+.36),.148,.107,green,6)
    if(random()>.55)b.rod(p(a*.22,y+.36),p(a*.22,y+.405),.108,.053,0xff5d50,5)
  }
}

function arch(b,d,cut){
  const q=sample(d,cut)
  const p=(x,y,z)=>at(q,x,y,z)
  for(const s of [-1,1]){
    const start=p(s*9.1,-q.y,0),end=p(s*9.1,8,0)
    b.rod(start,end,.98,.71,portal,6)
    b.rod(p(s*9.1,5,0),p(s*4.6,11,0),.62,.54,portal,6)
    for(const z of [-1,1]){
      b.rod(end,p(s*8.8,0,z*17),.18,.16,0xd2a686,5)
      b.rod(p(s*8.9,6.1,0),p(s*8.8,0,z*10),.13,.12,portal,4)
    }
  }
  b.block(p(0,11,0),10.1,.97,1.23,portal,q.yaw)
  b.block(p(0,10.47,0),9.5,.13,.8,cut?mint:amber,q.yaw)
}

function arrow(b,d,x,width,color,cut=false){
  const p=(u,v)=>at(sample(d+v,cut),x+u*width,.066)
  for(const s of [-1,1])b.quad(p(0,2.6),p(s,0),p(s,-1.6),p(0,1),color)
}

// Close the taper where the inner edges of the two road decks meet. Each
// island starts at the geometric intersection, safely outside both lanes.
function divider(steel,paint,f){
  for(const [origin,sign] of [[f.start,1],[f.end,-1]]){
    const inside=d=>at(sample(d),f.side*7.95)
    let d=origin
    const z=f.z-f.tx*f.side*7.95
    while(Math.abs(d-origin)<120&&inside(d).z>z)d+=sign*.25
    const tip=inside(d),end=inside(d+sign*16),bridge=end.clone()
    bridge.z=z
    const up=(p,h)=>p.clone().add(V(0,h,0))
    steel.tri(up(tip,.82),up(end,.82),up(bridge,.82),dark)
    for(const p of [end,bridge]){
      steel.quad(up(tip,-.36),up(tip,.82),up(p,.82),up(p,-.36),dark)
      paint.quad(up(tip,.83),up(tip,.97),up(p,.97),up(p,.83),p===bridge?mint:amber)
    }
    const center=tip.clone().lerp(end.clone().lerp(bridge,.5),.27)
    steel.block(center.clone().add(V(0,1.09,0)),.14,1.44,.14,dark)
    steel.block(center.clone().add(V(0,2.14,0)),.23,1.55,2.15,dark)
    const panel=(y,z)=>center.clone().add(V(-f.tx*.126,y,z))
    for(const s of [-1,1])for(const dy of [-1,1]){
      paint.quad(panel(2.14,s*.93),panel(2.14,s*.53),
        panel(2.14+dy*.63,s*.073),panel(2.14+dy*.63,s*.47),s>0?mint:amber)
    }
  }
}

// Independent strips share the same junctions. Suppress inner barriers and
// kerbs while roads overlap, and bias the bridge surface to avoid z-fighting.
function tarmac(group,batches,paving,ground,light,from,to,cut){
  const steps=Math.ceil((to-from)/2.25),step=(to-from)/steps
  const random=seedRandom(cut?1845:9016)
  for(let begin=0;begin<steps;begin+=42){
    const end=Math.min(begin+42,steps)
    const uv=[],indices=[],vertices=[]
    const props=new Batch(),paint=new Batch(),terrain=new Batch()
    for(let i=begin;i<=end;i++){
      const d=from+i*step,q=sample(d,cut)
      for(const x of [-7.9,7.9]){
        vertices.push(...at(q,x).toArray())
        uv.push(x<0?0:1,d/18)
      }
      if(i===end)break
      const j=(i-begin)*2
      indices.push(j,j+1,j+3,j,j+3,j+2)
      const r=sample(d+step,cut)
      const strip=(b,x,y,z,h,c)=>b.quad(at(q,x,y),at(q,z,h),at(r,z,h),at(r,x,y),c)
      const fork=shortcuts.find(f=>d>=f.start&&d<f.end)
      const split=fork&&Math.abs(sample(d).z-fork.z)<18.5
      const jump=jumps.find(lip=>d>=lip-rampLength&&d<lip)
      const elevated=cut||jump||jumps.some(lip=>d>=lip-57&&d<lip+211)
      if(!cut&&!split&&!jump&&i%5<2)strip(paint,-.083,.022,.083,.022,ivory)
      if(jump){
        strip(paint,-6.87,.034,6.87,.034,i%2?0xb43a16:0xba411b)
        if(i%3===1)arrow(paint,d,0,5.48,amber)
      }
      for(const s of [-1,1]){
        if(split&&s===(cut?-fork.side:fork.side))continue
        const tint=cut?mint:jump?amber:0xff6033
        strip(paint,s*6.77,.027,s*6.94,.027,cut?mint:ivory)
        strip(terrain,s*7.08,.02,s*7.82,.11,i%2?ivory:tint)
        strip(terrain,s*7.8,.11,s*8.35,-.05,0x77747b)
        strip(terrain,s*8,-.07,s*8,.79,dark)
        strip(terrain,s*8,.79,s*8.42,.79,0x766a68)
        strip(paint,s*7.976,.5,s*7.976,.66,i%8===0?ivory:tint)
        if(elevated){
          strip(terrain,s*8.41,.8,s*8.41,-.97,portal)
          strip(terrain,s*8.41,-.97,s*7.4,-1.85,dark)
          if(i%14===0)props.block(at(q,s*5.9,-q.y/2-1),2,q.y+1,4,0x805548,q.yaw)
          if(i%5===1)props.block(at(q,s*8.22,1.07),.27,.82,.27,cut?mint:amber,q.yaw)
        }else{
          const rim=(a,dist,h)=>at(a,dist*s,h)
          const width=dist=>14.5+Math.cos(dist*.14)+Math.sin(dist*.055)*1.5
          const a=rim(q,width(d),-.65),b=rim(r,width(d+step),-.65)
          const c=rim(q,width(d)+3.5,-q.y-1),e=rim(r,width(d+step)+3.5,-r.y-1)
          terrain.quad(rim(q,8,-.09),a,b,rim(r,8,-.09),0xd8874e)
          if(fork){
            let left=a,right=b
            for(const [t,color] of [[.18,0xc96a44],[.23,0xe99150],[.56,0xb7593e],[.65,0xe68550],[1,0x973c33]]){
              const nextA=a.clone().lerp(c,t),nextB=b.clone().lerp(e,t)
              terrain.quad(left,right,nextB,nextA,color)
              left=nextA;right=nextB
            }
          }else terrain.quad(a,b,e,c,stone[Math.floor(i/10)%stone.length])
          if(i%4===0&&!fork){
            const h=1.3+random()*4.1
            props.rock(at(q,s*14.84,-.38),3.5,h,4.3,stone[Math.floor(random()*5)],random,6)
          }
          if(!fork&&i%10===0&&random()>.32)cactus(props,q,s,random)
          if((d<141||d>LENGTH-87)&&i%5===2)banner(props,q,s,i%2)
        }
      }
      if(!split&&i%5===2&&Math.abs(q.k)>.011)chevron(props,q,q.k>0?-1:1)
      if(cut&&i%7===0&&!split)arrow(paint,d,0,1.25,mint,true)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const deck=mesh(group,geo,paving)
    deck.receiveShadow=true
    const center=at(sample(from+(begin+end)*step/2,cut))
    batches.push({center,deck,terrain:terrain.finish(group,ground,false),
      props:props.finish(group,ground),paint:paint.finish(group,light,false)})
  }
}

export function ridge(group){
  const sky=canyonSky(group)
  const ground=matte(0xffffff,{side:T.DoubleSide,vertexColors:true})
  const light=unlit(0xffffff,{side:T.DoubleSide,vertexColors:true})
  const batches=[],asphalt=pavement(),shortcut=asphalt.clone()
  shortcut.color.set(0x91c3ce)
  Object.assign(shortcut,{polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
  tarmac(group,batches,asphalt,ground,light,0,LENGTH,false)
  const steel=new Batch(),paint=new Batch()
  for(const f of shortcuts){
    tarmac(group,batches,shortcut,ground,light,f.start,f.end,true)
    divider(steel,paint,f)
    gate(group,steel,f.start-26,'近道','SHORTCUT  /  -'+Math.round(f.saved)+' M',f.side)
    for(let j=-7;j<=5;j++)arrow(paint,f.start+j*8,f.side*4.24,2.14,mint,j>=0)
    for(let i=1;i<=4;i++)arch(steel,f.start+(f.end-f.start)*i/5,true)
  }
  for(const lip of jumps){
    gate(group,steel,lip-56,'J U M P','飞 坡     /     KEEP STRAIGHT',0,true)
    arch(steel,lip+149,false)
  }
  gate(group,steel,-.75,'R U S H L I N E','赤 岩 峡 谷    /    CRIMSON RIDGE')
  gate(group,steel,74,'CRIMSON RIDGE','01     /     赤 岩 隘 口')
  gate(group,steel,1716,'EAGLE BEND','02     /     鹰 嘴 弯')
  gate(group,steel,3139,'SUNSET PASS','03     /     落 日 关')
  gate(group,steel,4865,'RED VALLEY','04     /     红 砂 谷')
  gate(group,steel,6315,'FINAL SECTOR','05     /     终 点 弯')
  for(let i=0;i<6;i++){
    const q=sample(i*8),x=i%2?-2.55:2.55
    paint.block(at(q,x,.024,2.7),3.34,.018,.15,ivory,q.yaw)
    for(const s of [-1,1])paint.block(at(q,x+s*1.64,.021,2.2),.115,.02,1.07,ivory,q.yaw)
  }
  for(let i=0;i<26;i++)for(let j=0;j<3;j++){
    const q=sample(-1.75+j*.53)
    paint.block(at(q,i*.53-6.625,.025),.532,.023,.54,(i+j)%2?ivory:dark,q.yaw)
  }
  steel.finish(group,ground)
  paint.finish(group,light,false)
  return {env:reflection(),draw(race,t,camera,level,menu){
    sky(t,camera)
    const radius=menu?510:level.scenery
    for(const {center,deck,terrain,props,paint} of batches){
      const dist=center.distanceToSquared(camera.position)
      deck.visible=terrain.visible=dist<(radius+210)**2
      if(props)props.visible=dist<radius**2
      if(paint)paint.visible=dist<radius**2
    }
  }}
}
