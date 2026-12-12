import {box,surface} from './geometry.js'

// Rows run up the aperture. The mesh is recessed behind the turned lip,
// and each return reaches back into the painted bumper before it is swept.
function opening(g,m,rows,z,border=m.trim){
  const low=rows[0][0],high=rows.at(-1)[0],mid=(low+high)/2
  const left=Math.min(...rows.map(row=>row[1])),right=Math.max(...rows.map(row=>row[2]))
  const center=(left+right)/2,dx=.031/(right-left),dy=.03/(high-low)
  const perimeter=[...rows.map(([y,x])=>[x,y]),...rows.map(([y,,x])=>[x,y]).reverse()]
  perimeter.push(perimeter[0])
  const contour=(scale,depth)=>perimeter.map(([x,y])=>[
    x+(x-center)*scale*dx,y+(y-mid)*scale*dy,z+depth,
  ])
  surface(g,border,[contour(1,.138),contour(1,-.013),contour(.84,-.022),
    contour(.41,-.024),contour(.1,-.017),contour(-.2,.009)])
  const steps=Math.ceil((right-left)/.11)
  const screen=surface(g,m.finish.grid,rows.map(([y,a,b])=>Array.from({length:steps+1},
    (_,i)=>[a+(b-a)*i/steps,y,z])),true)
  const {position,uv}=screen.geometry.attributes
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,.5+(position.getX(i)-center)/1.95,(position.getY(i)-low)/(high-low))
  }
}

// The lip wraps around both corners. Each station describes the lateral
// position, forward reach and height where the nose meets the undertray.
function splitter(g,trim,stations){
  const left=stations.slice(1).reverse().map(([x,z,y])=>[-x,z,y])
  const rows=[...left,...stations].map(([x,z,y])=>[
    [x,y,-1.914],[x,y,z+.015],[x,y-.005,z],[x,y-.029,z+.003],
    [x,y-.041,z+.018],[x,y-.041,-1.914],[x,y,-1.914],
  ])
  surface(g,trim,rows)
  for(const i of [0,rows.length-1]){
    const a=rows[i]
    surface(g,trim,[[a[0],a[1],a[2]],[a[5],a[4],a[3]]])
  }
}

