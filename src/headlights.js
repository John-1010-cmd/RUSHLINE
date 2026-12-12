import * as T from 'three'
import {box,cylinder,mesh,rounded,surface} from './geometry.js'
import {ring,wash,bezel} from './finish.js'

// Stations across a half nose, from the grille to the shoulder. The top
// and bottom of the opening move independently as the lens wraps outboard.
const contours={
  gt:[
    [.236,.566,.588],[.247,.55,.611],[.274,.537,.629],[.327,.527,.657],
    [.413,.521,.693],[.526,.519,.727],[.651,.522,.754],[.762,.534,.771],
    [.854,.552,.777],[.921,.59,.776],[.957,.639,.762],[.967,.689,.733],
  ],
  nova:[
    [.168,.526,.539],[.187,.513,.551],[.271,.517,.595],[.423,.524,.676],
    [.562,.53,.723],[.719,.549,.761],[.865,.567,.785],[.97,.589,.802],
    [.982,.607,.799],[.99,.719,.79],[.991,.763,.778],
  ],
}

// Sweep the outer tip of the lens into the wing past the last projector.
const sweep=x=>.061*Math.max(0,(x-.797)/.2)**3

// Recessed light well, polished inner edge and a clear cover share the
// exact aperture. The painted return rolls back into the bonnet.
function aperture(g,{paint,trim,black,finish:f},id,s){
  const profile=contours[id],simple=g.userData.simple
  const edge=profile.map(([x,y])=>[x,y]).concat(profile.slice().reverse().map(([x,,y])=>[x,y]))
  edge.push(edge[0])
  const ringAt=(scale,z,drop=0)=>edge.map(([x,y])=>[
    s*(.638+(x-.638)*scale),.632+(y-.632)*scale+drop,z+sweep(x),
  ])
  surface(g,paint,[ringAt(.88,.38,-.103),ringAt(.987,.091,-.006),ringAt(1.005,.036,-.001),ringAt(1,.008)])
  surface(g,trim,[ringAt(1,.014),ringAt(.984,-.002),ringAt(.937,-.003),ringAt(.92,.022)])
  const panel=(material,z,bulge)=>surface(g,material,Array.from({length:7},(_,i)=>{
    const t=i/6
    return profile.map(([x,a,b])=>[s*x,a+(b-a)*t,z+sweep(x)-bulge*t*(1-t)*(b-a)])
  }),s>0)
  panel(black,.009,0)
  if(simple)return
  surface(g,f.silver,[ringAt(.967,-.0035),ringAt(.956,-.0045)],s<0)
  panel(f.lens,-.006,.42)
}

// The light guide is a solid tapered ribbon. Width is measured across the
// local tangent so the illuminated strip carries around tight corners.
function guide(g,mat,s,points,z){
  const rows=[-1,1].map(side=>points.map(([x,y,w],i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)]
    const dx=b[0]-a[0],dy=b[1]-a[1],t=side*w/Math.hypot(dx,dy)
    return [s*(x-dy*t),y+dx*t,z+sweep(x)]
  }))
  surface(g,mat,rows,s>0)
}

