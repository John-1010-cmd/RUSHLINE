import * as T from 'three'
import {box,cylinder,mesh,rounded,surface} from './geometry.js'
import {bezel,ring,wash} from './finish.js'

// All illuminated sections use the car's own brake material. The road cars
// retain the same light signatures without the covers and machined details.
export function tailLights(g,spec,{lights,trim,black,finish:f}){
  const {red,ruby,pink,white}=lights
  const simple=g.userData.simple
  const sides=[-1,1]
  const rim=[[0,-.025],[.004,.003],[.012,.008],[.019,.002]]

  if(spec.id==='gt'){
    // Two concentric light guides inside each recessed, turned barrel.
    for(const s of sides){
      rounded(g,white,s*.238,.839,2.28,.106,.039,.016,.008)
      for(const [offset,r] of [[.455,.134],[.786,.147]]){
        const x=s*offset,y=.839
        cylinder(g,trim,x,y,2.28,r+.015,.054,'z',simple?16:48)
        cylinder(g,ruby,x,y,2.308,r,.019,'z',simple?16:48)
        if(simple){
          mesh(g,new T.RingGeometry(r*.41,r*.95,16),red,x,y,2.32)
          continue
        }
        ring(g,black,x,y,2.31,r*1.01,.011)
        ring(g,f.silver,x,y,2.316,r*1.036,.003)
        ring(g,red,x,y,2.316,r*.765,r*.196)
        ring(g,pink,x,y,2.341,r*.795,.004)
        cylinder(g,black,x,y,2.32,r*.566,.012)
        ring(g,ruby,x,y,2.327,r*.524,.005)
        ring(g,red,x,y,2.327,r*.376,.009)
        // Short radial prisms break up the outer edge of the reflector.
        for(let j=0;j<24;j++){
          const a=j*Math.PI/12
          box(g,ruby,x+Math.cos(a)*r*.884,y+Math.sin(a)*r*.884,2.316+r*.178,
            r*.104,.0035,.004).rotation.z=a
        }
        const cover=mesh(g,new T.SphereGeometry(r,36,8,0,Math.PI*2,0,Math.PI/2),f.lens,x,y,2.315)
        cover.rotation.x=Math.PI/2
        cover.scale.y=.335
        wash(g,f.rearGlow,x,y,2.37,.62,.61)
      }
    }
  }else if(spec.id==='rally'){
    // The three horizontal guides continue around the upright hatch corners.
    const path=[[.992,2.317],[1.012,2.311],[1.024,2.293],[1.032,2.265],
      [1.033,2.198],[1.029,2.179],[1.015,2.166]]
    for(const s of sides){
      rounded(g,black,s*.751,.826,2.269,.531,.426,.099,.045)
      rounded(g,ruby,s*.751,.826,2.317,.495,.391,.036,.017)
      rounded(g,white,s*.405,.854,2.301,.118,.056,.021,.009)
      const side=(mat,y,half,lift)=>surface(g,mat,[-1,1].map(v=>path.map(([x,z],i)=>
        [s*(x+lift),.826+(y-.826+v*half)*(1-.16*(i/(path.length-1))**2),z])),s<0)
      if(!simple){
        side(black,.826,.194,0)
        side(ruby,.826,.174,.003)
      }
      for(const y of [.707,.826,.945]){
        rounded(g,red,s*.754,y,2.337,.439,.081,.025,.011)
        if(simple)continue
        box(g,pink,s*.752,y+.008,2.351,.412,.012,.004)
        for(let k=-6;k<=6;k++)box(g,ruby,s*(.752+.031*k),y,2.352,.003,.068,.003)
        side(red,y,.022,.006)
      }
      if(simple)continue
      bezel(g,f.housing,s*.751,.826,2.327,.52,.42,.04,rim)
      rounded(g,f.lens,s*.752,.826,2.346,.475,.371,.033,.016)
      wash(g,f.rearGlow,s*.755,.826,2.365,.781,.625)
    }
  }else if(spec.id==='nova'){
    // A rising ribbon sweeps toward both wings above four inclined fins.
    const height=x=>.865+.056*x*x
    const ribbon=(mat,z,low,high)=>{
      const count=simple?10:38
      surface(g,mat,[low,high].map(dy=>Array.from({length:count+1},(_,i)=>{
        const t=2*i/count-1,x=(.945+.52*dy*t**8)*t
        return [x,height(x)+dy,z]
      })))
    }
    ribbon(ruby,2.329,-.047,.051)
    ribbon(red,2.333,-.033,.034)
    if(!simple){
      ribbon(pink,2.336,.006,.016)
      ribbon(f.lens,2.342,-.047,.051)
    }
    for(const s of sides){
      for(let i=0;i<4;i++){
        // Inset each tapered blade under the lower edge of the light bar.
        const x=.509+i*.125
        const fin=(mat,z,top,tip,y)=>surface(g,mat,[
          [-1,1].map(v=>[s*(x-.094+v*tip),y,z]),
          [-1,1].map(v=>[s*(x+v*top),height(x+v*top)-.026,z]),
        ],s<0)
        if(!simple){
          fin(black,2.32,.061,.031,.694)
          fin(ruby,2.322,.052,.024,.703)
        }
        fin(red,2.326,.041,.014,.715)
        if(simple)continue
        fin(pink,2.328,.008,.003,.715)
        fin(f.lens,2.341,.052,.024,.703)
      }
      if(!simple)wash(g,f.rearGlow,s*.675,.853,2.363,.989,.373)
    }
  }else{
    // The broad V8 pillars have individual dark bezels and fluted reflectors.
    for(const s of sides)for(const offset of [.424,.634,.844]){
      const x=s*offset,y=.839
      rounded(g,ruby,x,y,2.326,.179,.299,.046,.021)
      rounded(g,red,x,y,2.349,.132,.25,.032,.016)
      if(simple)continue
      bezel(g,f.housing,x,y,2.339,.196,.317,.031,rim)
      bezel(g,f.silver,x,y,2.347,.163,.282,.026,[[0,-.003],[.002,.003],[.005,0]])
      for(let j=-4;j<=4;j++)box(g,ruby,x,y+j*.021,2.366,.068,.003,.004)
      for(const n of sides)box(g,pink,x+n*.048,y,2.366,.01,.226,.004)
      rounded(g,f.lens,x,y,2.361,.155,.273,.037,.018)
      wash(g,f.rearGlow,x,y,2.381,.369,.568)
    }
  }
}
