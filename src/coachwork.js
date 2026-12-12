import * as T from 'three'
import {surface} from './geometry.js'

// Each car is built in straight manufacturing sections. Bend the assembled
// panels, glass, bezels and paint masks together so their edges stay mated.
// Wheel centres, the steering knuckles and tyre contact patches are fixed.
const shapes={
  // front sweep, tail sweep, waist depth, canopy taper, roof drop, rear haunch
  gt:    [.245,.176,.080,.070,.108,.049],
  rally: [.153,.104,.044,.043,.066,.028],
  nova:  [.300,.203,.105,.092,.082,.074],
  v8:    [.183,.135,.064,.060,.092,.060],
}
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function coachwork(id){
  const [nose,tail,waist,taper,drop,hip]=shapes[id]
  const upsweep={gt:.085,nova:.155,rally:.034,v8:.023}[id]
  function form(x,y,z,out){
    const a=Math.abs(x),u=Math.abs(z)
    const cabin=ease((1.78-u)/.76)
    const upper=ease((y-.83)/.58)*cabin,flank=ease((a-.34)/.6)
    const mid=ease((1.14-u)/.97)
    const arch=ease(1-Math.abs(u-1.42)/.72)
    const waistY=(y-.51-.078*z)/.328
    const hollow=waist*.73*mid*Math.max(0,1-waistY*waistY)**2
    const noseWeight=ease((-z-1.80)/.56)
    const tailWeight=ease((z-1.82)/.55)
    const overhang=noseWeight+tailWeight
    const sweep=(nose*noseWeight-tail*tailWeight)*(1-ease((y-1.025)/.22))
    const edge=a*a*(.64+.36*a*a)
    const brow=noseWeight*ease((y-.42)/.16)*ease((a-.26)/.7)
    const crown=upper*(.023-.044*(z-.14)**2-.028*x*x)
    const fender=arch*flank*ease((y-.66)/.26)*ease((1.24-y)/.22)
    const pinch=(.075*(y-.63)**2+.024)*overhang
    const shoulder=mid*(.026*ease((y-.55)/.34)-.032)*ease((1.06-y)/.17)
    out.x=x*(1-taper*upper-pinch+shoulder-hollow)+Math.sign(x)*fender*(z>0?hip:.028)
    out.y=y-drop*upper+crown+brow*upsweep+fender*(z>0?hip:.031)
      +overhang*(.038-.094*edge)*ease((y-.18)/.65)
      -.033*mid*flank*ease((y-.65)/.22)+.014*mid*ease((.48-y)/.28)
    out.z=z+sweep*edge+brow*upsweep*.36+(.11*noseWeight-.086*tailWeight)*(y-.52)**2
      +upper*(.042-.085*z)+.042*ease((-z-.27)/.62)*x*x
    return out
  }
  const p=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3()
  function bend(geo){
    const {position,normal}=geo.attributes
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      form(x,y,z,p)
      position.setXYZ(i,p.x,p.y,p.z)
      // Two short surface tangents give the normal of the deformed panel.
      n.fromBufferAttribute(normal,i)
      if(Math.abs(n.y)>.86)u.set(n.y,-n.x,0)
      else u.set(-n.z,0,n.x)
      v.crossVectors(n,u)
      for(const t of [u,v])form(x+.0002*t.x,y+.0002*t.y,z+.0002*t.z,t).sub(p)
      n.crossVectors(u,v).normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
    }
    geo.boundingSphere=geo.boundingBox=null
  }
  return {bend,form}
}

// Subdivide the long flat spans of trim before curving them. Each cut is
// shared by both triangles of a panel, including long narrow light strips.
export function contour(geo,maxSpan){
  const {position,normal,uv}=geo.attributes
  const pos=[],norm=[],tex=[]
  function vertex(i){
    return [position.getX(i),position.getY(i),position.getZ(i),
      normal.getX(i),normal.getY(i),normal.getZ(i),uv.getX(i),uv.getY(i)]
  }
  // Only the two endpoints determine whether a shared edge is bisected.
  // This keeps both sides watertight even when their third vertices differ.
  const length2=(a,b)=>(a[0]-b[0])**2+1.5625*(a[1]-b[1])**2+(a[2]-b[2])**2
  function split(a,b,c){
    const ab=length2(a,b),bc=length2(b,c),ca=length2(c,a)
    const size=Math.max(ab,bc,ca)
    if(size<=maxSpan*maxSpan){
      for(const p of [a,b,c]){
        pos.push(p[0],p[1],p[2]);norm.push(p[3],p[4],p[5]);tex.push(p[6],p[7])
      }
      return
    }
    if(size===bc)[a,b,c]=[b,c,a]
    else if(size===ca)[a,b,c]=[c,a,b]
    const mid=a.map((value,i)=>(value+b[i])*.5)
    split(a,mid,c)
    split(mid,b,c)
  }
  for(let i=0;i<position.count;i+=3)split(vertex(i),vertex(i+1),vertex(i+2))
  const result=new T.BufferGeometry()
  result.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  result.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  result.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  return result
}