export function headLights(g,spec,m){
  const {paint,trim,black,chrome,finish:f}=m
  const id=spec.id,simple=g.userData.simple
  const v8=id==='v8',rally=id==='rally'
  const projector=(x,y,r,aux=false)=>{
    const light=aux?f.amber:v8?m.lights.white:f.bright
    cylinder(g,trim,x,y,.014,r*1.114,.054,'z',simple?16:36)
    if(simple){
      cylinder(g,light,x,y,-.015,r*.85,.009,'z',16)
      return
    }
    // A stepped reflector carries the optic behind the transparent front cap.
    const lathe=(mat,points)=>{
      const curve=points.map(([radius,d])=>new T.Vector2(radius*r,d*r))
      mesh(g,new T.LatheGeometry(curve,40),mat,x,y,0).rotation.x=-Math.PI/2
    }
    lathe(f.silver,[[1.074,-.04],[1.056,.166],[1.016,.215],[.955,.216],[.91,.148],[.89,.141]])
    if(id==='gt'){
      // The hood shades the upper arc on both GT projectors.
      const halo=mesh(g,new T.TorusGeometry(r*.809,r*.047,6,30,Math.PI*1.28),light,x,y,-r*.176)
      halo.rotation.z=Math.PI*.86
    }else ring(g,light,x,y,-r*.176,r*.817,r*(aux?.05:v8?.052:.043))
    lathe(chrome,[[.745,.152],[.676,.155],[.565,.064],[.51,.201],[.493,.2]])
    const optic=mesh(g,new T.SphereGeometry(r*.5,24,12),f.projector,x,y,-r*.153)
    optic.scale.z=.442
    lathe(light,[[.204,.345],[.147,.372],[.001,.38]])
    if(v8){
      // Horizontal flutes on the sealed beams catch the chrome.
      for(const h of [-.37,-.26,.26,.37]){
        const length=Math.sqrt(.68**2-h*h)*2*r
        box(g,f.silver,x,y+h*r,-r*.373,length,.0024,.002)
      }
    }
    lathe(f.lens,[[.955,.206],[.89,.295],[.768,.337],[.52,.385],[.001,.41]])
    wash(g,aux?f.amberGlow:f.frontGlow,x,y,-r*.45,r*3.54,r*3.04,true)
  }
  // Work in the lamp's own plane. Rake the complete optical assembly as
  // a unit, before the outer wing sweep is applied to the assembled car.
  let first=g.children.length
  const mount=(z,rake=0)=>{
    const plane=new T.Matrix4().makeShear(0,0,0,rake,0,0)
    plane.setPosition(0,0,z-.55*rake)
    for(let i=first;i<g.children.length;i++){
      const part=g.children[i]
      part.updateMatrix()
      part.geometry.applyMatrix4(part.matrix.premultiply(plane))
      part.position.set(0,0,0)
      part.rotation.set(0,0,0)
      part.scale.set(1,1,1)
    }
    first=g.children.length
  }
  if(rally){
    // One square nose panel carries the lamps and horizontal intake.
    rounded(g,paint,0,.629,.158,1.987,.315,.263,.058)
    rounded(g,black,0,.625,.066,1.941,.275,.117,.039)
    if(!simple){
      mesh(g,new T.PlaneGeometry(.849,.19),f.grid,0,.632,-.004).rotation.y=Math.PI
      for(const y of [.628,.664,.7])box(g,trim,0,y,-.008,.824,.011,.018)
    }
  }
  if(v8){
    rounded(g,paint,0,.628,.164,1.989,.351,.266,.094)
    rounded(g,black,0,.629,.073,1.956,.318,.152,.066)
    if(!simple)bezel(g,chrome,0,.628,-.014,1.959,.324,.073,
      [[0,-.035],[.004,.001],[.013,.006],[.021,-.001],[.022,-.007]],true)
  }
  for(const s of [-1,1]){
    if(v8){
      projector(.49*s,.628,.123)
      projector(.793*s,.628,.132)
    }else if(rally){
      rounded(g,black,s*.693,.626,.058,.576,.281,.128,.045)
      if(!simple)bezel(g,f.silver,s*.693,.626,-.007,.557,.261,.036,
        [[0,-.01],[.005,.002],[.011,.002],[.015,-.006]],true)
      projector(.546*s,.634,.093)
      projector(.777*s,.634,.099)
      rounded(g,f.bright,s*.667,.522,-.016,.405,.014,.013,.006)
      rounded(g,f.amber,s*.92,.629,-.011,.035,.177,.018,.008)
      if(!simple)for(let i=-2;i<=2;i++)box(g,trim,s*.92,.629+i*.03,-.021,.035,.002,.004)
    }else{
      aperture(g,m,id,s)
      if(id==='gt'){
        projector(.474*s,.626,.071)
        projector(.725*s,.659,.085)
        guide(g,f.bright,s,[[.286,.571,.002],[.346,.557,.009],[.438,.545,.009],
          [.553,.545,.01],[.679,.552,.011],[.791,.571,.013],[.857,.602,.014],
          [.893,.646,.013],[.918,.727,.003]],-.016)
        if(!simple)guide(g,f.amber,s,[[.927,.693,.002],[.937,.719,.005],[.94,.743,.003]],-.013)
      }else{
        guide(g,f.bright,s,[[.204,.538,.002],[.333,.594,.008],[.453,.648,.01],[.588,.697,.011],
          [.753,.732,.012],[.904,.758,.012],[.928,.755,.01],[.935,.73,.003]],-.012)
        for(const [x,y,h] of [[.428,.549,.071],[.591,.563,.111],[.751,.584,.121]]){
          const blade=(material,width,z)=>guide(g,material,s,[[x,y,width*.35],
            [x+.026,y+.01,width],[x+.089,y+h,width*.82],[x+.108,y+h+.004,width*.18]],z)
          if(!simple)blade(f.silver,.028,.002)
          blade(f.bright,.012,-.011)
          if(!simple)wash(g,f.frontGlow,s*(x+.054),y+h*.45,-.038,.27,.25,true)
        }
        if(!simple)guide(g,f.amber,s,[[.934,.616,.002],[.941,.671,.006],[.942,.71,.004]],-.013)
      }
    }
  }
  mount(v8?-2.274:rally?-2.276:-2.292,v8?.06:rally?.095:id==='gt'?.42:.342)
  if(rally){
    // Four individual long-range lamps sit ahead of the paired road lamps.
    for(const s of [-1,1])for(const x of [.129,.38]){
      cylinder(g,black,x*s,.52,.071,.12,.154)
      projector(x*s,.52,.101,true)
      if(!simple)for(const n of [-1,1])box(g,trim,s*x+n*.04,.52,-.044,.006,.171,.008)
    }
    mount(-2.39)
  }
}
