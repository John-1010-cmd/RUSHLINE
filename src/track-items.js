import * as T from 'three'
import { at, sample, trackGap, LENGTH } from './track.js'
import { Batch, canvasTexture, mesh, surface, unlit, matte } from './geometry.js'
import { features, kinds, available } from './features.js'
import {roadWidth} from './junctions.js'

function gateTexture(){
  return canvasTexture(1024,184,(c,w,h)=>{
    c.fillStyle='#082237';c.fillRect(0,0,w,h)
    c.fillStyle='#2cddff';c.fillRect(0,0,w,9);c.fillRect(0,h-10,w,10)
    for(const sign of [-1,1]){
      c.save()
      c.translate(w/2,h/2);c.scale(sign,1)
      for(let i=0;i<3;i++){
        const x=242+i*68
        c.beginPath();c.moveTo(x,0);c.lineTo(x+47,-51);c.lineTo(x+90,-51)
        c.lineTo(x+46,0);c.lineTo(x+90,51);c.lineTo(x+47,51)
        c.closePath();c.fill()
      }
      c.restore()
    }
    c.beginPath()
    for(const [x,y] of [[460,26],[391,26],[328,103],[377,103],[350,162],[464,76],[411,76]])c.lineTo(x,y)
    c.fill()
    c.fillStyle='white';c.font='italic 800 162px Display';c.fillText('N2O',477,147)
  })
}

function padTexture(nitro){
  const accent=nitro?'#2ce6ff':'#ffb128'
  const dark=nitro?'#075c88':'#cf400c'
  return canvasTexture(512,640,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,w,0)
    grad.addColorStop(0,dark);grad.addColorStop(.5,accent);grad.addColorStop(1,dark)
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    c.fillStyle='#07172533'
    for(let y=0;y<h;y+=10)c.fillRect(0,y,w,2)
    for(let x of [4,w-25]){
      c.fillStyle='#13273c';c.fillRect(x,0,21,h)
      c.fillStyle=accent;c.fillRect(x+2,0,17,h)
      c.fillStyle='#fff'
      for(let y=10;y<h;y+=80)c.fillRect(x+5,y,11,46)
    }
    for(const y of [20,340]) {
      c.beginPath();c.moveTo(53,y+153);c.lineTo(256,y);c.lineTo(459,y+153)
      c.lineTo(459,y+270);c.lineTo(256,y+127);c.lineTo(53,y+270)
      c.closePath();c.fillStyle='#fffbe6';c.fill()
    }
  })
}

function bonusTexture(kind){
  const tint=kinds[kind].color
  return canvasTexture(256,256,c=>{
    c.translate(128,128)
    c.beginPath()
    for(let i=0;i<6;i++){
      const a=(i/3+.5)*Math.PI
      c.lineTo(Math.cos(a)*102,Math.sin(a)*102)
    }
    c.closePath()
    const face=c.createLinearGradient(-50,-96,62,100)
    face.addColorStop(0,'#304063');face.addColorStop(.55,'#0d1b34');face.addColorStop(1,'#081125')
    c.fillStyle=face;c.fill()
    c.lineWidth=10;c.lineJoin='round';c.strokeStyle=tint;c.stroke()
    c.lineWidth=2;c.strokeStyle='#ffffff80';c.stroke()
    c.strokeStyle='white';c.fillStyle=tint
    c.lineCap='round';c.lineWidth=10
    if(kind==='pulse'){
      c.lineWidth=14
      c.beginPath()
      for(const [x,y] of [[-58,0],[-33,0],[-14,-49],[14,49],[33,0],[58,0]])c.lineTo(x,y)
      c.stroke()
    }else if(kind==='wave'){
      c.beginPath();c.arc(0,0,14,0,Math.PI*2);c.fill()
      for(const a of [0,Math.PI]){
        for(const r of [33,55]){
          c.beginPath();c.arc(0,0,r,a-.9,a+.9);c.stroke()
        }
      }
    }else if(kind==='shield'){
      c.beginPath()
      c.moveTo(0,-53);c.lineTo(44,-35);c.quadraticCurveTo(48,31,0,55)
      c.quadraticCurveTo(-48,31,-44,-35);c.closePath()
      c.fill();c.stroke()
      c.beginPath();c.moveTo(0,-36);c.lineTo(-29,-25)
      c.quadraticCurveTo(-30,8,0,37);c.fillStyle='#fff';c.fill()
    }else{
      for(const r of [50,27]){
        c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()
      }
      for(let i=0;i<12;i++){
        c.rotate(Math.PI/6);c.fillRect(-5,34,10,11)
      }
      c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.fill()
    }
  })
}

// A solid token stays visible edge-on. Give each cap its own upright UVs
// so even the asymmetric shield reflection reads the same after a half turn.
function tokenGeometry(){
  const geo=new T.CylinderGeometry(1.035,1.035,.32,6).rotateX(Math.PI/2)
  const {position,normal,uv}=geo.attributes
  for(let i=0;i<uv.count;i++){
    const face=normal.getZ(i)
    if(Math.abs(face)<.5)uv.setXY(i,.845,.5) // Sample the coloured border.
    else uv.setXY(i,.5+position.getX(i)*face/2.48,.5+position.getY(i)/2.48)
  }
  return geo
}

function tokenMaterial(kind,clock){
  const mat=unlit(0xffffff,{map:bonusTexture(kind)})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.sweepTime=clock
    shader.vertexShader='varying vec3 token;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      token=position;
    `)
    shader.fragmentShader='uniform float sweepTime; varying vec3 token;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float edge=smoothstep(.06,.15,abs(token.z));
      diffuseColor.rgb*=.38+.62*edge;
      float stripe=abs(token.x-.49*token.y-(fract(sweepTime*.58)-.5)*3.2);
      float glint=.16*(1.-smoothstep(.0,.23,stripe))+.14*(1.-smoothstep(.0,.035,stripe));
      diffuseColor.rgb+=vec3(.83,.94,1.)*glint;
    `)
  }
  return mat
}

