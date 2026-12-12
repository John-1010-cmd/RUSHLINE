import * as T from 'three'
import {Batch,mesh,unlit,canvasTexture,V} from './geometry.js'
import {LENGTH,at,sample,wrap,trackGap,seedRandom} from './track.js'
import {corners} from './features.js'
import {buildSkyline} from './skyline.js'
import {buildGantries} from './gantries.js'
import {makeRain} from './rain.js'

const spacing=36
function environment(){
  const map=canvasTexture(1024,512,(c,w,h)=>{
    const rng=seedRandom(334),g=c.createLinearGradient(0,0,0,h)
    for(const [k,col] of [[0,'#1e3150'],[.32,'#7593bc'],[.47,'#abcaed'],[.5,'#283d60'],[.65,'#12213e'],[1,'#151928']])g.addColorStop(k,col)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<115;i++){
      const x=rng()*w,y=118+rng()*122
      c.fillStyle='#172239';c.fillRect(x,y,18,260-y)
      c.fillStyle=i%5?'#9fdaff':'#ffd491'
      for(let j=y;j<260;j+=6)if(rng()>.45)c.fillRect(x+4,j,11,2)
    }
    for(let i=0;i<8;i++){
      c.fillStyle=i%2?'#e4fdff':'#fff3db'
      c.fillRect(i*128,85+(i%3)*11,92,16)
      c.fillRect(i*128,193,54,4)
      c.fillStyle=i%3?'#17dbff':'#fa3a45'
      c.fillRect(i*128,256,118,8)
    }
  })
  map.mapping=T.EquirectangularReflectionMapping
  return map
}

