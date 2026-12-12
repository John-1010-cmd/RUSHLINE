import * as T from 'three'
import { box, mesh, surface, unlit } from './geometry.js'

// Blend the windscreen and backlight slopes into the roof. A small radius
// gives the R2 two crisp corners. A broad radius carries the V8 roofline
// smoothly into its fastback, without a flat spot at its highest point.
const ramp=(z,r)=>r*Math.log1p(Math.exp(z/r))
const profiles={
  rally:{
    stations:[-1.02,-.86,-.48,-.34,-.19,.84,1.41,1.67,1.97,2.064],
    height:z=>1.689-.004*(z-.625)**2-1.104*ramp(-.317-z,.057)-1.667*ramp(z-1.699,.053),
    sill:z=>.944+.046*z+.014*z*z-.058*Math.max(0,z-1.22)**2,
    width:(z,y)=>.942-.125*(y-.95)-.036*(y-.95)**2-.009*(z-.48)**2,
    back:7,quarter:7,
  },
  nova:{
    stations:[-1.31,-1.02,-.594,-.246,.064,.37,.54,.79,1.192,1.61],
    height:z=>1.332-.43*ramp(-.24-z,.156)-.26*ramp(z-.524,.19),
    sill:z=>.898+.055*z+.08*z*z-.019*Math.min(0,z)**2,
    width:(z,y)=>.902-.56*(y-.92)-.2*(y-.92)**2-.038*(z-.1)**2,
    back:6,quarter:6,
  },
  v8:{
    stations:[-.874,-.729,-.337,-.157,.003,.632,.808,1.143,1.535,1.635],
    height:z=>1.54-.832*ramp(-.155-z,.162)-.505*ramp(z-.675,.222),
    sill:z=>.926+.045*z+.059*z*z,
    width:(z,y)=>.935-.218*(y-.94)-.095*(y-.94)**2-.018*(z-.24)**2,
    back:6,quarter:7,
  },
}

const crown=u=>.01-.019*u*u-.026*u**14
const span=[-1,-.962,-.902,-.75,-.5,-.25,0,.25,.5,.75,.902,.962,1]
function stationAt(profile,z){
  const h=profile.height(z),lo=Math.min(h-.065,profile.sill(z))
  return [z,profile.width(z,lo),lo,profile.width(z,h-.059)-.019,h]
}

function sections(profile,steps){
  return profile.stations.flatMap((z,i)=>{
    if(!i)return [stationAt(profile,z)]
    const a=profile.stations[i-1]
    return Array.from({length:steps},(_,j)=>stationAt(profile,a+(z-a)*(j+1)/steps))
  })
}

const roofSteps=6
// Keep racing stripes on the same stations as the roof skin.
export function roofBands(id,from,to){
  const profile=profiles[id]
  return sections(profile,roofSteps).slice(3*roofSteps,profile.back*roofSteps+1)
    .map(([z,,,w,h])=>[from,(from+to)/2,to].map(x=>[x,h+crown(x/w)+.003,z]))
}

// The glass reflection should depend only on the sheet, not on triangulation,
// pillar positions or the size of the window opening.
function glazing(g,glass,rows,profile,side=0){
  const pane=surface(g,glass,rows,side<=0)
  const {position,normal}=pane.geometry.attributes
  const slope=(f,x)=>(f(x+.0001)-f(x-.0001))/.0002
  const n=new T.Vector3()
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    if(side){
      n.set(side,-slope(h=>profile.width(z,h),y),-slope(d=>profile.width(d,y),z))
    }else{
      const height=(x,d)=>{
        const [,,,w,h]=stationAt(profile,d)
        return h+crown(x/w)
      }
      n.set(-slope(u=>height(u,z),x),1,-slope(d=>height(x,d),z))
    }
    n.normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
}

// A dark well, raked blades and a short return at each end replace the
// rectangular blocks. Follow the actual bonnet contours across each bank.
function coolingBank(g,s,nova,{black,trim,finish},{section}){
  const count=nova?3:4,depth=nova?.105:.09
  const front=nova?-1.424:-1.554
  const row=(z,lift)=>[-1,-.92,-.45,0,.45,.92,1].map(u=>{
    const at=z+(nova?.022:.009)*u
    const [,w,h,peak]=section(at)
    const x=(nova?.674:.605)+u*(nova?.116:.095)
    const ridge=h+.54*(peak-h)
    const y=x<=.74?h-.002+(ridge-h+.002)*(x-.48)/.26:
      ridge+(peak-.004-ridge)*(x-.74)/.092
    return [s*w*x,y+.005+lift*(Math.abs(u)===1?0:1),at]
  })
  for(let j=0;j<count;j++){
    const z=front+depth*j
    surface(g,black,[row(z,0),row(z+depth,0)])
    const lip=row(z+depth*.77,.023)
    surface(g,trim,[row(z+.003,.001),row(z+.014,.008),row(z+depth*.72,.022),lip])
    surface(g,finish.silver,[lip,row(z+depth*.78,.019)],s<0)
  }
}

