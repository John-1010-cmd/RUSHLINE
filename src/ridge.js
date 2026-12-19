import * as T from 'three'
import {Batch,V,mesh,matte,unlit,canvasTexture} from './geometry.js'
import {sample,at,LENGTH,seedRandom,shortcuts,jumps,rampLength,clamp} from './track.js'
import {roadWidth,junction,seam,dividerCorners} from './junctions.js'
import {reflection} from './paint.js'
import {pavement,banner} from './road.js'
import {canyonSky} from './ridge-horizon.js'

const dark=0x202538,ivory=0xfff2d6,amber=0xffb11f,vermilion=0xff5825
const stone=[0xc46a42,0xe68b52,0x9a4938,0xd5794b,0xb05334]
const portal=0x8b3e30

function gate(group,b,d,title,subtitle,jump=false){
  const q=sample(d),pt=(x,y,z=0)=>at(q,x,y,z)
  const tint=jump?amber:vermilion
  const post=roadWidth(false)+.74
  for(const s of [-1,1]){
    b.block(pt(s*post,3.47),.72,7.53,1.17,dark,q.yaw)
    b.block(pt(s*post,2.7,-.61),.3,5.3,.06,tint,q.yaw)
    b.rod(pt(s*post,4.1),pt(s*(post-1.8),6.4),.14,.14,dark,5)
  }
  b.block(pt(0,6.52),post*2+.9,1.75,.92,dark,q.yaw)
  b.block(pt(0,5.6),post*2+.9,.11,.94,tint,q.yaw)
  const tex=canvasTexture(1280,160,(c,w,h)=>{
    c.fillStyle='#162236';c.fillRect(0,0,w,h)
    c.fillStyle=jump?'#aa401d':'#eb4621'
    for(const x of [0,w-225])for(let i=0;i<3;i++)for(let j=0;j<4;j++){
      const left=x+60*i+48-j*12,y=j*40
      if((i+j)%2===0)c.fillRect(left,y,58,39)
    }
    c.textAlign='center';c.fillStyle='#fff7ea'
    c.font='italic 800 116px Display, sans-serif'
    c.fillText(title,w/2,99,780)
    c.font='600 48px Label, sans-serif'
    c.fillStyle=jump?'#ffc047':'#ff8356'
    c.fillText(subtitle,w/2,149,770)
  })
  const panel=mesh(group,new T.PlaneGeometry(post*2+.54,1.74),unlit(0xffffff,{map:tex}))
  panel.position.copy(pt(0,6.52,-.48))
  panel.rotation.y=q.yaw
}

function cactus(b,q,s,random){
  const h=2.2+random()*3.3,green=random()>.5?0x557346:0x718044
  const p=(x,y)=>at(q,s*(9.7+x*h),h*y-.5)
  b.rod(p(0,-.4),p(0,1),.23,.143,green,6)
  for(const a of [-1,1]){
    const y=a===1?.36:.54
    b.rod(p(0,y),p(a*.22,y+.08),.14,.143,green,6)
    b.rod(p(a*.22,y+.08),p(a*.22,y+.36),.148,.107,green,6)
    if(random()>.55)b.rod(p(a*.22,y+.36),p(a*.22,y+.405),.108,.053,0xff5d50,5)
  }
}

// The braces follow each bend instead of cutting across the driving surface.
function bridgeSpan(b,d,cut){
  const q=sample(d,cut),w=roadWidth(cut)+.64
  const p=(x,y)=>at(q,x,y)
  for(const s of [-1,1]){
    const foot=p(s*w,-q.y),top=p(s*w,7.5)
    b.rod(foot,top,.6,.37,portal,6)
    b.rod(top,p(s*(w-2),9.4),.41,.36,portal,6)
    for(const z of [-1,1]){
      const base=sample(d+z*7,cut)
      b.rod(top,at(base,s*w,0),.11,.12,0xc8875f,5)
    }
  }
  b.block(p(0,9.4),2*w-3.6,.72,.8,portal,q.yaw)
  b.block(p(0,9),2*w-3.8,.13,.65,amber,q.yaw)
}

function bendMarker(b,paint,q,s,width){
  const p=(x,y,z=0)=>at(q,s*(width+.29)+x,y,z)
  b.block(p(0,1.48),.1,1.64,.12,dark,q.yaw)
  b.block(p(0,1.97),1.54,1.36,.14,0x151e2b,q.yaw)
  for(const y of [1.46,2.48]){
    paint.quad(p(s*.2,y,-.084),p(s*.58,y,-.084),p(-s*.09,1.97,-.084),p(-s*.5,1.97,-.084),amber)
  }
}