// Metre-space coordinates follow the bank and the curve of the highway.
// A reflected lamp ray intersects the deck between the camera and its pole.
// Rough water breaks that reflection into small moving glints.
function asphalt(){
  const rng=seedRandom(307),grain=new Uint8Array(256*256*4)
  for(let i=0;i<grain.length;i++)grain[i]=rng()*256
  const noise=new T.DataTexture(grain,256,256)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.generateMipmaps=true;noise.minFilter=T.LinearMipmapLinearFilter;noise.magFilter=T.LinearFilter
  noise.needsUpdate=true
  const cars=Array.from({length:6},()=>new T.Vector4())
  const uniforms={
    jets:{value:new T.Vector4()},
    grain:{value:noise},lap:{value:LENGTH},origin:{value:0},lanes:{value:cars},
    interval:{value:spacing},clock:{value:0},eye:{value:0},
  }
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      varying vec2 strip;
      varying float depth;
      void main(){
        strip=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=-p.z;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform vec4 lanes[6],jets;
      uniform float lap,origin,interval,clock,eye;
      varying vec2 strip;
      varying float depth;
      float line(float d,float w){
        float aa=clamp(fwidth(d)*.56,.005,.4);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      float spot(float d){return 1./(1.+d*d);}
      void main(){
        float x=strip.x,d=strip.y,ax=abs(x);
        float gap=mod(d-origin+lap*.5,lap)-lap*.5;
        vec4 grit=texture2D(grain,strip*vec2(.28,.47));
        vec4 wave=texture2D(grain,strip*vec2(.064,.25)+vec2(0.,clock*.028));
        vec4 pool=texture2D(grain,strip*vec2(.0034,.0013));
        float wet=smoothstep(.15,.82,pool.r*.67+wave.r*.21+grit.r*.12);
        float broken=(wave.g-.5)*.91+(grit.g-.5)*1.58+(pool.b-.5)*.24;
        float splash=(wave.r-.5)*2.7+(grit.b-.5)*4.;
        float v=mod(d-5.,interval)-interval*.5;
        float lamps=spot(v*.113);
        float roadgrain=(.50+grit.r*.72+wave.b*.26)*(.76+pool.g*.38);
        float dash=1.-smoothstep(2.,2.16,abs(mod(d,12.)-6.));
        float markings=max(line(ax-2.48,.085)*dash,line(ax-7.03,.114));
        float joint=line(mod(d,44.)-4.,.038);
        vec3 paint=mix(vec3(.038,.063,.104),vec3(.78,.88,.99),markings);
        paint=mix(paint,vec3(.97,.55,.16),line(ax-7.39,.056));
        vec3 rgb=paint*roadgrain*(.36+lamps*.65)*(.96-joint*.43);
        float beam=gap-2.;
        float lateral=x-lanes[0].x-lanes[0].z*clamp(beam,0.,18.);
        float lowBeam=smoothstep(.15,2.,beam)*(1.-smoothstep(19.,55.,beam));
        float cone=spot((abs(lateral)-.79)/(.91+max(0.,beam)*.19));
        rgb+=vec3(.72,.89,1.)*(paint+.033)*cone*lowBeam*1.55*roadgrain;
        // Gantry glow, cool LEDs and warmer sodium lamps alternate in the rain.
        float xp=x+(x-eye)*2.43+broken*1.9;
        float dp=d+(gap+8.)*2.43+splash*2.;
        float lampD=mod(dp-5.,interval)-interval*.5;
        float reflection=spot(lampD*.108)*spot((abs(xp)-5.37)*1.64);
        vec3 light=mix(vec3(.32,.68,1.),vec3(1.,.59,.22),smoothstep(-.64,.6,xp));
        rgb+=light*(reflection*(.72+wet*1.4)+.18*lamps*spot((ax-5.4)*.62))*roadgrain;
        float streak=spot((ax+broken*.5-6.1)*2.4);
        rgb+=vec3(.03,.59,1.)*streak*(.08+pool.r*.24)*roadgrain;
        rgb+=vec3(.09,.13,.18)*wet*spot((x+broken-1.)*.48);
        for(int i=0;i<6;i++){
          vec4 car=lanes[i];
          float ahead=car.y-gap-2.14;
          if(car.w>0.&&ahead>0.&&ahead<11.){
            float offset=x-car.x+broken*.39;
            float red=spot((abs(offset)-.72)*3.9)*spot((ahead-1.2)*.4);
            float glow=i==0?1.-.79*jets.x:1.;
            rgb+=vec3(1.,.036,.009)*red*car.w*glow*(.4+wet)*roadgrain;
          }
        }
        // Split the spray of blue light across both banks of tailpipes.
        // The local road coordinates rotate with the car during a slide.
        if(jets.x>0.&&gap<0.&&gap> -7.5){
          vec2 rear=vec2(x-lanes[0].x,-gap);
          vec2 axis=vec2(-sin(lanes[0].z),cos(lanes[0].z));
          float along=dot(rear,axis)-jets.z;
          float crossJet=abs(dot(rear,vec2(axis.y,-axis.x))+broken*.16)-jets.y;
          float core=spot(crossJet*6.)*spot((along-.45-jets.w+splash*.055)*2.35);
          float spill=spot(crossJet*2.6)*spot((along-.72-splash*.18)*1.6);
          float energy=jets.x*(.22+wet*.88)*roadgrain*smoothstep(-.4,.18,along);
          rgb+=vec3(.015,.4,1.)*core*energy*1.32+vec3(.02,.1,.56)*spill*energy;
        }
        rgb+=vec3(.19,.29,.42)*smoothstep(38.,240.,depth)*.48;
        rgb=mix(rgb,vec3(.018,.04,.087),smoothstep(95.,430.,depth));
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  })
  function update(race,t,menu,jets){
    const p=race.player
    const [sx,sy,sz]=p.spec.scale
    const a=jets.outlets[0],b=jets.outlets[jets.outlets.length/2-1]
    uniforms.jets.value.set(menu?0:jets.intensity,Math.abs(a.x+b.x)*sx*.5,(a.z+b.z)*sz*.5,a.y*sy)
    uniforms.origin.value=menu?47:wrap(p.d)
    uniforms.eye.value=menu?5:p.x
    uniforms.clock.value=t
    for(const car of race.drivers){
      const gap=trackGap(p.d,car.d)
      cars[car.id].set(car.x,gap,car.heading,menu||car.finish||gap>110||gap< -8?0:car.id?.68:1.23)
    }
  }
  return {mat,update}
}

function deck(group,mat){
  const positions=[],tex=[],index=[]
  const n=Math.ceil(LENGTH/1.65)
  const chunks=[],bulbs=[],tints=[]
  let barrier=new Batch(),lamps=new Batch()
  const fixed=unlit(0xffffff,{vertexColors:true,side:T.DoubleSide})
  // Keep nearby guardrails and poles in small batches. The distant ones
  // disappear into the fog long before the city skyline does.
  function chunk(batch){
    const part=batch.finish(group,fixed,false)
    if(part){
      part.geometry.computeBoundingSphere()
      chunks.push(part)
    }
    return new Batch()
  }
  let prev
  for(let i=0;i<=n;i++){
    const d=LENGTH*i/n,q=sample(d)
    for(const s of [-1,1]){
      positions.push(...at(q,7.83*s).toArray())
      tex.push(7.83*s,d)
      if(!prev)continue
      const a=(x,y)=>at(prev,x*s,y),b=(x,y)=>at(q,x*s,y)
      const band=(x,y,x1,y1,color)=>barrier.quad(a(x,y),b(x,y),b(x1,y1),a(x1,y1),color)
      band(7.63,-.05,7.77,.39,0x42495a)
      band(7.77,.39,7.84,.88,i%3?0x243449:0x28384d)
      band(7.84,.88,8.19,.92,0x7a91a7)
      band(7.806,.65,7.815,.727,i%28<23?0x42c9eb:0x185987)
      band(7.86,1.17,7.86,1.30,0x415c79)
      band(7.86,1.30,8,1.30,0xc1d6ef)
      if(i%3===0)barrier.block(b(7.96,1.047),.113,.34,.134,0x46546c,q.yaw)
      if(i%5===0){
        barrier.block(b(7.72,.484),.10,.148,.21,0xffac49,q.yaw)
        barrier.block(b(6.78,.019),.115,.034,.184,0xffe7b4,q.yaw)
      }
    }
    if(i){const k=i*2;index.push(k-2,k-1,k,k,k-1,k+1)}
    prev=q
    if(i&&i%160===0)barrier=chunk(barrier)
  }
  barrier=chunk(barrier)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  geo.setIndex(index)
  mesh(group,geo,mat)
  let count=0
  for(let d=23;d<LENGTH;d+=spacing){
    if(count++%10===9)lamps=chunk(lamps)
    if([65,713,1887,3150,4838,5760].some(p=>Math.abs(p-d)<4))continue
    const q=sample(d)
    for(const s of [-1,1]){
      const p=(x,y)=>at(q,s*x,y)
      const col=s===1?0xffd4a1:0xb3e3ff
      lamps.rod(p(8.07,.15),p(8.07,7.28),.114,.074,0x53657d,5)
      lamps.rod(p(8.07,7.28),p(7.52,7.92),.075,.065,0x748498,5)
      lamps.rod(p(7.52,7.92),p(5.42,7.99),.063,.059,0x818ea0,5)
      lamps.block(p(5.45,7.98),1.62,.18,.44,0x3c4f6a,q.yaw)
      lamps.block(p(5.45,7.866),1.42,.094,.39,col,q.yaw)
      bulbs.push(...p(5.45,7.79).toArray())
      tints.push(...new T.Color(col).toArray())
    }
  }
  for(const turn of corners){
    const s=-turn.side
    for(let i=-3;i<=3;i++){
      const q=sample(turn.d+i*6.8)
      const p=(x,y,z=0)=>at(q,s*x,y,z)
      barrier.block(p(8.075,1.88),.18,1.18,1.6,0x111928,q.yaw)
      for(const a of [-1,1])barrier.quad(p(7.96,1.88+a*.49,-.53),p(7.96,1.88,-.01),p(7.96,1.88,.45),p(7.96,1.88+a*.49,-.07),0xffb328)
    }
  }
  for(let i=0;i<28;i++)for(let j=0;j<3;j++){
    const q=sample(-.48*j)
    barrier.block(at(q,(i-13.5)*.5,.012),.5,.018,.48,(i+j)%2?0xe7f3ff:0x111829,q.yaw)
  }
  chunk(lamps)
  barrier.finish(group,fixed,false)
  const lights=new T.BufferGeometry()
  lights.setAttribute('position',new T.Float32BufferAttribute(bulbs,3))
  lights.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:true,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 hue;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(3850./max(3.,-p.z),9.,340.);
        hue=color*exp(-length(p.xyz)*.006);
      }`,
    fragmentShader:`
      varying vec3 hue;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float r=dot(uv,uv);
        float cone=.16*exp(-r*15.)+.53*exp(-r*152.)+.54*exp(-abs(uv.y)*130.-uv.x*uv.x*15.);
        gl_FragColor=vec4(hue,cone);
        #include <colorspace_fragment>
      }`,
  })
  group.add(new T.Points(lights,material))
  const bay=mesh(group,new T.PlaneGeometry(5200,5200),unlit(0x111e31),520,0,0)
  bay.rotation.x=-Math.PI/2
  return camera=>{
    for(const part of chunks){
      const {center,radius}=part.geometry.boundingSphere
      part.visible=center.distanceToSquared(camera.position)<(radius+690)**2
    }
  }
}

export function expressway(group){
  const road=asphalt()
  const showDeck=deck(group,road.mat)
  buildGantries(group)
  const skyline=buildSkyline(group),rain=makeRain(group)
  return {
    env:environment(),
    draw(race,t,camera,level,menu,jets){
      showDeck(camera)
      skyline(t,camera)
      road.update(race,t,menu,jets)
      rain(race,t,camera,level,menu)
    },
  }
}
