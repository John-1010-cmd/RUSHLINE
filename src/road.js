import * as T from 'three'
import { Batch, canvasTexture, V, matte, unlit, mesh } from './geometry.js'
import { sample, seedRandom, LENGTH, at, point } from './track.js'

export function pavement(){
  const rng=seedRandom(718)
  const tex=canvasTexture(768,1024,(c,w,h)=>{
    const data=c.createImageData(w,h)
    const grain=Array.from({length:w},()=>rng()*3)
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const stripe=Math.sin(Math.PI*x/w*4)**16
      const skid=(1-Math.abs(Math.cos(x/w*4*Math.PI)))**6
      const n=rng()*28+rng()*19+rng()*14+grain[x]+(rng()>.977?29:0)
      const v=57+n-stripe*4-skid*5+Math.cos(x/19)*2
      const i=(x+y*w)*4
      data.data.set([v*.93,v*.98,v*1.07,255],i)
    }
    c.putImageData(data,0,0)
    for(let j=0;j<76;j++){
      c.fillStyle='rgba(42,41,48,'+(rng()*.11)+')'
      c.fillRect(rng()*w,rng()*h,rng()*4,rng()*150)
    }
    for(let j=0;j<58;j++){
      c.beginPath()
      let x=rng()*w, y=rng()*h
      c.moveTo(x,y)
      for(let k=0;k<8;k++){ x+=rng()*11-6; y+=rng()*9; c.lineTo(x,y) }
      c.strokeStyle='rgba(34,34,40,.22)'
      c.lineWidth=rng()*.8;c.stroke()
    }
  })
  tex.wrapT=T.RepeatWrapping
  return matte(0xffffff,{map:tex,side:T.DoubleSide})
}
const grass=[0x86bb4f,0x8cbe52,0x94c75d,0x8dbe55]
const stone=[0xb19374,0xbba286,0xcfb793,0xd0ba97,0xb99a79,0xddc29c]
const greens=[0x2c8648,0x197e50,0x60a43a,0x7dae42,0x428f48]
const bridge=d=>d>1655 && d<1942 || d>3258&&d<3524
const tunnel=d=>d>995 && d<1152
const coast=d=>d<300 || d>LENGTH-123 || d>3510&&d<3800
const verge=d=>1-Math.min(1,Math.abs(d-47)/38)
const skies=0xeef4f4