// Curved foil sections sit on the rear glass rails. The thin trailing lip
// catches the light separately from the upper face as the car rotates.
function louvre(g,profile,z,depth,{trim,black}){
  const [,,,x,h]=stationAt(profile,z)
  const row=(t,offset)=>[-1,-.93,-.68,-.34,0,.34,.68,.93,1].map(u=>{
    const dz=t*depth+.023*u*u
    return [u*(x-.049),h+crown(u*.94)+offset-dz*.14,z+dz]
  })
  const nose=row(0,.018),lip=row(.85,.027)
  surface(g,trim,[nose,row(.06,.026),row(.28,.029),row(.8,.029),lip,row(.85,.02)])
  surface(g,black,[row(.85,.02),row(.75,.016),row(.08,.014),nose])
}

// A flush pillar is a ribbon over the bowed glass, with its base and rake
// located independently. The narrow return closes the cut edge at each side.
function stile(g,s,profile,mat,z,rake,width,offset=0){
  surface(g,mat,[0,.25,.5,.75,1].map(t=>[-1,-.89,-.65,.65,.89,1].map(u=>{
    const at=z+t*rake+u*width*.5
    const [,,lo,,h]=stationAt(profile,at)
    const y=lo+t*(h-.059-lo),side=profile.width(at,y)
    const lift=Math.abs(u)===1?-.003:Math.abs(u)>.8?.007:.011
    return [s*(side+lift+offset),y,at]
  })))
}

// The air channel is recessed relative to the leading edge of the rear arch.
// Its curved sill, inlet screen and painted return follow the door skin.
function sideIntake(g,s,{trim,paint,finish},{section}){
  const shape=[
    [.365,.694,.709,.008],[.446,.667,.713,.013],[.563,.602,.735,.023],
    [.69,.511,.78,.034],[.789,.464,.824,.045],[.852,.456,.85,.047],
    [.899,.477,.861,.045],[.93,.53,.855,.038],[.952,.616,.831,.023],
    [.964,.728,.794,.012],
  ]
  const at=(i,t,d=0)=>{
    const [z,lo,hi,rise]=shape[i],w=section(z)[1]
    return [s*(w+.008+rise*d),lo+(hi-lo)*t,z]
  }
  const well=surface(g,finish.grid,shape.map((_,i)=>[0,.25,.5,.75,1].map(t=>at(i,t,.18))),s<0)
  const uv=well.geometry.attributes.uv
  for(let i=0;i<uv.count;i++){
    const [,lo,hi]=shape[Math.floor(i/5)]
    uv.setXY(i,.5+(lo+(hi-lo)*uv.getX(i)-.65)*.45,uv.getY(i))
  }
  for(const top of [false,true]){
    const t=top?1:0,dir=top?1:-1
    const lip=shape.map((_,i)=>[
      at(i,t-dir*.025,.17),at(i,t,.8),at(i,t+dir*.029,1.1),
      at(i,t+dir*.068,1.24),at(i,t+dir*.123,1.07),at(i,t+dir*.215,-.35),
    ])
    surface(g,trim,lip.map(row=>row.slice(0,3)))
    surface(g,paint,lip.map(row=>row.slice(2)))
  }
  // A slender wing divides the intake, trailing into the haunch.
  surface(g,trim,shape.slice(2).map((_,j)=>{
    const i=j+2,t=.46+j*.044
    return [at(i,t-.037,.2),at(i,t-.025,.93),at(i,t,.99),at(i,t+.015,.24)]
  }))
  const end=shape.length-1
  surface(g,paint,[0,.25,.5,.75,1].map(t=>{
    const [x,y,z]=at(end,t,1.1)
    return [[x,y,z],[x,y,z+.014],[x-s*.017,y,z+.039]]
  }))
}