function rampArrow(b,d){
  const p=(u,v)=>at(sample(d+v),u*(roadWidth(false)-1.6),.066)
  for(const s of [-1,1])b.quad(p(0,2.6),p(s,0),p(s,-1.6),p(0,1),amber)
}

// A tapered concrete island closes each gap between the two inside rails.
// Its striped nose is a physical landmark, with no route name or lane hint.
function divider(steel,paint,d,sign,side){
  const up=(p,h)=>p.clone().add(V(0,h,0))
  const [a,c,e,b]=dividerCorners(d,sign,side),tip=a.clone().lerp(b,.5)
  steel.tri(up(tip,.88),up(c,.88),up(e,.88),0x7f7570)
  for(const [p,v] of [[a,c],[b,e]]){
    steel.quad(up(p,-.18),up(p,.87),up(v,.87),up(v,-.18),dark)
    steel.quad(up(tip,-.23),up(tip,.89),up(p,.89),up(p,-.23),dark)
  }
  const base=tip.clone().lerp(c.lerp(e,.5),.21)
  for(let i=0;i<4;i++){
    paint.rod(up(tip,i*.26),up(tip,(i+1)*.26),.15,.15,i%2?vermilion:ivory,8)
    paint.rod(up(base,.87+i*.2),up(base,1.07+i*.2),.36,.36,i%2?vermilion:ivory,8)
  }
  steel.rod(up(base,1.67),up(base,2.36),.094,.094,dark,6)
  paint.rod(up(base,1.98),up(base,2.37),.135,.135,amber,6)
}

// Keep continuous edge lines across a junction. The narrower branch starts
// inside the main deck. Its outside rail gradually becomes the outside of the
// combined road as the two centres move apart.
function outer(q,d,side){
  const j=junction(d)
  if(!j||j.side!==side)return q
  const difference=roadWidth(false)-roadWidth(true)
  const amount=clamp((Math.abs(j.offset)-difference+.48)/.96,0,1)
  if(!amount)return q
  const p=sample(d,true)
  const center=at(p,-side*difference)
  const mix=(a,b)=>a+(b-a)*amount
  return {x:mix(q.x,center.x),y:mix(q.y,center.y),z:mix(q.z,center.z),
    tx:mix(q.tx,p.tx),tz:mix(q.tz,p.tz),slope:0}
}

// Collapsed sandstone shelves and weathered vertical cuts. Keep the gaps
// around both forks completely open so a driver can see both lanes.
function escarpment(terrain,q,r,d,next,s,width,narrow,startCap,endCap){
  const rim=(p,x,h)=>at(p,s*(width+x),h)
  const profile=(p,t)=>{
    const out=7.2+Math.cos(t*.14)+Math.sin(t*.055)*1.5
    return [rim(p,0,-.05),rim(p,out,-.65),rim(p,out+.8,-5.4),
      rim(p,out+.7,-6.7),rim(p,out+3,-p.y*.43),rim(p,out+6,-p.y-1)]
  }
  const P=profile(q,d),R=profile(r,next)
  const base=[0xd8874e,0xb95f41,0xe5894c,0x993f36,0xb9593c]
  base.forEach((c,i)=>terrain.quad(P[i],P[i+1],R[i+1],R[i],c))
  const cap=(p,row)=>{
    const axis=v=>at(p,0,v.y-p.y)
    for(let i=1;i<row.length-1;i++){
      terrain.quad(row[i],row[i+1],axis(row[i+1]),axis(row[i]),base[i])
    }
    terrain.quad(row[0],row[1],axis(row[1]),axis(row[0]),base[1])
  }
  if(startCap)cap(q,P)
  if(endCap)cap(r,R)
  // Each shared vertex depends on its own station. Neighbouring tiles must
  // agree even as a wall falls away or changes height around a bend.
  const height=(p,t)=>{
    const gap=Math.min(...shortcuts.map(f=>Math.min(Math.abs(t-f.start),Math.abs(t-f.end))))
    const edge=clamp((gap-82)/34,0,1)
    if(narrow)return edge*(12+3.2*Math.sin(t*.027+s)+1.2*Math.sin(t*.067))
    return edge*clamp((s*p.k-.006)*70,0,1)*(7+2*Math.cos(t*.047))
  }
  const h=height(q,d),k=height(r,next)
  if(!h&&!k)return false
  const shelf=(p,t,y)=>{
    const x=1.7+.56*Math.sin(t*.085+s)+.28*Math.cos(t*.31)
    const scale=clamp(y/3,0,1)
    return [[0,0],[.33,.24],[-.13,.29],[.1,.34],[.82,.64],[1.43,.68],
      [1.24,.85],[1.86,1],[4.7,.93],[5.2,0]]
      .map(([dx,dy])=>rim(p,x+dx,dy*y-.65+.65*dy*scale))
  }
  const palette=[0x994b39,0x803837,0xe38451,0xbb593b,0xf19958,0x913d32,0xd76943,0xf49a56,0xb75236]
  const a=shelf(q,d,h),b=shelf(r,next,k)
  palette.forEach((color,i)=>terrain.quad(a[i],b[i],b[i+1],a[i+1],color))
  return true
}

