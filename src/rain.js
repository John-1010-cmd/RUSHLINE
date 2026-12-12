import * as T from 'three'
import {sample,seedRandom,trackGap} from './track.js'

// One draw for each of the three particle families. All animation happens on
// the GPU. Stable seeds keep the field continuous across quality changes.
function particles(group,count,uniforms,vertexShader,fragmentShader){
  const square=new T.PlaneGeometry(2,2)
  const geometry=new T.InstancedBufferGeometry()
  geometry.setIndex(square.index)
  geometry.setAttribute('position',square.getAttribute('position'))
  const rng=seedRandom(712+count)
  const seeds=Float32Array.from({length:count*4},rng)
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms,vertexShader:'attribute vec4 seed; uniform float time; varying vec2 uv0; varying vec4 tint;\n'+vertexShader,
    fragmentShader:'varying vec2 uv0; varying vec4 tint;\n'+fragmentShader,
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  group.add(mesh)
  return density=>{geometry.instanceCount=Math.floor(count*density)}
}

// Wind and gravity are world-aligned. Motion of the chase camera stretches
// each drop along its projected velocity over the exposure interval.
const falling=`
  uniform vec3 ahead,velocity;
  uniform float strength;
  void main(){
    bool closeUp=seed.w<.105;
    vec3 cell=closeUp?vec3(15.,10.,15.):vec3(48.,27.,48.);
    vec3 motion=vec3(2.6+seed.y,-12.-6.*fract(seed.w*13.),-1.9);
    vec3 bias=ahead*cell.z*.22;
    vec3 offset=mod(seed.xyz*cell+time*motion-cameraPosition-bias,cell)-.5*cell;
    vec3 p=offset+bias;
    vec3 eye=mat3(viewMatrix)*p;
    float depth=-eye.z;
    if(depth<1.4){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 edge=abs(offset/cell);
    float fade=1.-smoothstep(.39,.5,max(max(edge.x,edge.z),edge.y));
    fade*=smoothstep(1.4,3.5,depth)*(1.-smoothstep(18.,36.,depth));
    vec3 flow=mat3(viewMatrix)*(motion-velocity);
    vec2 streak=(flow.xy+eye.xy*flow.z/depth)*(.004+.005*seed.z);
    vec2 crossway=vec2(streak.y,-streak.x)/max(length(streak),.0001);
    eye.xy+=position.y*streak+position.x*crossway*(.002+depth*.00094);
    gl_Position=projectionMatrix*vec4(eye,1.);
    uv0=position.xy;
    tint=vec4(.64,.82,1.,fade*strength*(.16+.27*fract(37.*seed.w)));
  }
`
const streak=`
  void main(){
    float a=(1.-abs(uv0.x))*(1.-uv0.y*uv0.y);
    gl_FragColor=vec4(tint.rgb,tint.a*a);
  }
`

// Emit at the two rear contact patches of each visible car. Mist trails the
// tyres, while larger droplets leave the tread on short ballistic arcs.
const wheelWake=`
  uniform vec4 axle[6],side[6];
  void main(){
    int id=gl_InstanceID%6;
    vec4 car=axle[id],wheel=side[id];
    if(car.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    float signX=seed.x<.5?-1.:1.;
    bool mist=seed.w<.235;
    float age=fract(time*(mist?3.3:5.1)+seed.y);
    float pace=car.w;
    float dist=age*(.48+pace*(mist?4.7:3.45))*(.54+.6*seed.z);
    float spread=age*(.1+pace)*(1.25*seed.w+.5*seed.z-.12);
    vec2 along=normalize(vec2(wheel.y,-wheel.x));
    vec3 p=car.xyz;
    p.xz+=wheel.xy*(signX*(1.+spread)+age*wheel.w)-dist*along;
    p.y-=dist*wheel.z;
    p.y+=mist?age*(.22+.75*seed.z)*pace:
      age*(1.-age)*(.25+pace*2.9)*seed.z;
    vec4 eye=viewMatrix*vec4(p,1.);
    if(eye.z>-.5){gl_Position=vec4(2.,2.,2.,1.);return;}
    if(mist){
      eye.xy+=position.xy*(.21+age*.86)*vec2(1.,.76);
    }else{
      vec3 flow=mat3(viewMatrix)*vec3(0.,(1.-age*2.)*seed.z,0.);
      vec2 speed=flow.xy-eye.xy*.72/eye.z;
      vec2 dir=speed/max(.001,length(speed));
      eye.xy+=position.x*vec2(dir.y,-dir.x)*(.004+.006*seed.w)+position.y*speed*(.024+.046*pace);
    }
    gl_Position=projectionMatrix*eye;
    uv0=position.xy;
    float opacity=(mist?.075:.55)*pace*(1.-age)*smoothstep(0.,.16,age);
    vec3 color=mix(vec3(1.,.48,.44),vec3(.58,.75,.94),smoothstep(.03,.37,age));
    tint=vec4(color,opacity);
  }
`
const plume=`
  void main(){
    float a=max(0.,1.-dot(uv0,uv0));
    gl_FragColor=vec4(tint.rgb,tint.a*a*a);
  }
`

