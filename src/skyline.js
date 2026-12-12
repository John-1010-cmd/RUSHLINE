import * as T from 'three'
import {canvasTexture,mesh} from './geometry.js'
import {LENGTH,sample,seedRandom} from './track.js'

// The same distant air is used on the horizon and the far side of the bay.
// Colours are authored in display space, then converted for the render target.
const haze=`
  vec3 air(vec3 dir){
    float sector=dir.x*.82-dir.z*.58;
    vec3 blue=mix(vec3(.17,.255,.37),vec3(.27,.36,.49),.5+.5*sector);
    return blue+vec3(.21,.064,.049)*pow(max(0.,-dir.z),8.)
      +vec3(.037,.12,.17)*pow(max(0.,-dir.x),11.);
  }
`
const output=`
  gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
  #include <colorspace_fragment>
`

function cloudDeck(group,clock){
  const rng=seedRandom(71)
  const noise=new T.DataTexture(Uint8Array.from({length:128*128},()=>rng()*256),128,128,T.RedFormat)
  noise.magFilter=noise.minFilter=T.LinearFilter
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.needsUpdate=true
  const sky=mesh(group,new T.SphereGeometry(1950,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{noiseMap:{value:noise},clock},
    vertexShader:`
      varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec3 direction;
      uniform sampler2D noiseMap;
      uniform float clock;
      ${haze}
      void main(){
        vec3 d=normalize(direction);
        float h=max(0.,d.y);
        vec2 p=d.xz/(h+.16)*.018+vec2(clock*.00029,.812);
        float n=0.,w=.54;
        for(int i=0;i<5;i++){
          n+=w*texture2D(noiseMap,p).r;
          p=mat2(1.68,1.24,-1.24,1.68)*p+.21;
          w*=.49;
        }
        float cloud=smoothstep(.18,.84,n);
        vec3 c=mix(air(d),vec3(.035,.052,.111),1.-exp(-h*5.9));
        float light=pow(max(0.,dot(d,normalize(vec3(-.38,.28,-1.)))),11.);
        c+=vec3(.123,.171,.205)*light;
        c*=1.-smoothstep(.02,.25,h)*(.74*cloud-.124);
        c+=vec3(.092,.080,.096)*smoothstep(.42,.72,n)*(1.-smoothstep(.08,.31,h));
        ${output}
      }
    `,
  }))
  sky.renderOrder=10
  return sky
}

// One mipmapped 32-storey tile. Suites share a colour temperature and
// occupancy across neighbouring bays, with venetian blinds and mullions.
function offices(){
  const rand=seedRandom(207)
  const map=canvasTexture(1024,1024,(c,w,h)=>{
    c.fillStyle='#0b1425';c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=32){
      let lit=false,tone
      const occupancy=rand()**1.7*.76
      for(let x=0;x<w;x+=32){
        if(!x||rand()<.39){
          lit=rand()<occupancy
          tone=['#90c8ff','#c9e1ff','#ffcb8d','#ffe2b2','#fff6de'][Math.floor(rand()*5)]
        }
        c.fillStyle='#20314b';c.fillRect(x+1,y+2,30,28)
        c.fillStyle='#132137';c.fillRect(x+2,y+3,28,26)
        c.fillStyle=tone
        c.globalAlpha=lit?.45+.55*rand():rand()*.058
        c.fillRect(x+2,y+5,28,20)
        c.globalAlpha=1
        c.fillStyle=lit?'#ffffff4c':'#182a41';c.fillRect(x+3,y+5,26,2)
        c.fillStyle='#1017288c'
        if(rand()<.35)c.fillRect(x+2,y+5,28,rand()*16)
        c.fillRect(x+15,y+4,2,22);c.fillRect(x+2,y+22,28,3)
        c.fillRect(x+2+rand()*17,y+17+rand()*5,8,5)
      }
    }
  })
  map.colorSpace=T.NoColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=2
  return map
}