function scoop(g,m){
  const rows=[
    [-.145,.309,1.763],[-.113,.334,1.776],[-.048,.339,1.779],
    [.046,.319,1.765],[.18,.278,1.73],[.32,.2,1.702],
  ].map(([z,w,h])=>span.map(u=>[u*w,h-(h-1.683)*u**6,z]))
  surface(g,m.paint,rows)
  const base=rows[0].map(([x,,z])=>[x,1.684,z])
  surface(g,m.black,[base,rows[0]])
  mesh(g,new T.PlaneGeometry(.448,.045),m.finish.grid,0,1.727,-.147).rotation.y=Math.PI
}

export function bodywork(g,spec,m,helpers){
  const {paint,trim,glass,black,chrome,lights,tex,spoiler}=m
  const {line,rounded,cylinder}=helpers
  const rally=spec.id==='rally', nova=spec.id==='nova'
  const profile=profiles[spec.id],simple=g.userData.simple
  const steps=simple?1:roofSteps,back=profile.back*steps,front=3*steps
  const stations=sections(profile,steps)
  const roof=stations.map(([z,,,x,h])=>simple?[
    [-x,h-.035,z],[-x*.91,h-.009,z],[0,h+.01,z],[x*.91,h-.009,z],[x,h-.035,z],
  ]:span.map(u=>[x*u,h+crown(u),z]))
  glazing(g,glass,roof.slice(0,front+1),profile)
  surface(g,rally?paint:trim,roof.slice(front,back+1),true)
  glazing(g,glass,roof.slice(back),profile)
  if(!simple)for(const i of [front,back])line(g,black,roof[i],.006)
  const ink=unlit(0xf8faee)
  for(const s of [-1,1]){
    // Trim the window out of one continuous side sheet. Moving a roof
    // station must never twist the glass around a door or its rear quarter.
    const sideRow=([z,w,lo,x,h])=>[
      [s*profile.width(z,lo-.08),lo-.08,z],[s*w,lo,z],
      [s*(x+.019),h-.059,z],[s*x,h-.035,z],
    ]
    const wall=stations.map(sideRow),pillar=profile.quarter*steps
    const panels=wall.map(([foot,a,b])=>{
      if(simple)return [foot,a,b]
      const curve=[.25,.5,.75].map(t=>{
        const y=a[1]+(b[1]-a[1])*t,z=a[2]
        return [s*profile.width(z,y),y,z]
      })
      return [foot,a,...curve,b]
    })
    glazing(g,glass,panels.slice(0,pillar+1),profile,s)
    surface(g,paint,panels.slice(pillar),s<0)
    if(simple)line(g,paint,wall.map(section=>section[3]),rally?.034:.029)
    else{
      // The folded roof rail mates to both the canopy and the glass.
      surface(g,paint,wall.map(([,,edge,[x,y,z]])=>[
        [x-s*.042,y+.011,z],[x-s*.023,y+.016,z],[x,y+.012,z],
        [x+s*.014,y+.004,z],[x+s*.021,y-.011,z],edge,
      ]),s<0)
      if(!rally)line(g,m.finish.silver,wall.slice(0,pillar+1).map(([, [x,y,z]])=>[x+.012*s,y+.004,z]),.004)
    }
    line(g,black,wall.slice(0,pillar+1).map(section=>section[1]),.014)
    line(g,trim,wall.slice(0,pillar+1).map(section=>section[2]),rally?.014:.012)
    line(g,paint,panels[pillar].slice(1),nova?.024:rally?.036:.029)
    if(rally){
      if(simple)line(g,black,sideRow(stationAt(profile,.2)).slice(1),.048)
      else{
        stile(g,s,profile,trim,.2,.039,.119)
        stile(g,s,profile,black,.2,.039,.015,.002)
        stile(g,s,profile,trim,1.17,-.13,.043)
        line(g,trim,stations.slice(front,back+1).map(([z,,,x,h])=>[s*x*.862,h+.001,z]),.007)
      }
      // Rally rear window uprights, mud flaps and fender accents.
      line(g,trim,stations.slice(back).map(([z,,,x,h])=>[s*(x-.029),h+crown(1-.029/x)+.002,z]),.012)
      for(const z of [-.95,1.85])box(g,black,s*.919,.208,z,.32,.332,.044)
      if(simple)for(let j=0;j<3;j++){
        const z=.69+j*.067
        box(g,ink,s*(1.01+j*.008),.71,z,.018,.235,.042).rotation.x=-.42
      }
    }
    if(nova){
      // Flying buttresses above the engine bay, side intake and carbon blades.
      const fairing=[
        [.415,.627,1.285,.062],[.55,.645,1.279,.105],[.774,.671,1.253,.166],
        [1.028,.702,1.207,.216],[1.261,.749,1.138,.24],[1.49,.786,1.083,.228],
        [1.651,.839,1.053,.191],[1.789,.894,1.025,.124],
      ].map(([z,x,h,w])=>[
        [s*x,h-.039,z],[s*x,h-.014,z],[s*(x+w*.09),h,z],
        [s*(x+w*.33),h-.006,z+.017],[s*(x+w*.66),h-.046,z+.035],
        [s*(x+w),Math.min(1.024,h-.097),z+.052],
      ])
      surface(g,paint,fairing)
      if(simple)surface(g,black,[
        [[s*1.004,.749,.349],[s*1.061,.913,.959]],
        [[s*.998,.684,.422],[s*1.061,.442,.941]],
      ])
      else sideIntake(g,s,m,helpers)
      for(let j=0;j<4;j++){
        const z=1.575+j*.084
        surface(g,trim,[0,.019,.05,.055].map((d,i)=>[-1,0,1].map(t=>[
          s*(.656+.141*t),1.018+j*.004+[0,.015,.023,.008][i]-.004*t*t,z+d+t*.019,
        ])))
      }
      if(simple)for(let j=0;j<3;j++)box(g,trim,s*.713,.878,-1.356+j*.09,.261,.031,.049).rotation.y=-s*.15
      else coolingBank(g,s,true,m,helpers)
    }
    if(spec.id==='v8'){
      if(simple)for(const z of [-1.5,-1.41,-1.32,-1.23]){
        box(g,trim,s*.574,.871+(z+1.5)*.11,z,.218,.042,.05).rotation.x=-.05
      }else coolingBank(g,s,false,m,helpers)
      for(const y of [.182,.22])line(g,ink,[-.84,-.38,.135,.53,.795].map(z=>[s*(1.025+.07*z*z+.018*z),y,z]),.011)
      line(g,chrome,wall.slice(0,pillar+1).map(([, , [x,y,z]])=>[x+.018*s,y+.003,z]),.006)
      if(simple)line(g,trim,wall[5].slice(1),.034)
      else{
        stile(g,s,profile,trim,.632,.06,.069)
        for(const z of [.793,.894,.995])stile(g,s,profile,trim,z,-.076,.032)
      }
    }
  }
  if(!rally){
    const count=nova?5:7
    if(!simple){
      for(const side of [-1,1]){
        line(g,black,stations.slice(back).map(([z,,,x,h])=>[side*(x-.094),h+.004,z]),.018)
      }
    }
    for(let i=0;i<count;i++){
      // Space each blade evenly along the glass, independent of spline knots.
      const z0=profile.stations[profile.back],z1=profile.stations.at(-1)
      const depth=(z1-z0)/count,z=z0+(i+.5)*depth
      if(!simple){
        louvre(g,profile,z0+i*depth,depth,m)
        continue
      }
      const [,,,x,h]=stationAt(profile,z)
      box(g,trim,0,h+.033,z,2*x-.09,.027,depth*.94).rotation.x=nova?.065:.165
    }
  }else{
    rounded(spoiler,black,0,1.663,1.705,1.848,.084,.41,.036).rotation.x=.087
    rounded(spoiler,paint,0,1.677,1.766,1.87,.051,.296,.024).rotation.x=.087
    rounded(spoiler,lights.red,0,1.65,1.921,.73,.032,.013,.005)
    if(simple)rounded(g,trim,0,1.714,.032,.702,.109,.317,.053)
    else scoop(g,m)
    // Lay the rubber blade on the curved hatch. One hinged arm leads back
    // to the centre pivot just above the bottom seal.
    const wiper=(x,z,gap)=>{
      const [,,,w,h]=stationAt(profile,z)
      return [x,h+crown(x/w)+.004,z+gap]
    }
    cylinder(g,trim,...wiper(0,2.047,.011),.027,.032)
    line(g,trim,[wiper(0,2.047,.023),wiper(.114,2.036,.024),wiper(.408,2.012,.015)],.011)
    line(g,black,[.129,.274,.408,.551,.687].map(x=>wiper(x,2.012,.005)),.009)
    line(g,trim,[[0,1.655,1.29],[0,1.925,1.518]],.009)
  }

  rounded(g,paint,0,.635,2.067,2.059,.77,.402,nova?.087:.055)
  rounded(g,black,0,.303,2.22,1.981,.306,.16,.056)
  rounded(g,trim,0,.173,2.144,2.09,.098,.359,.039)
  const plateY=nova?.567:.533
  rounded(g,black,0,plateY,2.26,.622,.186,.064,.022)
  mesh(g,new T.PlaneGeometry(.534,.134),tex.plate,0,plateY,2.296)
  if(rally){
    rounded(g,trim,0,.901,2.252,1.998,.224,.083,.04)
    rounded(g,chrome,0,.89,2.3,.213,.054,.01,.004)
    for(const s of [-1,1]){
      rounded(g,lights.ruby,.813*s,.862,2.258,.356,.387,.112,.047)
      for(let j=0;j<3;j++)rounded(g,lights.red,.828*s,.745+.104*j,2.323,.267,.058,.024,.01)
      rounded(g,lights.white,.569*s,.864,2.303,.085,.073,.018,.008)
      cylinder(g,chrome,.762*s,.296,2.335,.098,.134)
      cylinder(g,black,.762*s,.296,2.407,.077,.013)
      if(g.userData.simple)rounded(g,lights.white,.663*s,.545,-2.31,.189,.123,.059)
    }
  }else if(nova){
    rounded(g,trim,0,.831,2.266,2.012,.288,.105,.049)
    rounded(g,lights.red,0,.892,2.327,1.91,.045,.033,.014)
    rounded(g,lights.pink,0,.898,2.345,1.889,.011,.006,.003)
    for(const s of [-1,1]){
      for(let j=0;j<4;j++){
        box(g,lights.red,s*(.645+j*.083),.818,2.329,.047,.131,.016).rotation.z=-s*.57
      }
      rounded(g,black,s*.748,.564,2.278,.419,.143,.087,.03)
      rounded(g,chrome,s*.748,.572,2.327,.359,.103,.023,.015)
      rounded(g,black,s*.748,.573,2.348,.313,.066,.019,.009)
      box(spoiler,trim,s*.852,1.081,2.034,.098,.122,.219).rotation.x=.55
    }
    for(let i=-3;i<=3;i++)box(g,trim,i*.238,.28,2.305,.048,.319,.16).rotation.z=-i*.074
    rounded(spoiler,black,0,1.125,2.086,2.109,.061,.334).rotation.x=-.17
    rounded(spoiler,paint,0,1.163,2.226,2.155,.041,.083,.014)
  }else{
    rounded(g,trim,0,.831,2.268,1.948,.319,.103,.041)
    rounded(g,chrome,0,.655,2.289,1.855,.033,.062,.014)
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const x=side*(.546+i*.149)
        rounded(g,lights.ruby,x,.836,2.322,.117,.254,.031,.012)
        rounded(g,lights.red,x,.835,2.339,.057,.216,.019,.008)
        rounded(g,lights.pink,x,.834,2.349,.013,.175,.012,.004)
      }
      cylinder(g,chrome,side*.738,.285,2.337,.107,.151)
      cylinder(g,black,side*.738,.285,2.416,.081,.012)
    }
    rounded(spoiler,trim,0,1.056,2.159,2.06,.107,.202).rotation.x=-.35
    cylinder(g,chrome,0,.833,2.333,.104,.022)
    cylinder(g,black,0,.833,2.35,.085,.019)
    box(g,ink,0,.83,2.362,.034,.121,.007).rotation.z=-.56
    if(g.userData.simple)rounded(g,trim,0,.85,-1.395,.813,.152,.74,.064).rotation.x=-.085
    else{
      // Raised ram-air intake converges back into the bonnet below the glass.
      const duct=[
        [-1.779,.379,.895,.752],[-1.771,.385,.908,.752],[-1.72,.39,.92,.758],
        [-1.59,.398,.931,.764],[-1.38,.401,.935,.789],[-1.15,.401,.922,.824],
        [-.994,.393,.905,.849],[-.888,.388,.879,.851],
      ].map(([z,w,y,b])=>[
        [-w,b,z],[-w+.011,y-.051,z],[-w+.022,y-.022,z],[-w+.043,y-.006,z],
        [-w+.082,y,z],[0,y+.006,z],[w-.082,y,z],[w-.043,y-.006,z],
        [w-.022,y-.022,z],[w-.011,y-.051,z],[w,b,z],
      ])
      surface(g,trim,duct)
      rounded(g,black,0,.832,-1.762,.746,.131,.031,.015)
      rounded(g,trim,0,.89,-1.776,.68,.017,.025,.008)
      rounded(g,trim,0,.792,-1.775,.721,.029,.051,.012)
      mesh(g,new T.PlaneGeometry(.642,.074),m.finish.grid,0,.844,-1.78).rotation.y=Math.PI
      for(const s of [-1,1])rounded(g,trim,s*.129,.844,-1.784,.009,.078,.011,.004)
    }
  }
}
