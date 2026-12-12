import * as T from 'three'
import { sample, point, at, wrap, seedRandom, fromFinish } from './track.js'
import { corners } from './features.js'
import { Batch, canvasTexture, V, mesh, matte, unlit } from './geometry.js'

function pier(scene,structure,mat){
  // Harbour and a slow observation wheel on the northern headland.
  const base=V(460,4.7,-365)
  const pink=0xf44838,white=0xfff9e3,blue=0x128da8
  structure.block(base,109,3.5,57,0xb9aea2)
  for(let i=-4;i<=4;i++){
    for(const z of [-24,24]){
      const x=i*12
      structure.rod(base.clone().add(V(x,-5,z)),base.clone().add(V(x,0,z)),1.2,1.1,0x59616b)
    }
    structure.block(base.clone().add(V(i*12,4.44,-18)),10.9,5.63,12,i%2?white:0xffd59b)
    structure.block(base.clone().add(V(i*12,7.54,-18)),11.8,.75,13,i%2?pink:blue)
    structure.block(base.clone().add(V(i*12,4.49,-11.9)),8.53,2.71,.35,0x3a758a)
    if(i%2===0){
      structure.block(base.clone().add(V(i*12,-3.76,41)),3.5,.6,29,0xcaa373)
      for(const k of [-1,1]){
        const mooring=base.clone().add(V(i*12+k*4.7,-4.24,40))
        structure.block(mooring,3,1,11.4,white)
        structure.block(mooring.clone().add(V(0,.85)),2.2,1.2,5.8,i%3?blue:pink)
        structure.rod(mooring,mooring.clone().add(V(0,11.4)),.12,.07,white,5)
      }
    }
  }
  const hub=base.clone().add(V(0,33,5)),radius=25.6
  const support=new T.Group(),rotating=new T.Group()
  support.position.copy(hub)
  support.rotation.y=-1.06
  scene.add(support)
  support.add(rotating)
  const b=new Batch()
  for(const s of [-1,1]){
    for(const side of [-1,1])structure.rod(support.localToWorld(V(0,0,s*4.24)),support.localToWorld(V(side*14,-33,s*6.2)),.85,1.1,white)
    const ring=(i,r)=>V(Math.cos(i*Math.PI/24)*r,Math.sin(i*Math.PI/24)*r,2.55*s)
    for(let j=0;j<48;j++){
      b.rod(ring(j,radius),ring(j+1,radius),.42,.42,white,5)
      b.rod(ring(j,radius-2.3),ring(j+1,radius-2.3),.23,.23,white,4)
      b.rod(ring(j,radius),ring(j+1,radius-2.3),.17,.17,pink,4)
      if(j%2===0)b.rod(V(0,0,s*1.6),ring(j,radius-2.3),.15,.12,white,4)
    }
  }
  b.rod(V(0,0,-4.7),V(0,0,4.7),3.19,3.19,pink,20)
  b.rod(V(0,0,-4.9),V(0,0,4.9),1.91,1.91,white,20)
  b.finish(rotating,mat,false)
  const cabins=[]
  for(let i=0;i<16;i++){
    const angle=i*Math.PI/8
    const bucket=new Batch()
    bucket.block(V(0,-1.7,0),4.7,2.1,4.7,0x36506e)
    bucket.block(V(0,-2.73,0),4.93,1.6,4.85,i%2?blue:pink)
    bucket.block(V(0,-.27,0),4.92,.69,4.85,white)
    const cabin=bucket.finish(rotating,mat,false)
    cabin.position.set(radius*Math.cos(angle),radius*Math.sin(angle),0)
    cabins.push(cabin)
  }
  return (t,d)=>{
    rotating.visible=d>220&&d<910
    if(!rotating.visible)return
    rotating.rotation.z=t*.055
    for(const cabin of cabins)cabin.rotation.z=-rotating.rotation.z
  }
}

function tunnel(structure,neon){
  const dark=0x192b41,cyan=0x8de6ff
  for(let d=997;d<1152;d+=9.25){
    const q=sample(d)
    const p=(x,y)=>at(q,x,y)
    const entrance=d<998 || d>1147
    const width=entrance?.46:.134
    for(const s of [-1,1]){
      structure.block(p(s*8.07,3.17),.265,5.73,width*2,dark,q.yaw)
      structure.rod(p(s*8.09,5.82),p(s*5.52,7.51),width,width,dark,7)
      neon.rod(p(s*7.92,4.14),p(s*7.92,5.74),.065,.065,cyan,5)
      neon.rod(p(s*7.92,5.74),p(s*5.39,7.38),.064,.064,cyan,5)
      neon.block(p(s*3.86,7.49),.27,.114,5.68,0xfff9cf,q.yaw)
      if(entrance){
        structure.block(p(s*9.84,4.28),3.44,9.4,3.24,0x536474,q.yaw)
        neon.block(p(s*8.73,3.81),.61,6.23,3.49,0x69ddff,q.yaw)
      }
    }
    structure.block(p(0,7.52),11.17,.17,width*2,dark,q.yaw)
    if(entrance)structure.block(p(0,8.62),22.91,1.98,3.38,0x435568,q.yaw)
  }
  for(let d=1000;d<1093;d+=9.25){
    for(const y of [1.97,3.47]){
      neon.quad(point(d,-8.035,y),point(d+1.1,-8.035,2.72),
        point(d+1.91,-8.035,2.72),point(d+.81,-8.035,y),0xffaf39)
    }
  }
  const step=2.4
  for(let d=998;d<1149;d+=step)for(const s of [-1,1]){
    const x=s*8.044
    neon.quad(point(d,x,1.51),point(d,x,1.68),point(d+step,x,1.68),point(d+step,x,1.51),cyan)
  }
}

