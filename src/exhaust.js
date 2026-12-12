import * as T from 'three'

// The rear valance curves away from the centreline. Bend each mouth
// separately, including the two outer pipes on the GT.
const pipes={
  gt:   {x:[.616,.780],y:.285,z:2.367,radius:.063},
  rally:{x:[.762],y:.296,z:2.420,radius:.081},
  nova: {x:[.748],y:.573,z:2.360,radius:.146},
  v8:   {x:[.738],y:.285,z:2.429,radius:.088},
}

// A ribbon extends along the exhaust axis, facing the camera across its
// width. A second quad fills the throat even when viewed end-on. All the
// outlets, their hot cores and the surrounding glow share one draw call.
function geometry(outlets){
  const geo=new T.BufferGeometry()
  const positions=[],coordinates=[],indices=[]
  for(const [i,p] of outlets.entries()){
    for(const halo of [0,1]){
      const base=positions.length/3
      for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){
        positions.push(p.x,p.y,p.z)
        coordinates.push(x*3.4,halo?(2*y-1)*3.4:y*1.18,halo,i*2.37)
      }
      indices.push(base,base+1,base+2,base,base+2,base+3)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('jet',new T.Float32BufferAttribute(coordinates,4))
  geo.setIndex(indices)
  return geo
}

const vertexShader=`
  attribute vec4 jet;
  uniform float clock,pressure,reach,radius,slot;
  varying vec4 flame;
  void main(){
    flame=jet;
    vec3 origin=(modelViewMatrix*vec4(position,1.)).xyz;
    float width=radius*(.68+.32*pressure);
    if(jet.z>.5){
      // Flatten the flash across the wide slot on the X.
      origin.xy+=jet.xy*width*vec2(1.,1.-slot*.65);
      origin-=normalize(origin)*.047;
    }else{
      float pulse=.94+.065*sin(clock*33.+jet.w)+.052*sin(clock*47.-jet.w);
      vec3 flow=mat3(modelViewMatrix)*vec3(sign(position.x)*.042,.022,1.);
      vec3 side=cross(flow,origin);
      side/=max(length(side),.0001);
      origin+=side*jet.x*width+flow*jet.y*reach*pulse;
    }
    gl_Position=projectionMatrix*vec4(origin,1.);
  }`

const fragmentShader=`
  uniform float clock,pressure,night,slot;
  varying vec4 flame;
  float bell(float x){return exp(-x*x);}
  void main(){
    float x=flame.x,t=flame.y,seed=flame.w;
    float energy=pressure*(1.-night*.12);
    if(flame.z>.5){
      float rr=x*x+t*t;
      float flash=exp(-mix(rr*1.65,x*x*x*x+2.2*t*t,slot));
      float haze=exp(-rr*.36);
      vec3 light=vec3(.80,.95,1.)*flash+vec3(.05,.41,.96)*haze;
      gl_FragColor=vec4(light,flash*.82)*energy;
      return;
    }
    // Two waves advect at different rates. The shear layer rolls up
    // farther downstream while the white centre stays anchored.
    float a=sin(t*12.-clock*27.+seed);
    float b=sin(t*28.-clock*51.-seed+1.3*a);
    float eddy=.63*a+.37*b;
    float u=x-t*(.14*a+.076*b);
    float w=max(.14,1.-.91*t+.075*eddy);
    float r=u/w;
    float envelope=1.-smoothstep(.46,1.03,t+.085*eddy);
    float shock=.80+.20*cos(t*34.+eddy*1.4);
    float core=bell(2.24*r)*bell(3.6*t)+bell(4.6*r)*bell(1.98*t)*shock*.48;
    float blue=bell(.98*r)*envelope*shock;
    float haze=bell(.66*u)*bell(2.42*t);
    // Thin tongues peel away from the jet and break into short streaks.
    float split=bell((abs(u)-w*.72-.32*t-.045*b)*5.)*smoothstep(.06,.38,t);
    float tips=split*(.39+.30*sin(x*2.+t*13.-clock*34.))*envelope;
    float cycle=clock*3.8+seed;
    float travel=fract(cycle);
    float drift=sin(35.*floor(cycle)+seed+1.4);
    float fleck=bell((t-.32-travel*.69)*17.)*bell((x-drift*(.96+1.24*t))*8.);
    tips+=fleck*sin(travel*3.14159)*.93;
    vec3 rgb=vec3(.12,.12,.74)*haze+vec3(.025,.54,1.)*blue
            +vec3(.88,.99,1.)*core+vec3(.25,.79,1.)*tips;
    float alpha=min(.97,blue+core+tips+.09*haze);
    gl_FragColor=vec4(rgb,alpha)*energy;
  }`

export function exhaustJets(body,spec,form){
  const {x,y,z,radius}=pipes[spec.id]
  const outlets=[-1,1].flatMap(side=>x.map(offset=>form(side*offset,y,z,new T.Vector3())))
  const uniforms={
    clock:{value:0},pressure:{value:0},reach:{value:0},night:{value:0},
    radius:{value:radius},slot:{value:Number(spec.id==='nova')},
  }
  // Premultiplied light lets the low-density fringe add colour to the road,
  // while the dense core remains saturated against bright daytime asphalt.
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    side:T.DoubleSide,forceSinglePass:true,premultipliedAlpha:true,
  })
  const mesh=new T.Mesh(geometry(outlets),material)
  mesh.userData.exhaust=true
  mesh.frustumCulled=false
  mesh.visible=false
  body.add(mesh)
  function reset(){
    mesh.visible=false
    uniforms.clock.value=uniforms.pressure.value=uniforms.reach.value=0
  }
  function update(dt,mode,boost,pad,speed,night){
    if(mode==='menu'||mode==='countdown')return reset()
    if(mode!=='race'||dt<=0)return
    const target=boost?1:pad?.78:0
    const energy=uniforms.pressure.value
    if(!target&&!energy)return
    const pressure=target>energy?Math.min(target,energy+dt*16):Math.max(target,energy-dt*6)
    mesh.visible=pressure>0
    uniforms.pressure.value=pressure
    uniforms.clock.value+=dt
    uniforms.night.value=Number(night)
    uniforms.reach.value=(.20+.80*pressure)*(1.09+.51*Math.min(1,speed/80))
  }
  return {mesh,outlets,update,reset,get intensity(){return uniforms.pressure.value}}
}
