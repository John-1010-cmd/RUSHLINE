import * as T from 'three'
import { V, Batch, mesh, matte, unlit } from './geometry.js'
import {seedRandom,sample,LENGTH} from './track.js'

const skyFragment = `
varying vec3 direction;
uniform float clockTime;
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), u=fract(p); u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
void main() {
  vec3 dir=normalize(direction);
  float h=clamp(dir.y,0.,1.);
  vec3 c=mix(vec3(1.,.955,.847),vec3(.431,.83,1.),smoothstep(.0,.133,h));
  c=mix(c,vec3(.048,.49,.92),pow(smoothstep(.04,.45,h),.63));
  c=mix(c,vec3(.044,.26,.67),smoothstep(.57,1.,h));
  float light=max(0.,dot(dir,normalize(vec3(-.47,.47,-.88))));
  c+=vec3(1.,.77,.5)*(.23*pow(light,5.)+.55*pow(light,75.)+1.9*pow(light,1150.));
  if(dir.y>.008){
    vec2 uv=(dir.xz/max(.012,dir.y))*.79+vec2(clockTime*.005,1.2);
    float n=noise(uv*1.05)*.575+noise(uv*2.5)*.25+noise(uv*5.)*.125+noise(uv*10.)*.05;
    float visible=smoothstep(.03,.09,h)*(1.-smoothstep(.32,.8,h));
    float puff=smoothstep(.547,.566,n);
    vec3 cloud=mix(vec3(.77,.883,.947),vec3(1.,.994,.95),smoothstep(.59,.697,n));
    c=mix(c,cloud,puff*visible*.96);
    c=mix(c,vec3(1.),visible*.28*smoothstep(.515,.58,n));
  }
  gl_FragColor=vec4(c,1.);
}
`
const waterFragment = `
varying vec3 world;
uniform float clockTime;
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), u=fract(p); u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
void main(){
  vec3 delta=world-cameraPosition;
  float dist=length(delta);
  vec2 coord=world.xz;
  float t=clockTime*.46;
  vec2 uv=vec2(coord.x*.31+coord.y*.34,coord.x*.94-coord.y*.67);
  float fine=noise(uv+vec2(t,-t))*.6+noise(uv*2.1+t*.82)*.4;
  float roll=noise(coord*.029+t*.04);
  float grad=smoothstep(45.,276.,dist+roll*47.);
  vec3 c=mix(vec3(.02,.83,.795),vec3(.015,.493,.757),grad);
  c+=vec3(.06,.08,.08)*(fine+roll-.9);
  float sun=pow(max(0.,dot(normalize(delta.xz),normalize(vec2(-.47,-.88)))),12.);
  float spec=smoothstep(.735-.105*sun,.83-.088*sun,fine);
  c=mix(c,vec3(.97,1.,.99),spec*(.47+.53*sun)*(1.-smoothstep(80.,410.,dist)));
  c=mix(c,vec3(.78,.87,.93),smoothstep(205.,950.,dist));
  gl_FragColor=vec4(c,1.);
}
`

