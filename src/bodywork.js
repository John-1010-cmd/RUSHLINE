import * as T from 'three'
import { box, mesh, surface, unlit } from './geometry.js'

// Each row describes one roof section from front to rear. The racing chassis
// is shared, while the glasshouse, pillars, spoiler and rear fascia are model-specific.
const profiles={
  rally:[
    [-1.02,.88,.868,.84,.906],[-.86,.91,.884,.825,1.122],[-.48,.937,.916,.803,1.54],
    [-.34,.934,.93,.797,1.636],[-.19,.94,.936,.792,1.68],[.84,.959,.973,.8,1.695],
    [1.41,.94,1.024,.814,1.678],[1.67,.92,1.03,.816,1.634],[1.97,.937,1.039,.864,1.255],
    [2.064,.93,1.04,.87,1.065],
  ],
  nova:[
    [-1.31,.829,.83,.77,.869],[-1.02,.88,.87,.766,.971],[-.594,.914,.903,.724,1.178],
    [-.246,.921,.927,.693,1.277],[.064,.922,.94,.669,1.306],[.37,.919,.95,.665,1.312],
    [.54,.91,.959,.665,1.298],[.79,.898,.96,.662,1.242],[1.192,.88,1.008,.66,1.135],
    [1.61,.876,1.029,.691,1.044],
  ],
  v8:[
    [-.874,.892,.89,.841,.934],[-.729,.898,.9,.825,1.069],[-.337,.911,.923,.773,1.395],
    [-.157,.92,.935,.77,1.475],[.003,.924,.94,.767,1.484],[.632,.938,.959,.77,1.472],
    [.808,.923,.973,.786,1.429],[1.143,.907,1.001,.808,1.261],[1.535,.878,1.026,.838,1.084],
    [1.635,.87,1.035,.851,1.056],
  ],
}

export function bodywork(g,spec,m,helpers){
  const {paint,trim,glass,black,chrome,lights,tex,spoiler}=m
  const {line,rounded,cylinder}=helpers
  const rally=spec.id==='rally', nova=spec.id==='nova'
  const profile=profiles[spec.id],back=rally?7:6
  const roof=profile.map(([z,,,x,h])=>[
    [-x,h-.035,z],[-x*.91,h-.009,z],[0,h+.01,z],[x*.91,h-.009,z],[x,h-.035,z],
  ])
  surface(g,glass,roof.slice(0,4))
  surface(g,rally?paint:trim,roof.slice(3,back+1))
  surface(g,glass,roof.slice(back))
  const ink=unlit(0xf8faee)
  for(const s of [-1,1]){
    const wall=profile.map(([z,w,lo,x,h])=>[
      [s*w,lo-.034,z],[s*w,lo+.004,z],[s*(x+.019),h-.059,z],[s*x,h-.035,z],
    ])
    const pillar=nova?6:rally?7:5
    surface(g,glass,wall.slice(0,pillar+1))
    surface(g,paint,wall.slice(pillar))
    line(g,paint,wall.map(section=>section[3]),rally?.034:.027)
    line(g,black,wall.slice(0,pillar+1).map(section=>section[1]),.016)
    line(g,trim,wall.slice(0,pillar+1).map(section=>section[2]),.019)
    line(g,paint,wall[pillar].slice(1),.047)
    if(rally){
      const y=wall[5].map(([x,h])=>[x,h,.408])
      line(g,black,y.slice(1),.038)
      line(g,trim,wall[5].slice(1),.016)
      rounded(g,trim,s*.959,.832,1.164,.042,.066,.18)
      // Rally rear window uprights, mud flaps and fender accents.
      line(g,trim,[[s*.825,1.564,1.692],[s*.89,1.245,1.971],[s*.898,1.069,2.06]],.027)
      for(const z of [-.95,1.85])box(g,black,s*.919,.208,z,.32,.332,.044)
      for(let j=0;j<3;j++){
        const z=.69+j*.067
        box(g,ink,s*(1.01+j*.008),.71,z,.018,.235,.042).rotation.x=-.42
      }
    }
    if(nova){
      // Flying buttresses above the engine bay, side intake and carbon blades.
      const fairing=[
        [[s*.664,1.28,.49],[s*.786,1.161,.664],[s*.91,.979,.97]],
        [[s*.685,1.233,.938],[s*.825,1.162,1.062],[s*.977,1.039,1.294]],
        [[s*.815,1.04,1.795],[s*.92,1.059,1.74],[s*1.009,1.01,1.643]],
      ]
      surface(g,paint,fairing)
      surface(g,black,[
        [[s*1.004,.749,.349],[s*1.061,.913,.959]],
        [[s*.998,.684,.422],[s*1.061,.442,.941]],
      ])
      line(g,trim,[[s*1.015,.757,.357],[s*1.052,.857,.797],[s*1.061,.925,.975]],.017)
      for(let j=0;j<4;j++)box(g,trim,s*.655,1.044,1.527+j*.093,.313,.04,.046).rotation.x=-.12
      for(let j=0;j<3;j++)box(g,trim,s*.713,.878,-1.356+j*.09,.261,.031,.049).rotation.y=-s*.15
    }
    if(spec.id==='v8'){
      for(const z of [-1.5,-1.41,-1.32,-1.23]){
        box(g,trim,s*.574,.871+(z+1.5)*.11,z,.218,.042,.05).rotation.x=-.05
      }
      for(const y of [.182,.22])line(g,ink,[-.84,-.38,.135,.53,.795].map(z=>[s*(1.025+.07*z*z+.018*z),y,z]),.011)
      line(g,chrome,wall.slice(0,6).map(section=>section[2]),.01)
      line(g,trim,wall[5].slice(1),.036)
    }
  }
  if(!rally){
    const count=nova?5:7
    if(!g.userData.simple){
      for(const side of [-1,1]){
        line(g,black,profile.slice(6).map(([z,,,x,h])=>[side*(x-.094),h+.004,z]),.018)
      }
    }
    for(let i=0;i<count;i++){
      // Space each blade evenly along the glass, independent of spline knots.
      const z0=profile[6][0],z1=profile.at(-1)[0]
      const depth=(z1-z0)/count,z=z0+(i+.5)*depth
      const k=profile.findIndex(row=>row[0]>z)-1
      const t=(z-profile[k][0])/(profile[k+1][0]-profile[k][0])
      const [,,,x,h]=profile[k].map((value,j)=>value+(profile[k+1][j]-value)*t)
      const blade=g.userData.simple?box:rounded
      blade(g,trim,0,h+.033,z,2*x-.09,.027,depth*.94,.008).rotation.x=nova?.065:.165
    }
  }else{
    rounded(spoiler,black,0,1.663,1.705,1.848,.084,.41,.036).rotation.x=.087
    rounded(spoiler,paint,0,1.677,1.766,1.87,.051,.296,.024).rotation.x=.087
    rounded(spoiler,lights.red,0,1.65,1.921,.73,.032,.013,.005)
    rounded(g,trim,0,1.714,.032,.702,.109,.317,.053)
    rounded(g,black,0,1.749,-.109,.56,.042,.044,.014)
    line(g,black,[[0,1.085,2.068],[.56,1.121,2.048]],.016)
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