// Door gaps are traced on the same stations as the pressed side panels.
const doorProfiles={
  gt:[[[-.79,.878],[-.81,.665],[-.75,.42],[-.62,.302],[-.35,.259],[.196,.273],[.483,.351],[.595,.544],[.61,.798],[.58,.95]]],
  rally:[
    [[-.78,.89],[-.76,.415],[-.705,.303],[-.59,.284],[.19,.285],[.192,.51],[.2,.94]],
    [[.19,.285],[.662,.286],[.783,.33],[.884,.5],[.958,.706],[1.09,.86],[1.173,1.005]],
  ],
  nova:[[[-.906,.863],[-.864,.656],[-.733,.351],[-.604,.249],[-.18,.272],[.157,.36],[.368,.556],[.352,.784],[.448,.923]]],
  v8:[[[-.69,.901],[-.753,.483],[-.689,.283],[-.444,.256],[.49,.256],[.656,.334],[.681,.677],[.637,.945]]],
}
export function doors(g,s,id,m,{line,rounded,cylinder,section}){
  const {paint,trim,black,chrome,lights}=m
  const classic=id==='v8',race=id==='rally',supercar=id==='nova'
  const panel=(z,y,lift=0)=>{
    const [,w,,peak]=section(z)
    const low=Math.abs(z-1.376)<.45?.392+Math.sqrt(.45**2-(z-1.376)**2):.177
    const f=(peak-.061-y)/(peak-.061-low)
    const ratio=f<0?1-Math.min(.045,-f*.46):f<.37?1-.002*f:f<.76?.999-.013*(f-.37)/.39:.986-.022*(f-.76)/.24
    return [s*(w*ratio+lift),y,z]
  }
  for(const path of doorProfiles[id]){
    const curve=new T.CatmullRomCurve3(path.map(([z,y])=>new T.Vector3(z,y,0)))
    const gap=curve.getPoints(36).map(({x:z,y})=>panel(z,y,.002))
    line(g,black,gap,race?.006:.0046)
  }
  for(const [z,y] of race?[[.054,.82],[.827,.879]]:supercar?[[.232,.848]]:classic?[[.454,.806]]:[[.447,.809]]){
    const length=race?.167:supercar?.149:.218
    const [x]=panel(z,y,.003)
    const angle=s*(section(z+.05)[1]-section(z-.05)[1])*10
    const pull=(mat,depth,w,h,d,y0,r)=>rounded(g,mat,x+s*depth,y0,z,w,h,d,r).rotation.y=angle
    pull(black,.002,.018,race?.054:.037,length,y,.012)
    if(classic){
      for(const n of [-1,1])cylinder(g,chrome,x+s*.023,y,z+n*.078,.017,.046,'x',16)
      pull(chrome,.043,.024,.021,.186,y+.004,.009)
      cylinder(g,chrome,x+s*.014,y-.046,z+.081,.014,.024,'x',14)
    }else{
      pull(race?trim:paint,race?.023:.011,race?.041:.017,race?.034:.019,length*.86,y+.004,.008)
      if(!race)pull(chrome,.021,.006,.004,length*.62,y+.009,.002)
    }
  }
  // A swept carbon blade on the X, recessed step on the GT, a rubber guard
  // on the R2, or a low chrome rocker moulding on the grand tourer.
  const sections=Array.from({length:24},(_,i)=>{
    const t=i/23,z=-.945+1.87*t,ends=(2*t-1)**4
    const y=supercar?.207+.274*t**4+.085*ends:race?.254:classic?.227:.204+.119*ends
    const out=1.012+.034*ends+(supercar?.092*t*t:.024*t)
    return [[s*.90,y+.002,z],[s*(out-.031),y,z],[s*out,y-.024,z],
      [s*(out+.011),.154+.025*ends,z],[s*(out+.026),.138+.024*ends,z],[s*.91,.125,z]]
  })
  surface(g,race?trim:paint,sections.map(a=>a.slice(0,4)))
  surface(g,black,sections.map(a=>a.slice(3)))
  line(g,classic?chrome:race?trim:black,sections.map(a=>a[supercar?2:4]),classic?.012:.008)
  if(race){
    for(const z of [-1.397,1.376]){
      const rim=Array.from({length:39},(_,i)=>{
        const a=i*Math.PI/38
        return [.449,.463,.497].map((r,k)=>{
          const d=z+r*Math.cos(a)
          return [s*(section(d)[1]+[.005,.019,.002][k]),.392+r*Math.sin(a),d]
        })
      })
      surface(g,trim,rim)
      for(let i=3;i<38;i+=5){
        const [x,y,d]=rim[i][1]
        cylinder(g,chrome,x,y,d,.006,.009,'x',6)
      }
    }
  }
  if(classic){
    // Polished bullet mirror and round rear lens.
    line(g,chrome,[[s*.937,.884,-.657],[s*.985,.931,-.66],[s*1.069,1.019,-.675]],.016)
    const ring=(r,z)=>Array.from({length:29},(_,j)=>{
      const a=Math.PI*2*j/28
      return [s*(1.094+r*Math.cos(a)),1.055+r*Math.sin(a),z+r*Math.cos(a)*.19]
    })
    surface(g,chrome,[ring(.001,-.826),ring(.047,-.8),ring(.08,-.731),ring(.085,-.659),ring(.077,-.649)])
    surface(g,black,[ring(.078,-.649),ring(.069,-.648)])
    surface(g,m.finish.silver,[ring(.069,-.646),ring(0,-.648)],s<0)
    return
  }
  if(race){
    line(g,black,[[s*.917,.933,-.734],[s*.984,.97,-.739],[s*1.075,1.018,-.741]],.036)
    rounded(g,trim,s*1.112,1.064,-.754,.263,.176,.15,.062)
    rounded(g,paint,s*1.114,1.085,-.777,.261,.143,.139,.061)
    rounded(g,m.finish.silver,s*1.112,1.065,-.68,.205,.121,.014,.007)
    rounded(g,lights.white,s*1.244,1.071,-.759,.011,.015,.086,.005)
    return
  }
  if(supercar){
    for(const dz of [-.024,.018])line(g,trim,[[s*.934,.885,-.92+dz],[s*1.04,.983,-.895+dz],[s*1.164,1.034,-.809+dz]],.012)
  }else line(g,trim,[[.937*s,.891,-.751],[.982*s,.95,-.747],[1.074*s,.986,-.751]],.021)
  const ribs=supercar?
    [[1.102,.004,.014],[1.127,.029,.074],[1.17,.039,.093],[1.242,.037,.075],[1.325,.023,.043],[1.359,.002,.004]]:
    [[.995,.008,.014],[1.025,.035,.067],[1.082,.057,.097],[1.155,.059,.096],[1.213,.049,.077],[1.249,.03,.044],[1.26,.002,.004]]
  const base=x=>supercar?-.842+.59*(x-1.13):-.76+.37*(x-1.13)
  const y=supercar?1.049:1.018
  const ring=(a,b,n)=>ribs.map(([x,h,d])=>Array.from({length:n+1},(_,j)=>{
    const t=a+(b-a)*j/n
    return [x*s,y+h*Math.sin(t)-.23*(x-1.13)**2,base(x)+d*Math.cos(t)]
  }))
  surface(g,paint,ring(.22,Math.PI,10))
  surface(g,trim,ring(Math.PI,Math.PI*2+.22,10))
  const glass=ribs.slice(1,-1).map(([x,h,d])=>[-1,-.7,0,.7,1].map(k=>[
    x*s,y-.005+.696*h*k,base(x)+.006+d-.012*k*k,
  ]))
  surface(g,black,glass)
  surface(g,chrome,glass.map(row=>row.map(([x,h,z])=>[x,y+.84*(h-y),z+.002])),s>0)
  line(g,lights.white,ribs.slice(1,-1).map(([x,h,d])=>[x*s,y,base(x)-d-.002]),.0035)
}