function palm(b,p,h,rng,lean=1){
  let base=p.clone().add(V(0,-.55))
  const dx=(rng()-.5)*1.36,dz=(rng()-.5)*.65
  for(let i=1;i<=9;i++){
    const u=i/9
    const end=p.clone().add(V(h*(dx*u*u+lean*u)*.132,h*u,h*dz*u*.18))
    b.rod(base,end,h*(.028-.009*u),h*(.024-.008*u),i%2?0x916041:0xb08056,7)
    base=end
  }
  b.rod(base.clone().add(V(0,-.6)),base.clone().add(V(0,.36)),.35,.33,0x566b27,7)
  const a0=rng()*3
  for(let j=0;j<14;j++){
    const a=a0+j*2.4
    const s=h*(.33+rng()*.19), d=V(Math.cos(a),0,Math.sin(a))
    const normal=V(-d.z,0,d.x)
    const lift=1.3-(j%3)*.49+rng()*.27
    const where=(u)=>base.clone().addScaledVector(d,u*s).add(V(0,s*(u*lift-u*u*1.1)))
    const color=[0x4b9f39,0x247b3c,0x81b735,0x226c36,0x55a63b][j%5]
    for(let i=0;i<6;i++){
      const u=i/6, v=(i+1)/6
      const mid=where(u),tip=where(v)
      for(const n of [-1,1]){
        const width=s*.126*n
        const left=where(u+.07).addScaledVector(normal,Math.sin(Math.PI*u)**.55*width).add(V(0,-.042*s))
        const right=where(v+.095).addScaledVector(normal,Math.sin(Math.PI*v)**.55*width).add(V(0,-.048*s))
        b.quad(mid,tip,right,left,color)
      }
    }
  }
}
function tree(b,p,h,rng,kind){
  const v=(x,y,z)=>p.clone().add(V(x*h,y*h,z*h))
  b.rod(v(0,-.24,0),v(0,.76,0),.042*h,.018*h,0x624534,6)
  if(kind===0){
    b.rod(v(0,.22,0),v(0,.79,0),h*.094,h*.061,0x226641,7)
    b.rod(v(0,.70,0),v(0,1.08,0),h*.074,0,0x2e7842,7)
  }else if(kind===1){
    for(let k=0;k<3;k++)b.rod(v(0,.22+k*.185,0),v(0,.74+k*.163,0),h*(.29-k*.05),0,[0x266845,0x2c8351,0x409054][k],8)
  }else{
    const tint=greens[Math.floor(rng()*greens.length)]
    for(let k=0;k<3;k++){
      const q=v((rng()-.5)*.46,.73+rng()*.21,(rng()-.5)*.46)
      b.rod(v(0,.42,0),q,.029*h,.012*h,0x624534,5)
      b.rock(q,h*.33,h*.21,h*.32,tint,rng,6)
    }
  }
}
function house(b,p,yaw,rng) {
  const stories=1+Math.floor(rng()*3), h=3.3*stories,w=6+rng()*5
  const local=(x,y,z)=>p.clone().add(V(x*Math.cos(yaw)+z*Math.sin(yaw),y,z*Math.cos(yaw)-x*Math.sin(yaw)))
  b.block(local(0,h/2-1,0),w,h+2,7,rng()>.5?0xffe5bd:0xfff8e9,yaw)
  b.block(local(0,h,0),w+.64,.38,7.6,0xbc5232,yaw)
  const a=local(-w*.55,h+.1,3.8),c=local(w*.55,h+.1,3.8),d=local(w*.55,h+.1,-3.8),e=local(-w*.55,h+.1,-3.8)
  b.quad(a,c,local(w*.45,h+1.7,0),local(-w*.45,h+1.7,0),0xe37742)
  b.quad(e,d,local(w*.45,h+1.7,0),local(-w*.45,h+1.7,0),0xc55330)
  b.tri(a,e,local(-w*.45,h+1.7,0),0xffe5bf)
  b.tri(c,d,local(w*.45,h+1.7,0),0xffe5bf)
  for(let j=0;j<stories;j++)for(const s of [-1,1]){
    for(let i=-1;i<=1;i++){
      b.block(local(i*w*.31,j*3.3+1.75,s*3.52),1.3,1.76,.09,0x355264,yaw)
      b.block(local(i*w*.31,j*3.3+.91,s*3.62),1.57,.15,.3,0xfffbf3,yaw)
    }
    for(const z of [-1.9,1.9]) b.block(local(s*w*.5,j*3.3+1.78,z),.15,1.67,1.2,0x36727a,yaw)
  }
}
export function chevron(b,q,side){
  const pos=(x,y,z=0)=>at(q,side*8.35+x,y,z)
  b.block(pos(0,1),.11,2.2,.11,0x495467,q.yaw)
  b.block(pos(0,2.29),2.32,1.85,.14,0x192330,q.yaw)
  for(let j=0;j<2;j++){
    const y=j?3.06:1.52
    b.quad(pos(side*.29,y,-.088),pos(side*.89,y,-.088),pos(0,2.29,-.088),pos(-side*.63,2.29,-.088),0xffbf27)
  }
}
function lamp(b,q,s){
  const pos=(x,y,z=0)=>at(q,s*(8.8-x),y,z)
  b.rod(pos(0,-.55),pos(0,8),.147,.077,0x3f535d,7)
  b.rod(pos(0,7.95),pos(1.6,8.9),.094,.061,0x3f535d,6)
  b.rod(pos(1.6,8.9),pos(3.2,8.92),.072,.071,0x3f535d,5)
  b.block(pos(3.15,8.91),1.4,.165,.52,0x344656,q.yaw)
  b.block(pos(3.15,8.8),1.28,.08,.49,0xfaffde,q.yaw)
}
export function banner(b,q,s,bright) {
  const pos=(x,y,z=0)=>at(q,s*(9+x),y,z)
  b.rod(pos(0,-.5),pos(0,6.5),.066,.055,0x364b52,6)
  const fabric=bright?0xff4b1c:0x162532
  b.quad(pos(0,1.4),pos(.98,1.82,.17),pos(1.1,5.94,.17),pos(0,6.54),fabric)
  for(let i=0;i<3;i++){
    const h=3.51+i*.39
    b.quad(pos(.14,h,-.03),pos(.93,h+.43,.104),pos(.93,h+.679,.104),pos(.14,h+.25,-.03),bright?0xfff6e0:0xff592b)
  }
}
function arch(scene,b,d){
  const q=sample(d),pos=(x,y,z=0)=>at(q,x,y,z)
  for(const side of [-1,1]){
    b.block(pos(side*8.73,3.1),.91,6.5,1.48,0x253141,q.yaw)
    b.block(pos(side*8.73,1.09),1.2,2.21,1.7,0xff4a14,q.yaw)
  }
  b.block(pos(0,6.81),18.52,1.81,1.37,0x192435,q.yaw)
  b.block(pos(0,5.93),18.52,.12,1.41,0xff4a14,q.yaw)
  const tex=canvasTexture(1536,144,(c,w,h)=>{
    c.fillStyle='#142235';c.fillRect(0,0,w,h)
    const sector=d<0?'R U S H L I N E':d<1000?'01   /   MARINA':d<2000?'02   /   SKY BRIDGE':d<3000?'03   /   CAPE RIDGE':d<4300?'04   /   WIND FARM':'05   /   HAIRPIN'
    c.fillStyle=d<0?'#ff5421':d<1000?'#2bd9df':d<2000?'#ff7024':'#ffc237'
    for(const start of [0,w-252])for(let j=0;j<4;j++)for(let i=0;i<7;i++)if((i+j)%2===0)c.fillRect(start+i*36,j*36,36,36)
    c.fillStyle='#fff';c.textAlign='center';c.font='italic 900 128px Display, sans-serif'
    c.fillText(sector,w*.5,h*.82)
  })
  const face=mesh(scene,new T.PlaneGeometry(18.42,1.69),unlit(0xffffff,{map:tex}))
  face.position.copy(pos(0,6.84,-.7)); face.rotation.y=q.yaw
}
function bridgeTower(batch,d){
  const q=sample(d)
  const tower=0xe14726
  for(const s of [-1,1]){
    batch.block(at(q,10*s,9.5),1.64,41,2.1,tower,q.yaw)
    batch.block(at(q,10*s,-1.7),2.67,6.8,3.1,0xafa999,q.yaw)
    batch.block(at(q,10*s,30.3),1.66,.63,2.12,0xf8f5de,q.yaw)
    for(const n of [-1,1])for(let i=0;i<7;i++){
      const anchor=point(d+n*(12+6.1*i),s*9.28,.15)
      batch.rod(anchor,at(q,s*10,14+2.44*i),.095,.095,0xeee6d7,6)
      batch.block(anchor,1.16,1,1.51,0xb9afa2,sample(d+n*(12+6.1*i)).yaw)
    }
    batch.rod(at(q,s*9.76,8.4),at(q,s*5.6,13.8),.52,.52,tower,5)
  }
  for(const y of [13.5,28.1])batch.block(at(q,0,y),20,1.71,1.85,tower,q.yaw)
}
export function buildRoad(scene){
  const sections=[]
  const rng=seedRandom(9152), rand=(a,b)=>a+rng()*(b-a), pick=list=>list[Math.floor(list.length*rng())]
  const land=matte(0xffffff,{vertexColors:true,side:T.DoubleSide})
  const asphalt=pavement()
  const steps=Math.ceil(LENGTH/2.35), step=LENGTH/steps
  const outerWidth=d=>10.7+verge(d)*3
  const rail=(b,a,c,s,u1,u2,lo,hi,col)=>{
    b.quad(at(a,s*u1,lo),at(c,s*u1,lo),at(c,s*u1,hi),at(a,s*u1,hi),col)
    b.quad(at(a,s*u1,hi),at(c,s*u1,hi),at(c,s*u2,hi),at(a,s*u2,hi),col)
    b.quad(at(a,s*u2,hi),at(c,s*u2,hi),at(c,s*u2,lo),at(a,s*u2,lo),col)
  }
  for(let start=0;start<steps;start+=32){
    const surface=new Batch(),props=new Batch(), terrain=new Batch()
    const positions=[],uv=[],indices=[]
    const last=Math.min(steps,start+32)
    for(let i=start;i<=last;i++){
      const d=i*step, q=sample(d)
      for(const x of [-7.7,7.7]){
        positions.push(...at(q,x).toArray())
        uv.push(x<0?0:1,d/19)
      }
      if(i===last) break
      const k=(i-start)*2
      indices.push(k,k+1,k+3,k,k+3,k+2)
      const next=d+step, r=sample(next)
      const strip=(x1,x2,y1,y2,col,b=surface)=>{
        b.quad(at(q,x1,y1),at(q,x2,y2),at(r,x2,y2),at(r,x1,y1),col)
      }
      if(i%4<2)strip(-.101,.101,.019,.019,0xfcf8dd)
      for(const s of [-1,1]){
        strip(s*6.74,s*6.92,.017,.017,0xfff9e5)
        strip(s*7.1,s*7.67,.02,.11,i%2?0xfff6e6:0xf24f30)
        strip(s*7.67,s*8.26,.106,-.05,0xa8a59a)
        const seaSide=s===-1
        if(!bridge(d)){
          const a=seaSide?outerWidth(d):11.6
          const b=seaSide?outerWidth(next):11.6
          terrain.quad(at(q,8.1*s,-.065),at(q,a*s,-.16),at(r,b*s,-.16),at(r,8.1*s,-.065),pick(grass))
          if(seaSide) {
            const rim=(d)=>14.6+Math.sin(d*.154)*1.44+3*verge(d)
            terrain.quad(at(q,-a,-.16),at(q,-rim(d),-2.14),at(r,-rim(next),-2.14),at(r,-b,-.16),0x94b355)
            terrain.quad(at(q,-rim(d),-2.14),at(q,-24,-q.y-3),at(r,-24,-r.y-3),at(r,-rim(next),-2.14),pick(stone))
          }else{
            const high=x=>3.4+Math.cos(x*.064)*1.7+Math.sin(x*.031)*1.15
            terrain.quad(at(q,a,-.16),at(q,19,high(d)),at(r,19,high(next)),at(r,b,-.16),pick(grass))
            terrain.quad(at(q,19,high(d)),at(q,42,7),at(r,42,7),at(r,19,high(next)),0x82a851)
            const shore=t=>53+Math.sin(t*.082)*4.4+Math.sin(t*.031)*5.2
            const farA=shore(d),farB=shore(next)
            terrain.quad(at(q,42,7),at(q,farA,2),at(r,farB,2),at(r,42,7),0x70914c)
            terrain.quad(at(q,farA,2),at(q,farA+13,-q.y-4),at(r,farB+13,-r.y-4),at(r,farB,2),stone[i%stone.length])
            // Close the exposed ends of the island where the viaduct starts.
            if(bridge(d-step)||bridge(next)){
              const along=bridge(next)?1:-1
              const end=along>0?r:q
              const far=along>0?farB:farA
              const rim=[[-24,-end.y-3],[-14,-2],[-10,-.16],[11.6,-.16],[19,high(along>0?next:d)],[42,7],[far,2],[far+13,-end.y-4]]
              for(let j=1;j<rim.length;j++){
                const [ax,ay]=rim[j-1],[bx,by]=rim[j]
                terrain.quad(at(end,ax,ay),at(end,bx,by),at(end,bx,-end.y-3,bx>12?along*7:0),
                  at(end,ax,-end.y-3,ax>12?along*7:0),stone[j%stone.length])
              }
              const cliffRng=seedRandom(i)
              for(let j=0;j<8;j++){
                const x=17+5.8*j
                terrain.rock(at(end,x,-end.y*.36,along*(4+Math.sin(j)*3)),6.5,end.y*.59+3,7,stone[j%stone.length],cliffRng,7)
              }
            }
          }
        } else {
          strip(s*8,s*9,-.04,-.04,0xa3a4a3)
          rail(terrain,q,r,s,8.7,9,-1.5,-.1,0xd0c5ae)
          if(i%8===0)props.block(at(q,s*5.85,-q.y*.5-1),2.4,q.y+1,3.2,0xc3baad,q.yaw)
        }
        if(tunnel(d)){
          rail(props,q,r,s,8.2,10.2,-.1,6.1,0x485769)
          rail(props,q,r,s,8.14,8.3,.35,1.02,i%4<2?0xff7029:0xf7f6db)
          strip(s*8.22,s*5.6,6,7.7,0x424f60,props)
          strip(s*5.6,0,7.7,7.7,0x3a4356,props)
        }else if(bridge(d)||Math.abs(q.k)>.014){
          rail(props,q,r,s,7.99,8.5,-.06,.89,i%4<2?0xef5435:0xfff9e5)
          if(bridge(d)){
            rail(props,q,r,s,8.29,8.42,1.27,1.36,0x485665)
            props.block(at(q,s*8.38,1),.11,.69,.11,0x4d5c60,q.yaw)
          }
        }else{
          const h=seaSide&&d<80?.62:.86
          rail(props,q,r,s,8.09,8.29,h-.24,h,0xc5d1cf)
          rail(props,q,r,s,8.074,8.1,h-.16,h-.114,0x6d7f88)
          if(i%2===0){
            props.block(at(q,s*8.26,h*.5-.03),.14,h+.25,.16,0x5b6a75,q.yaw)
            props.block(at(q,s*8.21,h+.015),.18,.097,.14,0xe55e24,q.yaw)
          }
        }
      }
      if(bridge(d)||tunnel(d)){
        if(bridge(d) && i%12===0) for(const s of [-1,1])lamp(props,q,s)
        continue
      }
      if(i%5===0 && Math.abs(q.k)>.0105) chevron(props,q,q.k>0?-1:1)
      if(i%16===0 && d>110) lamp(props,q,1)
      if(((d>6&&d<40)||(d>88&&d<144)||(d>LENGTH-191&&d<LENGTH-121)||(d>2960&&d<3090)||(d>4090&&d<4190)) && i%5===0){
        banner(props,q,1,i%2)
        if(d>80 || d<24) banner(props,q,-1,i%2)
      }
      if(i%4===0 && (d>100 && d<650 || d>1155&&d<1590 || d>2255&&d<3090 || d>3840&&d<4125 || d>4650&&d<LENGTH-234)){
        const h=rand(3.5,10.5)
        props.rock(at(q,rand(18.8,21.9),h*.36-.24),rand(4.1,5.9),h,rand(5.9,10.5),pick(stone),rng)
        if(i%8===0)props.rock(at(q,30,7),rand(5,12),rand(7,16),rand(11,16),pick(stone),rng)
      }
      if(((d>330&&d<530)||(d>735&&d<936)||(d>2120&&d<2280)||(d>LENGTH-110&&d<LENGTH-31)||(d>3670&&d<3830)||(d>4250&&d<4450)) && i%6===0){
        house(props,at(q,rand(19,26),rand(2.7,5)),q.yaw+1.57+rand(-.16,.16),rng)
      }
      if(i%3===0 && (d<LENGTH-177 || d>LENGTH-110)) {
        const isPalm=coast(d) || d>560&&d<880 || d>1950&&d<2230
        if(isPalm && i%6===0) palm(props,at(q,rand(10.6,12.4),-.28),rand(7.4,12.2),rng,-1)
        else tree(props,at(q,rand(12.4,17),.32),rand(4,10),rng,pick([0,0,1,2]))
        if(i%6===0) tree(props,at(q,rand(21,32),3),rand(8,16),rng,pick([1,2,2]))
      }
      if(i%3===0 && d>90 && rng()>.37) {
        const p=at(q,-rand(10,12.6),-.33)
        if(coast(d) || d>550&&d<850 || d>1920&&d<2200) {
          if(i%9===0)palm(props,p,rand(6.2,10.3),rng)
        }else if(i%6===0 && d%350<193)tree(props,p,rand(4,9),rng,pick([0,0,1,2]))
        else props.rock(p,2,rand(.78,2.13),rand(1.5,3.5),pick(greens),rng)
      }
      if(i%2===0){
        const pos=at(q,rand(11.62,12.65),.04)
        props.rock(pos,rand(.84,1.57),rand(.61,1.45),rand(1.6,3.4),pick(greens),rng,5)
        if(i%6===0 && rng()>.36)props.rock(pos.add(V(0,.67)),.74,.61,1.39,pick([0xf95478,0xffc51c,0xef578d]),rng,5)
      }
      if(i%3===0){
        const p=at(q,-rand(14.2,18.7),-rand(3.5,5.4))
        props.rock(p,rand(2.7,5),rand(1.7,4.2),rand(3.4,7),pick(stone),rng)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const road=mesh(scene,geo,asphalt)
    road.receiveShadow=true
    surface.finish(scene,land,false)
    const scenery=props.finish(scene,land)
    sections.push({scenery,center:point((start+last)*step*.5)})
    terrain.finish(scene,land,false)
  }
  const accents=new Batch()
  for(const d of [1719,1834])bridgeTower(accents,d)
  for(const [d,x,h] of [[20,-10.2,9],[64.5,-10.18,10],[72,-11.15,7.6],[86,-10.45,11.75]]){
    palm(accents,point(d,x,-.3),h,rng,.61)
  }
  for(let i=0;i<6;i++){
    const q=sample(i*8),x=i%2?-2.55:2.55
    accents.block(at(q,x,.012,2.7),3.34,.018,.13,skies,q.yaw)
    for(const side of [1,-1])accents.block(at(q,x+side*1.64,.012,2.22),.115,.02,1.07,skies,q.yaw)
  }
  for(let i=0;i<26;i++) for(let j=0;j<3;j++){
    const a=sample(-1.6+j*.53)
    accents.block(at(a,i*.53-6.63,.016),.532,.023,.54,(i+j)%2?0xfff7eb:0x212328,a.yaw)
  }
  for(const d of [-.8,580,1620,2190,3220,LENGTH-400])arch(scene,accents,d)
  accents.finish(scene,land)
  return (position,radius=445)=>{
    for(const {scenery,center} of sections)scenery.visible=center.distanceToSquared(position)<radius*radius
  }
}