export function buildHorizon(scene) {
  const time={value:0}
  const sky=mesh(scene,new T.SphereGeometry(1950,36,22),
    new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{clockTime:time},fragmentShader:skyFragment,
      vertexShader:'varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
    }))
  sky.renderOrder=10
  const water=mesh(scene,new T.PlaneGeometry(4200,4200),new T.ShaderMaterial({
    uniforms:{clockTime:time},fragmentShader:waterFragment,
    vertexShader:'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}'
  }),350,0,40)
  water.rotation.x=-Math.PI/2

  const rng=seedRandom(128), range=(a,b)=>a+rng()*(b-a)
  const hills=new Batch()
  function island(x,z,w,h,l,color,facets=17){
    const rim=Array.from({length:facets},()=>range(.79,1.17))
    let last
    for(const [y,rad,variation] of [[-4,1,0],[.12,.88,.06],[.46,.56,.18],[.81,.27,.19],[1,.03,.02]]){
      const ring=rim.map((r,i)=>{
        const a=i*2*Math.PI/facets, rr=rad*r*range(.86,1.12)
        return V(x+(Math.cos(a)*rr+.12*(1-rad))*w,y<0?y:h*(y+variation*rng()),z+Math.sin(a)*rr*l)
      })
      if(last)for(let i=0;i<facets;i++){
        const k=(i+1)%facets
        hills.quad(last[i],ring[i],ring[k],last[k],y<.2?0xc4b598:color)
      }
      last=ring
    }
  }
  const road=Array.from({length:Math.ceil(LENGTH/24)},(_,i)=>sample(i*24))
  function clearOfRoute(x,z,w,l){
    return !road.some(p=>((p.x-x)/(w*1.43+26))**2+((p.z-z)/(l*1.43+26))**2<1)
  }
  for(let i=0;i<64;i++){
    const a=Math.PI*2*i/64
    const d=range(860,1020)
    const x=370+Math.cos(a)*d,z=45+Math.sin(a)*d
    if(clearOfRoute(x,z,182,187))island(x,z,range(74,182),range(32,102),range(69,187),i%2?0x528da7:0x7196ad)
  }
  for(let i=0;i<26;i++){
    const a=.055+i*.118
    island(490+Math.cos(a)*964,687+Math.sin(a)*837,range(100,193),range(58,150),range(95,169),i%2?0x7093aa:0x4895a2)
  }
  for(const [x,z,w,h,l] of [
    [-375,-130,64,31,100],[-355,-35,55,37,78],[-470,-215,96,52,94],
    [-122,-486,123,58,89],[-31,-390,62,43,49],[-123,-335,33,21,25],
    [483,-608,109,62,130],[982,257,58,54,120],[596,756,130,68,114],[1138,588,63,52,82],[-89,875,150,68,99],
    [232,6,142,121,92],[389,-90,144,156,112],[514,45,101,113,119],[321,149,93,87,62],
  ]) if(clearOfRoute(x,z,w,l))island(x,z,w,h,l,x>0&&x<630&&Math.abs(z)<200?0x719681:0x5a9194)
  // A lighthouse and a tiny harbour on the outer headland.
  function beacon(x,z,h){
    island(x,z,23,h,18,0x698858,12)
    const origin=V(x,h*.84,z)
    const at=(y)=>origin.clone().add(V(0,y))
    for(let i=0;i<5;i++) hills.rod(at(i*3.6),at(i*3.6+3.6),3.4-i*.28,3.12-i*.28,i%2?0xee5336:0xfff9da,12)
    hills.rod(at(18),at(18.8),2.9,2.9,0x384556,12)
    hills.rod(at(18.8),at(21.6),1.7,1.7,0xffda7a,12)
    hills.rod(at(21.6),at(23.1),2.5,.1,0xd34220,12)
    hills.rod(at(23),at(25),.12,.12,0x384556,5)
    hills.block(V(x+5,h*.58,z+5),6,h*.76,5,0xffeed4)
    hills.block(V(x+5,h*.96,z+5),6.8,.82,5.6,0xd9542b)
    hills.block(V(x+5,h*.77,z+7.6),1.28,2.12,.28,0x355263)
    for(let i=0;i<11;i++){
      const a=i*2.4, u=13+Math.cos(i*17)*3
      const pos=V(x+Math.cos(a)*u,h*.21,z+Math.sin(a)*u*.71)
      hills.rock(pos,3.12,1.72+Math.sin(i)*.88,2.87,i%3?0x568548:0xb49d7a,rng,6)
    }
  }
  beacon(-172,-213,10)
  beacon(875,-199,12)
  beacon(565,409,10)
  beacon(1134,900,23)
  beacon(70,924,15)
  function boat(x,z,s){
    const origin=V(x,.12,z)
    const at=(u,y,v)=>origin.clone().add(V(u*s,y*s,v*s))
    hills.rod(at(0,0,0),at(0,12,0),.109*s,.104*s,0xc2b199,5)
    hills.tri(at(-.2,11.9,0),at(-.2,1.7,0),at(-4.2,2,2),0xfffbe5)
    hills.tri(at(.2,10,0),at(.2,1.75,0),at(3.3,2,-1),0xffffff)
    hills.block(at(0,.41,0),8*s,.88*s,2.1*s,0xfefbf5,.3)
    hills.block(at(0,1.07,0),4.7*s,.67*s,1.7*s,0x476381,.3)
    hills.block(at(0,1.45,0),4.9*s,.21*s,1.85*s,0xfffcdf,.3)
  }
  for (const p of [[-85,-121,1.04],[-185,-181,1.45],[-131,-91,.7],[-139,21,1.11],[-206,-325,.86],[745,-367,1.3],[904,99,1],[316,460,.96],[745,408,.92],[684,374,1.2],[980,1049,1.4],[832,1056,1.6],[373,1129,1.45],[98,953,1.9]])boat(...p)
  for(let j=0;j<58;j++){
    const x=range(-351,-304), z=range(-167,-44)
    const y=range(3,8)+Math.max(0,-(x+303)*.31)
    const col=[0xffe4ae,0xfffce7,0xffc99e][j%3]
    if(j%4===1) hills.rod(V(x,0,z),V(x,y+3,z),3,.3,0x3a8553,7)
    else {
      hills.block(V(x,y*.5,z),8,y,11,col)
      hills.block(V(x,y,z),8.9,1.57,11.4,j%3?0xf48b51:0xffebcf)
      for(let k=-1;k<=1;k++) hills.block(V(x+4.1,y-2.7,z+k*3),.16,2,1.44,0x256681)
    }
  }
  // White villas cluster on the sea-facing slopes.
  for(let i=0;i<125;i++){
    const x=range(-124,10), z=range(-431,-375)
    const y=range(1,7)+Math.max(0,27-((x+60)**2*.0024+(z+437)**2*.006))
    hills.block(V(x,y*.5,z),range(5,11),y,9,0xfff3da)
    hills.block(V(x,y+.5,z),10,1.2,9,i%3?0xac6443:0xf9e6cb)
  }
  hills.finish(scene,matte(0xffffff,{vertexColors:true,side:T.DoubleSide}),false)

  const birds=new T.Group()
  const flock=new Batch()
  for(let i=0;i<8;i++){
    const p=V(range(-42,41),range(-6,6),range(-14,15)),s=range(.8,1.8)
    for(const n of [1,-1]){
      const middle=p.clone().add(V(n*s*.62,s*.36,0))
      flock.tri(p,middle,p.clone().add(V(n*s*.58,s*.18,s*.3)),0x233e54)
      flock.tri(middle,p.clone().add(V(n*s*1.38,-.04,s*.36)),p.clone().add(V(n*s*.58,s*.18,s*.3)),0x233e54)
    }
  }
  flock.finish(birds,unlit(0xffffff,{vertexColors:true,side:T.DoubleSide}),false)
  scene.add(birds)
  return (t,camera)=>{
    time.value=t
    sky.position.copy(camera.position)
    birds.position.set(-133+Math.sin(t*.048)*70,44+Math.sin(t*.3)*1.5,-153+Math.cos(t*.048)*35)
    birds.rotation.y=Math.sin(t*.05)*.54
  }
}
