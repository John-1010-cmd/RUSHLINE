import * as T from 'three'
import {Batch,V,mesh,matte,unlit} from './geometry.js'
import {at,sample,seedRandom,LENGTH,shortcuts} from './track.js'

const sunset=`
varying vec3 direction;
uniform float time;
float hash(vec2 v){
  vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  vec3 ray=normalize(direction);
  float h=max(0.,ray.y);
  vec3 c=mix(vec3(.99,.58,.42),vec3(1.,.76,.53),smoothstep(0.,.09,h));
  c=mix(c,vec3(.82,.38,.43),smoothstep(.07,.31,h));
  c=mix(c,vec3(.27,.22,.45),smoothstep(.21,.56,h));
  c=mix(c,vec3(.091,.13,.29),smoothstep(.39,.96,h));
  float disc=length(ray-normalize(vec3(.29,.18,-1.)));
  c+=vec3(.22,.16,.06)*exp(-3.5*disc)+vec3(.75,.51,.22)*exp(-14.*disc);
  vec2 p=ray.xz*vec2(.7,2.6)/max(.022,h)+vec2(.003*time,-2.);
  float cloud=noise(p)*.55+noise(p*2.8)*.25+noise(p*5.7)*.2;
  c=mix(c,mix(vec3(1.,.71,.55),vec3(.56,.33,.48),smoothstep(.54,.74,cloud)),
    smoothstep(.47,.63,cloud)*smoothstep(.04,.18,h)*(1.-smoothstep(.35,.66,h))*.75);
  c=mix(c,vec3(1.,.996,.82),1.-smoothstep(.047,.050,disc));
  gl_FragColor=vec4(c,1.);
}`

// Erosion follows the same irregular outline through each sandstone layer.
function mesa(batch,x,z,r,h,rand){
  const shape=Array.from({length:11},(_,i)=>{
    const a=i*Math.PI*2/11,scale=.84+rand()*.25
    return [Math.cos(a)*scale,Math.sin(a)*scale,rand()*.056]
  })
  let last
  for(const [height,radius,color] of [
    [0,1,0],[.22,.78,0xb85b42],[.38,.63,0xc86441],[.43,.61,0x9d4940],
    [.48,.56,0xe88b56],[.70,.52,0xb75336],[.73,.49,0xe68a55],
    [.8,.38,0xcd6e44],[.95,.37,0x9f4231],[1,.39,0xe2804a],
  ]){
    const ring=shape.map(([a,b,w])=>V(x+r*a*radius,(h+4)*(height+w)-8,z+r*b*radius))
    if(last)for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      batch.quad(last[i],ring[i],ring[j],last[j],color)
    }
    last=ring
  }
  for(let i=1;i<last.length-1;i++)batch.tri(last[0],last[i+1],last[i],0xf7a469)
}

function balloon(group,base,accent){
  const b=new Batch(),p=(a,y,r)=>V(Math.cos(a)*r,y,Math.sin(a)*r)
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,z=a+Math.PI/8
    let prev
    for(const [y,r] of [[4,1.6],[9,4.8],[14,7.2],[18,7.4],[21.5,5.7],[23,3.5],[23.5,0]]){
      if(prev){
        const [h,s]=prev
        b.quad(p(a,h,s),p(a,y,r),p(z,y,r),p(z,h,s),i%4===0?0xffedd0:i%4===2?0xf16327:accent)
      }
      prev=[y,r]
    }
    if(i%4===0)b.rod(p(a,1,.82),p(a,4,1.55),.082,.082,0x4e2835,4)
  }
  b.block(V(0,.5,0),1.7,1.3,1.7,0x6f3326)
  b.block(V(0,2,0),.7,.95,.7,0xffbc39)
  const balloon=b.finish(group,matte(0xffffff,{side:T.DoubleSide,vertexColors:true}),false)
  return time=>{
    balloon.position.copy(base)
    balloon.position.x+=13*Math.sin(time*.049+base.y)
    balloon.position.y+=3.5*Math.sin(time*.23+base.x)
    balloon.rotation.y=time*.023
  }
}

export function canyonSky(group){
  const time={value:0}
  const sky=mesh(group,new T.SphereGeometry(1900,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time},fragmentShader:sunset,
    vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  }))
  sky.renderOrder=10
  const floor=mesh(group,new T.PlaneGeometry(4400,4400),unlit(0xc5724b),380,-.5,80)
  floor.rotation.x=-Math.PI/2
  const rand=seedRandom(36721)
  const road=[]
  for(let d=0;d<LENGTH;d+=13)road.push(sample(d))
  for(const f of shortcuts)for(let d=f.start;d<f.end;d+=13)road.push(sample(d,true))
  const rock=matte(0xffffff,{side:T.DoubleSide,vertexColors:true})
  // One batch per canyon sector keeps most of the skyline out of the draw list.
  for(let x=-800;x<1600;x+=300)for(let z=-1200;z<1400;z+=300){
    const b=new Batch()
    for(let i=0;i<10;i++){
      const X=x+rand()*300,Z=z+rand()*300,r=18+rand()*78
      if(road.some(p=>(p.x-X)**2+(p.z-Z)**2<(r*1.12+25)**2))continue
      const h=19+r*.49+rand()*96
      mesa(b,X,Z,r,h,rand)
      if(i%3===1)mesa(b,X+.45*r,Z,r*.49,h*.73,rand)
    }
    b.finish(group,rock,false)
  }
  const balloons=[[95,-78,36,0x783652],[240,78,48,0x23636c],[1020,57,62,0x733550],
    [2680,-82,46,0x226d74],[4230,-78,41,0x843b57],[6210,53,51,0x326183]]
    .map(([d,x,y,c])=>balloon(group,at(sample(d),x,y),c))
  return (t,camera)=>{
    time.value=t
    sky.position.copy(camera.position)
    for(const move of balloons)move(t)
  }
}