function distanceBoards(scene,structure) {
  const faces=new Map(),boards=[]
  for(const corner of corners){
    const {d,side,sharp}=corner
    for(const distance of (sharp?[150,100,50]:[100,50])){
      const key=side*distance
      if(!faces.has(key)){
        const map=canvasTexture(320,196,(c,w,h)=>{
          c.fillStyle='#142130';c.fillRect(0,0,w,h)
          c.fillStyle=distance>50?'#fff9e2':'#ffb623';c.fillRect(6,6,w-12,h-12)
          c.fillStyle='#142130'
          c.textAlign='center';c.font='italic 800 134px Display'
          c.fillText(distance,w/2,118)
          c.save();c.translate(160,151);c.scale(side,1)
          c.beginPath()
          for(const [x,y] of [[-119,-9],[76,-9],[76,-26],[119,0],[76,26],[76,9],[-119,9]])c.lineTo(x,y)
          c.fill();c.restore()
        })
        faces.set(key,unlit(0xffffff,{map}))
      }
      const pos=d-distance
      const q=sample(pos)
      const x=-side*8.62
      structure.block(at(q,x,1.28),.122,2.69,.132,0x425761,q.yaw)
      const board=mesh(scene,new T.PlaneGeometry(1.83,1.12),faces.get(key))
      board.position.copy(at(q,x,2.93,-.09))
      board.rotation.y=q.yaw
      boards.push({pos,board})
    }
  }
  return d=>{
    for(const {pos,board} of boards)board.visible=wrap(pos-d+7)<167
  }
}

function grandstand(b){
  const rng=seedRandom(593)
  const seats=[0xff4732,0xfaf1d7,0x1b92d1,0xffca2a,0x20344f,0xb9e763]
  for(const d of [164,144,124].map(fromFinish)){
    const q=sample(d)
    b.block(at(q,15.3,1.36),9.4,4.8,18.87,0x657485,q.yaw)
    for(let row=0;row<5;row++){
      const x=11.2+row*1.65,y=3.56+row*.85
      b.block(at(q,x,y),1.86,1.28,18.78,0xc5d4d8,q.yaw)
      b.block(at(q,x+.45,y+.78),.86,.56,18.57,0x184868,q.yaw)
      for(let i=-8;i<=8;i++)if(rng()>.17){
        const z=i*1.04+rng()*.14
        const col=seats[Math.floor(rng()*seats.length)]
        const skin=rng()>.33?0xd99a62:0x996346
        b.block(at(q,x,y+1.39,z),.39,.71,.49,col,q.yaw)
        b.block(at(q,x,y+1.91,z),.32,.37,.34,skin,q.yaw)
        b.block(at(q,x+.04,y+2.08,z),.37,.137,.36,rng()>.3?0x362a28:col,q.yaw)
      }
    }
    for(const z of [-8.79,8.79])b.rod(at(q,18.2,.8,z),at(q,18.2,10.9,z),.222,.186,0x24435b,6)
    b.block(at(q,15.3,10.92),10.1,.42,19.4,0x25465e,q.yaw)
    b.block(at(q,10.34,10.83),.41,.73,19.49,0xff5624,q.yaw)
  }
}

function windFarm(scene,structure,mat){
  const rotors=[]
  // The towers stand off the outside of the elevated causeway.
  for(const [i,d] of [3202,3298,3390,3469,3555,3630].entries()){
    const q=sample(d),base=at(q,-(i%2?99:61),-q.y-2)
    const h=41+i%3*6,hub=base.clone().add(V(0,h,0))
    structure.rod(base,hub,2.24,.94,0xfff9e7,10)
    structure.rod(base,base.clone().add(V(0,6,0)),3.51,2.92,0xff8726,10)
    structure.block(hub,2.84,2.91,6.14,0xe7eff2,1.06)
    const b=new Batch()
    b.rod(V(0,0,-.4),V(0,0,1.57),1.62,1.28,0xe2edff,12)
    b.rod(V(0,0,1.57),V(0,0,2.43),1.28,.27,0xff572d,12)
    for(let j=0;j<3;j++){
      const a=j*2*Math.PI/3
      const pt=(x,y)=>V(Math.cos(a)*x-Math.sin(a)*y,Math.sin(a)*x+Math.cos(a)*y,.44)
      b.quad(pt(-.4,0),pt(1.62,4.9),pt(.57,21),pt(-.75,21),0xf5f5f3)
      b.quad(pt(-.75,21),pt(.57,21),pt(.06,24.55),pt(-.85,24.55),0xff5923)
    }
    const rotor=b.finish(scene,mat,false)
    rotor.rotation.order='YXZ'
    rotor.rotation.y=1.06
    rotor.position.copy(hub).add(V(2.69,0,1.51))
    rotors.push(rotor)
  }
  return t=>rotors.forEach((r,i)=>r.rotation.z=t*(.28+.02*i)+i*1.87)
}

export function landmarks(scene) {
  const structure=new Batch(),neon=new Batch()
  const mat=matte(0xffffff,{vertexColors:true,side:T.DoubleSide})
  const spin=windFarm(scene,structure,mat)
  const updatePier=pier(scene,structure,mat)
  const updateBoards=distanceBoards(scene,structure)
  tunnel(structure,neon)
  grandstand(structure)
  structure.finish(scene,mat)
  neon.finish(scene,unlit(0xffffff,{vertexColors:true,side:T.DoubleSide}),false)
  return (t,d)=>{
    const pos=wrap(d)
    spin(t)
    updatePier(t,pos)
    updateBoards(pos)
  }
}