// Vertices contain the facade tint and a coverage flag. All the city blocks,
// including solid roof parapets and the luminous bands, share one draw call.
function district(group){
  const rand=seedRandom(161)
  const positions=[],tones=[],uvs=[],indices=[],spill=[]
  const material=new T.ShaderMaterial({
    uniforms:{windows:{value:offices()}},
    vertexShader:`
      attribute vec4 facade;
      attribute vec4 rim;
      varying vec4 tint;
      varying vec3 world;
      varying vec2 tile;
      varying vec4 edge;
      void main(){
        tint=facade;world=position;tile=uv;edge=rim;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D windows;
      varying vec4 tint;
      varying vec3 world;
      varying vec2 tile;
      varying vec4 edge;
      ${haze}
      void main(){
        vec3 ray=world-cameraPosition;
        float dist=length(ray);
        vec3 d=normalize(ray);
        vec3 c=tint.rgb*mix(vec3(1.),texture2D(windows,tile).rgb,tint.a);
        float reflected=.5+.5*sin(13.*(d.z-d.x)+world.y*.036);
        c+=tint.a*vec3(.028,.057,.09)*reflected;
        // Light spills down the curtain wall below its illuminated parapet.
        c+=edge.rgb*edge.w*pow(edge.w,12.)*.68;
        float visibility=exp(-.00165*dist-.00000104*dist*dist);
        vec3 fog=mix(vec3(.066,.124,.20),air(d),smoothstep(0.,980.,dist));
        fog*=1.-.26*smoothstep(.025,.22,d.y);
        // Bright signs and lights carry further through mist than cladding.
        c=mix(fog,c,visibility)+max(c-.26,vec3(0.))*(sqrt(visibility)-visibility);
        ${output}
      }
    `,
  })
  const roof=[.072,.11,.184],steel=[.118,.167,.236]
  const dark=[0,0,0]
  function face(a,b,c,d,tint,cols=0,floors=0,rim=dark){
    const i=positions.length/3
    positions.push(...a,...b,...c,...d)
    for(let j=0;j<4;j++)tones.push(...tint,cols?1:0)
    spill.push(...rim,0,...rim,0,...rim,2,...rim,2)
    const u=Math.floor(rand()*32),v=Math.floor(rand()*32)
    uvs.push(u,v,u+cols,v,u+cols,v+floors,u,v+floors)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function block(x,z,w,l,b,h,tint=steel,windows=false,sides=4,rim=dark){
    const ring=sides===4?[[w,l],[-w,l],[-w,-l],[w,-l]]:
      Array.from({length:sides},(_,i)=>[w*Math.cos(i*2*Math.PI/sides),l*Math.sin(i*2*Math.PI/sides)])
    const bottom=ring.map(([u,v])=>[x+u*.5,b,z+v*.5])
    const top=bottom.map(([x,,z])=>[x,h,z])
    const spacing=2+rand()*1.58
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides,dx=top[j][0]-top[i][0],dz=top[j][2]-top[i][2]
      const len=Math.hypot(dx,dz),shade=.795+.18*dz/len-.11*dx/len
      face(bottom[j],bottom[i],top[i],top[j],tint.map(v=>v*shade),
        windows?Math.max(1,Math.round(len/spacing)):0,Math.round((h-b)/3.6),rim)
    }
    // Curtain walls have a separate roof cap. Share vertices across its fan.
    if(rim!==dark)return
    const start=positions.length/3
    for(let i=0;i<sides;i++){
      positions.push(...top[i])
      tones.push(...(windows?roof:tint),0)
      uvs.push(0,0);spill.push(0,0,0,0)
      if(i>1)indices.push(start,start+i,start+i-1)
    }
  }
  function finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('facade',new T.Float32BufferAttribute(tones,4))
    geo.setAttribute('rim',new T.Uint8BufferAttribute(spill.map(v=>v*127),4,true))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uvs.map(n=>n/32),2))
    geo.setIndex(indices)
    mesh(group,geo,material)
  }
  return {block,finish}
}