// One shared transparent ribbon texture, gently twisting above the road.
function streamTexture(){
  return canvasTexture(256,128,(c,w,h)=>{
    const fade=c.createLinearGradient(0,0,0,h)
    fade.addColorStop(0,'#ffffff00');fade.addColorStop(.75,'#ffffff50');fade.addColorStop(1,'#ffffffac')
    c.fillStyle=fade;c.fillRect(0,0,w,h)
    c.strokeStyle=fade
    for(let i=-2;i<5;i++){
      c.beginPath();c.moveTo(i*64,h);c.lineTo(i*64+88,0)
      c.lineWidth=9;c.stroke()
      c.lineWidth=2;c.stroke();c.stroke()
    }
  })
}

// Follow the road every two metres, including vertical transitions at the bridge.
function strip(root,f,texture){
  const rows=[],n=Math.ceil(f.length/2)
  for(let i=0;i<=n;i++){
    const q=sample(f.d+f.length*(1-i/n))
    rows.push([-1,1].map(s=>at(q,f.x+s*f.halfWidth,.044).toArray()))
  }
  const t=texture.clone()
  t.wrapT=T.RepeatWrapping;t.repeat.y=Math.round(f.length/9)
  t.needsUpdate=true
  surface(root,unlit(0xffffff,{map:t,side:T.DoubleSide}),rows)
}

function station(root,f,sign){
  const q=sample(f.d)
  const b=new Batch()
  for(const s of [-1,1]){
    const x=f.x+s*(f.halfWidth+.14)
    b.block(at(q,x,4.32),.25,.98,.51,0x10293c,q.yaw)
    b.block(at(q,x,3.74),.174,.35,.42,0x1ce3ff,q.yaw)
    for(const along of [0,4.5,9,13.5]){
      const r=sample(f.d+along)
      b.block(at(r,x,.078),.08,.09,3.4,0x54f1ff,r.yaw)
    }
  }
  // Hang the sign from the outer rail. Both sides of the lane remain driveable.
  const s=Math.sign(f.x)
  const post=roadWidth(false)+.71
  b.block(at(q,post*s,2.48),.45,5.34,.52,0x152d43,q.yaw)
  b.block(at(q,post*s,2.62),.5,2.78,.56,0x00bde5,q.yaw)
  b.block(at(q,(post*s+f.x)/2,4.7),post-Math.abs(f.x)+.38,.47,.54,0x192e41,q.yaw)
  b.block(at(q,f.x,4.32),f.halfWidth*2+.46,1.05,.42,0x0b2636,q.yaw)
  b.finish(root,matte(0xffffff,{vertexColors:true,side:T.DoubleSide}))
  const screen=mesh(root,new T.PlaneGeometry(f.halfWidth*2+.45,1.04),sign)
  screen.position.copy(at(q,f.x,4.32,-.28));screen.rotation.y=q.yaw
}

export function buildItems(scene){
  const decals={pad:padTexture(false),nitro:padTexture(true)}
  const sign=unlit(0xffffff,{map:gateTexture()})
  const art={},clock={value:0},token=tokenGeometry(),stream=streamTexture()
  const rim=new T.RingGeometry(1.07,1.21,32),disc=new T.CircleGeometry(1.05,32)
  const beam=new T.CylinderGeometry(.84,1.15,1.55,24,1,true)
  for(const k of ['shield','grip','pulse','wave']){
    art[k]=tokenMaterial(k,clock)
  }
  const objects=features.map(f=>{
    const group=new T.Group()
    scene.add(group)
    if(decals[f.kind]){
      strip(group,f,decals[f.kind])
      if(f.kind==='nitro')station(group,f,sign)
      return {f,group}
    }
    const q=sample(f.d+1)
    group.position.copy(at(q,f.x,.06))
    group.rotation.set(Math.atan(q.slope),q.yaw,0,'YXZ')
    const icon=mesh(group,token,art[f.kind],0,1.63)
    const color=kinds[f.kind].color
    const ring=mesh(group,rim,unlit(color,{side:T.DoubleSide}))
    ring.rotation.x=-Math.PI/2
    mesh(group,disc,unlit(color,{transparent:true,opacity:.27,side:T.DoubleSide}),0,-.006).rotation.x=-Math.PI/2
    const halo=mesh(group,beam,
      unlit(color,{map:stream,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,.78)
    return {f,group,icon,ring,halo}
  })
  return (race,t)=>{
    clock.value=t
    const d=race.player.d
    for(const {f,group,icon,ring,halo} of objects){
      const delta=trackGap(d,f.d)
      const lap=Math.round((d+delta-f.d)/LENGTH)
      group.visible=race.mode!=='menu' && lap>=0 && delta<235 && delta>-(f.length+14) &&
        available(race,f)&&!race.player.claimed?.has(lap*LENGTH+f.d)
      if(!group.visible || !icon)continue
      const wave=Math.sin(t*3.4+f.d)
      icon.position.y=1.67+wave*.15
      // Linger on each face and pass quickly through the thin side view.
      const spin=t*1.87
      icon.rotation.y=spin-.36*Math.sin(2*spin)
      ring.scale.setScalar(1+.055*wave)
      halo.rotation.y=-t*1.33
      halo.material.opacity=.38+.07*wave
    }
  }
}