// Road-space positions keep the small impact rings on the tarmac as the
// camera passes. Local curvature and grade are sufficient for this short span.
const puddles=`
  uniform vec4 road,tangent;
  void main(){
    float age=fract(time*(2.7+seed.w)+seed.z);
    float d=mod(seed.x*27.-road.w,27.)-8.;
    float x=(seed.y-.5)*12.8+.5*tangent.w*d*d;
    float radius=.026+age*(.068+.076*seed.w);
    vec3 p=road.xyz;
    p.xz+=tangent.xy*d+vec2(-tangent.y,tangent.x)*x+position.xy*vec2(radius,-radius);
    p.y+=.049+tangent.z*d;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    uv0=position.xy;
    tint=vec4(.55,.79,1.,.32*(1.-age));
  }
`
const ripple=`
  void main(){
    float ring=1.-smoothstep(.02,.18,abs(length(uv0)-.78));
    gl_FragColor=vec4(tint.rgb,tint.a*ring);
  }
`

export function makeRain(group){
  const ahead=new T.Vector3(),velocity=new T.Vector3()
  const road=new T.Vector4(),tangent=new T.Vector4()
  const axle=Array.from({length:6},()=>new T.Vector4())
  const side=Array.from({length:6},()=>new T.Vector4())
  const time={value:0},strength={value:1}
  const drops=particles(group,3250,{time,strength,ahead:{value:ahead},velocity:{value:velocity}},falling,streak)
  const wake=particles(group,1512,{time,axle:{value:axle},side:{value:side}},wheelWake,plume)
  const rings=particles(group,240,{time,road:{value:road},tangent:{value:tangent}},puddles,ripple)
  return function update(race,clock,camera,level,menu){
    const p=race.player,q=sample(menu?47:p.d),density=level.particles
    time.value=menu?0:clock
    strength.value=menu?.48:1
    camera.getWorldDirection(ahead)
    velocity.set(q.tx,q.slope,q.tz).multiplyScalar(menu?0:p.speed*.68)
    road.set(q.x,q.y,q.z,menu?47:p.d)
    tangent.set(q.tx,q.tz,q.slope,q.k)
    drops(density)
    rings(density)
    let active=false
    for(const car of race.drivers){
      const a=axle[car.id],gap=trackGap(p.d,car.d)
      a.w=0
      if(menu||car.finish||gap< -5||gap>54||car.speed<4)continue
      active=true
      const t=car===p?q:sample(car.d)
      const sin=Math.sin(car.heading),cos=Math.cos(car.heading)
      const half=car.spec.wheelbase*.5,width=car.spec.halfWidth*.876
      const x=car.x-half*sin,d=-half*cos-.14
      a.set(t.x-t.tz*x+t.tx*d,t.y+.075+t.slope*d,t.z+t.tx*x+t.tz*d,Math.min(1,(car.speed-4)/54))
      side[car.id].set((-t.tz*cos-t.tx*sin)*width,(t.tx*cos-t.tz*sin)*width,t.slope,sin*2)
    }
    wake(active?density:0)
  }
}