function tarmac(group,batches,paving,ground,light,from,to,cut,joins){
  const width=roadWidth(cut),rows=[]
  const marks=[from,...joins.filter(d=>d>from&&d<to),to]
  for(let k=1;k<marks.length;k++){
    const start=marks[k-1],span=marks[k]-start
    const n=Math.ceil(span/2)
    for(let i=0;i<n;i++)rows.push(start+span*i/n)
  }
  rows.push(to)
  const random=seedRandom(cut?1845:9016)
  const narrow=cut&&from===shortcuts[0].start
  const nearJunction=d=>shortcuts.some(f=>Math.min(Math.abs(d-f.start),Math.abs(d-f.end))<78)
  const bridge=d=>cut&&!narrow||nearJunction(d)||jumps.some(l=>d>=l-57&&d<l+211)
  for(let begin=0;begin<rows.length-1;begin+=48){
    const end=Math.min(begin+48,rows.length-1)
    const uv=[],indices=[],vertices=[]
    const props=new Batch(),paint=new Batch(),terrain=new Batch()
    for(let i=begin;i<=end;i++){
      const d=rows[i],q=sample(d,cut)
      for(const x of [-width,width]){
        vertices.push(...at(q,x).toArray())
        uv.push(x<0?0:1,d/18)
      }
      if(i===end)break
      const j=(i-begin)*2
      indices.push(j,j+1,j+3,j,j+3,j+2)
      const next=rows[i+1],r=sample(next,cut)
      const mid=(d+next)/2,fork=junction(mid)
      if(fork?.split&&cut)continue
      const strip=(b,x,y,z,h,c)=>b.quad(at(q,x,y),at(q,z,h),at(r,z,h),at(r,x,y),c)
      const lip=jumps.find(l=>mid>=l-rampLength&&mid<l)
      if(!cut&&!fork?.split&&!lip&&i%5<2)strip(paint,-.068,.023,.068,.023,ivory)
      if(lip){
        strip(paint,-width+.78,.034,width-.78,.034,i%2?0xb43a16:0xba411b)
        if(i%3===1)rampArrow(paint,d)
      }
      const nearFork=nearJunction(mid),elevated=bridge(mid)
      const startCap=i>0&&bridge((rows[i-1]+d)/2)
      const endCap=i<rows.length-2&&bridge((next+rows[i+2])/2)
      for(const s of [-1,1]){
        const expanded=fork?.split&&s===fork.side
        const a=expanded?outer(q,d,s):q,b=expanded?outer(r,next,s):r
        const line=(batch,x,y,z,h,color)=>{
          const A=(p,v,u)=>at(p,s*(width+v),u)
          batch.quad(A(a,x,y),A(a,z,h),A(b,z,h),A(b,x,y),color)
        }
        const tint=lip?amber:vermilion
        line(paint,-.83,.027,-.7,.027,ivory)
        line(terrain,-.62,.02,-.09,.096,i%2?ivory:tint)
        line(terrain,-.09,.096,.05,-.05,0x77747b)
        line(terrain,0,-.09,0,.86,dark)
        line(terrain,0,.86,.36,.86,0x867f76)
        line(paint,-.017,.52,-.017,.66,i%8===0?ivory:tint)
        if(elevated){
          line(terrain,.36,.86,.36,-.94,portal)
          line(terrain,.36,-.94,-.54,-1.67,dark)
          if(i%14===0)props.block(at(a,s*(width-1.25),-a.y/2-1),1.6,a.y+1,3.5,0x805548,q.yaw)
          if(i%6===1)props.block(at(a,s*(width+.18),1.06),.19,.49,.2,amber,q.yaw)
        }else{
          const wall=escarpment(terrain,q,r,d,next,s,width,narrow,startCap,endCap)
          if(i%5===0&&!wall){
            const h=1.3+random()*4.1
            props.rock(at(q,s*(width+6.5),-.38),3.5,h,4.3,stone[Math.floor(random()*5)],random,6)
          }
          if(!wall&&i%10===0&&random()>.32)cactus(props,q,s,random)
          if((d<141||d>LENGTH-87)&&i%6===2)banner(props,q,s,i%4)
        }
      }
      if(!nearFork&&i%5===2&&Math.abs(q.k)>.0095)bendMarker(props,paint,q,q.k>0?-1:1,width)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const deck=mesh(group,geo,paving)
    deck.receiveShadow=true
    const center=at(sample((rows[begin]+rows[end])/2,cut))
    batches.push({center,deck,terrain:terrain.finish(group,ground,false),
      props:props.finish(group,ground),paint:paint.finish(group,light,false)})
  }
}

export function ridge(group){
  const sky=canyonSky(group)
  const ground=matte(0xffffff,{side:T.DoubleSide,vertexColors:true})
  const light=unlit(0xffffff,{side:T.DoubleSide,vertexColors:true})
  const batches=[],asphalt=pavement(),shortcut=asphalt.clone()
  // Identical asphalt on both routes. A small depth bias prevents shimmer in
  // the common approach without creating a different driving surface.
  Object.assign(shortcut,{polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
  const steel=new Batch(),paint=new Batch()
  const joins=[]
  for(const f of shortcuts){
    const entry=seam(f.start,1),exit=seam(f.end,-1)
    joins.push(f.start,entry,exit,f.end)
    tarmac(group,batches,shortcut,ground,light,f.start,f.end,true,[entry,exit])
    divider(steel,paint,entry,1,f.side)
    divider(steel,paint,exit,-1,f.side)
    if(f===shortcuts[1]){
      for(let d=entry+55;d<exit-50;d+=46)bridgeSpan(steel,d,true)
    }
  }
  for(const lip of jumps){
    joins.push(lip-rampLength,lip)
    gate(group,steel,lip-56,'J U M P','飞 坡     /     KEEP STRAIGHT',true)
    bridgeSpan(steel,lip+155,false)
  }
  tarmac(group,batches,asphalt,ground,light,0,LENGTH,false,joins.sort((a,b)=>a-b))
  gate(group,steel,-.75,'R U S H L I N E','赤 岩 峡 谷    /    CRIMSON RIDGE')
  gate(group,steel,74,'CRIMSON RIDGE','01     /     赤 岩 隘 口')
  gate(group,steel,shortcuts[0].end+117,'EAGLE BEND','02     /     鹰 嘴 弯')
  gate(group,steel,jumps[0]+320,'SUNSET PASS','03     /     落 日 关')
  gate(group,steel,shortcuts[1].end+136,'RED VALLEY','04     /     红 砂 谷')
  gate(group,steel,jumps[1]+253,'FINAL SECTOR','05     /     终 点 弯')
  for(let i=0;i<6;i++){
    const q=sample(i*8),x=i%2?-2.55:2.55
    paint.block(at(q,x,.024,2.7),3.34,.018,.15,ivory,q.yaw)
    for(const s of [-1,1])paint.block(at(q,x+s*1.64,.021,2.2),.115,.02,1.07,ivory,q.yaw)
  }
  for(let i=0;i<18;i++)for(let j=0;j<3;j++){
    const q=sample(-1.75+j*.53)
    paint.block(at(q,(i-8.5)*.53,.025),.532,.023,.54,(i+j)%2?ivory:dark,q.yaw)
  }
  steel.finish(group,ground)
  paint.finish(group,light,false)
  return {env:reflection(),draw(race,t,camera,level,menu){
    sky(t,camera)
    const radius=menu?510:level.scenery
    for(const {center,deck,terrain,props,paint} of batches){
      const dist=center.distanceToSquared(camera.position)
      deck.visible=dist<(radius+210)**2
      if(terrain)terrain.visible=deck.visible
      if(props)props.visible=dist<radius**2
      if(paint)paint.visible=dist<radius**2
    }
  }}
}