export function fascia(g,spec,m,{line,rounded,cylinder}){
  const {paint,trim,chrome,black,finish:f}=m
  const rally=spec.id==='rally',nova=spec.id==='nova',v8=spec.id==='v8'
  const pair=(s,rows,z,border)=>opening(g,m,rows.map(([y,a,b])=>
    s>0?[y,a,b]:[y,-b,-a]),z,border)
  const badge=(y,z)=>{
    for(let j=-1;j<=1;j++)box(g,chrome,j*.034,y,z,.021,.074,.013).rotation.z=-.41
  }

  if(rally){
    // Raised stone guard, a steel lamp stay and separate square brake ducts.
    splitter(g,trim,[[0,-2.319,.191],[.6,-2.317,.191],[.928,-2.282,.216],[.993,-2.223,.24]])
    opening(g,m,[[.23,-.512,.512],[.251,-.561,.561],[.379,-.561,.561],[.4,-.53,.53]],-2.29)
    rounded(g,trim,0,.457,-2.314,.97,.071,.071,.023)
    rounded(g,f.silver,0,.195,-2.318,1.19,.049,.033,.014)
    for(let j=-4;j<=4;j++)box(g,black,j*.114,.316,-2.297,.013,.153,.021)
    badge(.314,-2.319)
    for(const s of [-1,1]){
      pair(s,[[.269,.681,.866],[.289,.658,.888],[.424,.658,.888],[.443,.68,.869]],-2.282)
      for(let j=0;j<3;j++)box(g,trim,s*(.712+j*.06),.355,-2.303,.017,.157,.022)
      for(const x of [.18,.36,.54])cylinder(g,black,s*x,.195,-2.336,.009,.008,'z',8)
    }
  }else if(nova){
    // A pointed painted nose separates the twin tunnels. Outboard vanes
    // continue inboard into the ducts so the tips are supported from below.
    splitter(g,trim,[[0,-2.395,.186],[.262,-2.347,.163],[.74,-2.376,.162],
      [.951,-2.369,.212],[1.034,-2.256,.29]])
    for(const s of [-1,1]){
      pair(s,[[.202,.089,.798],[.228,.068,.862],[.415,.239,.911],
        [.485,.472,.89],[.513,.736,.858]],-2.292)
      // Sweep one continuous return across the mouth. Set the three
      // vertical fins behind it so they can't cut through the painted edge.
      const blade=Array.from({length:21},(_,i)=>{
        const t=i/20,x=s*(.081+.804*t),y=.178+.305*t*t*(1.53-.53*t)
        const z=-2.355+.056*t**6
        return [[x,y+.027,z+.074],[x,y+.014,z+.012],[x,y+.006,z],
          [x,y-.004,z],[x,y-.016,z+.013],[x,y-.024,z+.084]]
      })
      surface(g,paint,blade)
      for(let j=0;j<3;j++){
        const x=.62+j*.081
        box(g,trim,s*x,.268,-2.303,.016,.117+j*.039,.018).rotation.z=-s*.365
      }
      line(g,f.silver,[[s*.274,.413,-2.321],[s*.527,.482,-2.32],[s*.789,.505,-2.32]],.004)
    }
    rounded(g,trim,0,.535,-2.264,.153,.106,.032,.015)
    badge(.535,-2.285)
  }else if(v8){
    // Wide horizontal brightwork echoes the bonnet scoop and roof stripes.
    splitter(g,trim,[[0,-2.312,.174],[.691,-2.305,.174],[.946,-2.286,.191],[1.004,-2.211,.213]])
    opening(g,m,[[.526,-.366,.366],[.545,-.397,.397],[.664,-.397,.397],[.686,-.366,.366]],-2.289,chrome)
    opening(g,m,[[.25,-.603,.603],[.278,-.654,.654],[.387,-.665,.665],[.406,-.636,.636]],-2.28)
    for(const y of [.559,.605,.651])box(g,chrome,0,y,-2.303,.77,.008,.014)
    for(const y of [.292,.361])box(g,trim,0,y,-2.295,1.289,.02,.034)
    rounded(g,chrome,0,.462,-2.281,1.885,.032,.062,.014)
    cylinder(g,chrome,0,.605,-2.317,.078,.021)
    cylinder(g,black,0,.605,-2.328,.068,.014)
    badge(.605,-2.341)
    for(const s of [-1,1]){
      pair(s,[[.28,.75,.865],[.303,.717,.896],[.371,.717,.896],[.396,.75,.865]],-2.274,chrome)
      box(g,trim,s*.808,.336,-2.294,.161,.012,.019)
    }
  }else{
    // GT has a deep central trapezoid with paired horizontal brake vanes.
    splitter(g,trim,[[0,-2.344,.169],[.593,-2.332,.173],[.936,-2.351,.189],[1.021,-2.222,.227]])
    opening(g,m,[[.221,-.551,.551],[.245,-.571,.571],[.427,-.468,.468],[.463,-.425,.425]],-2.292)
    for(const y of [.27,.339,.404])box(g,trim,0,y,-2.303,1.36-y*1.07,.012,.026)
    for(const s of [-1,1]){
      pair(s,[[.248,.678,.841],[.279,.656,.901],[.445,.567,.907],[.479,.614,.876]],-2.287)
      for(const i of [0,1]){
        const y=.312+i*.078
        box(g,trim,s*(.777-.019*i),y,-2.314,.239+.038*i,.024,.061).rotation.x=.19
        box(g,chrome,s*(.777-.019*i),y+.008,-2.344,.231+.038*i,.004,.006)
      }
      line(g,trim,[[s*.978,.211,-2.218],[s*.993,.229,-2.214],[s*1.017,.286,-2.007]],.017)
      for(const x of [.176,.417,.67,.873])cylinder(g,chrome,s*x,.154+x*x*.018,-2.343,.006,.014,'z',8)
    }
    rounded(g,black,0,.538,-2.265,.158,.093,.027,.013)
    badge(.538,-2.285)
  }
}