export function buildSkyline(group){
  const clock={value:0},sky=cloudDeck(group,clock)
  const rand=seedRandom(2826),{block,finish}=district(group)
  const blue=[.35,1.33,1.76],amber=[1.69,.94,.50],rose=[1.65,.31,.54]
  const steel=[.129,.193,.276],silver=[.34,.45,.58]
  const points=[],footprints=[]
  const road=Array.from({length:Math.ceil(LENGTH/16)},(_,i)=>{
    const d=i*16,{x,z}=sample(d)
    return {x,z,clearance:d>=2050-16&&d<=3000+16?222:24}
  })
  // Leave the motorway clear and protect the long open views from the bridge.
  function reserve(x,z,w,l){
    const r=Math.hypot(w,l)*.5
    if(road.some(p=>(p.x-x)**2+(p.z-z)**2<(r+p.clearance)**2))return false
    if(footprints.some(p=>Math.abs(x-p.x)<(p.w+w)/2+4&&Math.abs(z-p.z)<(p.l+l)/2+4))return false
    footprints.push({x,z,w,l})
    return true
  }
  function mast(x,z,y,h){
    block(x,z,.91,.91,y,y+h,silver)
    points.push(x,y+h+.25,z)
  }
  // Twin tapered crowns on the starting straight and the far harbour.
  function gates(x,z,h){
    if(!reserve(x,z,76,44))return
    const glass=[.74,1.03,1.18]
    for(const s of [-1,1]){
      const cx=x+s*21,high=h+(s>0?12:0)
      block(cx,z,30,39,-3,high,glass,true)
      block(cx,z,26,33,high,high+8,steel)
      block(cx,z,27,34,high+6,high+8,blue)
      for(const n of [-1,1]){
        block(cx+13*s,z+n*19.5,2,1.4,7,high+11,blue)
        block(cx-13*s,z+n*19.5,1.6,1.4,7,high+6,silver)
      }
      mast(cx+8*s,z,high+8,13)
    }
    block(x,z,13,22,h-16,h-8,[1.4,1.1,.74],true)
    block(x,z,13,23,h-16,h-15,blue)
  }
  // An illuminated observation gallery and an antenna rise above the western bank.
  function needle(x,z,h){
    if(!reserve(x,z,54,54))return
    block(x,z,18,18,0,h,steel,false,12)
    for(const s of [-1,1])block(x+8*s,z,1.65,3,0,h,blue)
    block(x,z,32,32,h-13,h-7,silver,false,16)
    block(x,z,48,48,h-7,h+5,[1.4,.97,.68],true,20,rose)
    for(const y of [h-8,h-5,h+4])block(x,z,51,51,y,y+1.35,rose,false,20)
    block(x,z,22,22,h+5,h+10,steel,false,12)
    block(x,z,3.5,3.5,h+10,h+25,blue)
    mast(x,z,h+25,26)
  }
  gates(-39,-551,161)
  gates(911,332,178)
  needle(-330,-357,119)
  needle(1030,15,190)
  function tower(x,z,w,l,h){
    if(!reserve(x,z,w+2,l+2))return
    const style=rand(),ring=style<.115?12:4
    const tint=rand()<.47?[.73,.97,1.24]:[1.17,1,.82]
    const intensity=.71+rand()*.46
    const glass=tint.map(v=>v*intensity)
    const accent=style<.08?blue:style<.21?amber:style<.27?rose:steel
    block(x,z,w,l,-4,h,glass,true,ring,accent)
    block(x,z,w+.5,l+.5,h,h+1.1,accent,false,ring)
    if(style<.62)block(x,z,w*.64,l*.67,h+1,h+4+rand()*6,steel,false,ring)
    if(style>.84&&h>63){
      block(x,z,w*.71,l*.75,h+1,h+17,glass,true,4,style>.925?blue:steel)
      block(x,z,w*.74,l*.78,h+17,h+18,style>.925?blue:steel)
    }
    if(h>68&&style>.12&&style<.32){
      for(const n of [-1,1])block(x+n*(w/2-.6),z+l/2,1.5,.87,9,h,accent)
    }
    if(h>97&&rand()>.4)mast(x,z,h+1,19+rand()*8)
  }
  for(const t of [
    [-56,-32,36,38,42],[-70,-228,35,43,92],[-102,-317,47,34,131],
    [51,-135,39,43,86],[66,-224,41,45,135],[109,-309,47,43,113],
    [-235,-124,38,48,66],[-318,-246,44,43,96],[-421,-336,57,37,105],
    [-255,-373,42,39,83],[-190,-335,41,34,77],[-220,-495,54,45,172],
    [137,-574,36,46,122],[452,-325,47,45,176],[984,260,47,44,142],
  ])tower(...t)
  // Keep the lower docklands and the financial district distinct. Reserve a
  // sightline between the starting grid and the gallery for the showroom.
  for(let j=-20;j<=21;j++)for(let i=-12;i<=28;i++){
    const x=i*68+rand()*26,z=j*68+rand()*26
    const office=z<150||x>830
    if(rand()>(office?.77:.49))continue
    if(x<0&&x>-380&&z<0&&z>x*1.65-75&&z<x*.32-8)continue
    if(z<0&&z>-565&&x>-71&&x<39)continue
    const w=18+rand()*29,l=17+rand()*29
    const h=office?28+rand()**2*138:13+rand()**3*75
    tower(x,z,w,l,h)
  }
  finish()
  const lights=new T.BufferGeometry()
  lights.setAttribute('position',new T.Float32BufferAttribute(points,3))
  group.add(new T.Points(lights,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock},
    vertexShader:`
      uniform float clock;
      varying float power;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(5200./max(1.,-p.z),5.,28.);
        power=exp(-length(p.xyz)*.0016)*(.45+.55*smoothstep(.6,.99,sin(clock*2.8+position.x)));
      }
    `,
    fragmentShader:`
      varying float power;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.097,.032,power*(exp(-r*r*174.)+.28*exp(-r*r*18.)));
        #include <colorspace_fragment>
      }
    `,
  })))
  return (time,camera)=>{
    clock.value=time
    sky.position.copy(camera.position)
  }
}
