import * as T from 'three'
import { box,mesh,surface,unlit,canvasTexture } from './geometry.js'

// All attachments live in the unscaled chassis coordinate system.
export function aero(body,spec,m,helpers){
  const {trim,paint,chrome,lights}=m,{rounded,combine}=helpers
  const rally=spec.id==='rally'
  const base=rally?1.615:1.035,z=rally?1.77:2.018
  const lip=new T.Group(),wing=new T.Group()
  body.add(lip,wing)
  rounded(lip,trim,0,base+.041,z+.07,1.975,.091,.262,.031).rotation.x=-.24
  rounded(lip,paint,0,base+.074,z+.158,2,.047,.11,.021).rotation.x=-.24
  rounded(lip,lights.red,0,base+.038,z+.196,.69,.018,.02,.007)
  const height=rally?.248:.485,y=base+height
  for(const s of [-1,1]){
    box(wing,trim,s*.646,base+.014,z-.082,.121,.04,.32)
    box(wing,trim,s*.646,base+height*.5,z,.052,height+.03,.167).rotation.x=.34
    rounded(wing,paint,s*1.134,y+.024,z+.08,.05,.233,.51,.022).rotation.x=-.18
    for(const k of [-1,1])box(wing,chrome,s*1.16,y+.027,z+.075+k*.13,.01,.024,.021)
    box(wing,lights.white,s*1.16,y+.071,z+.044,.008,.027,.312).rotation.x=-.18
  }
  rounded(wing,trim,0,y-.047,z+.066,2.271,.043,.385,.02).rotation.x=-.093
  rounded(wing,trim,0,y+.048,z+.221,2.265,.039,.149,.018).rotation.x=-.36
  rounded(wing,lights.red,0,y+.065,z+.296,1.35,.02,.009,.004)
  combine(lip);combine(wing)
  return [lip,wing]
}

export function details(g,spec,m,helpers){
  const {trim,black,chrome,lights,paint}=m
  const {rounded,line,cylinder}=helpers
  const rally=spec.id==='rally',nova=spec.id==='nova',v8=spec.id==='v8'
  const accent=unlit(0xff4c25)
  // Layered cooling ducts, brake intakes and a bolted splitter.
  for(let j=0;j<2;j++)rounded(g,trim,0,.301+j*.076,-2.311,1.18,.012,.017,.005)
  for(let j=-3;j<=3;j++)box(g,black,j*.165,.335,-2.312,.012,.19,.018).rotation.z=.21
  for(const s of [-1,1]){
    const duct=rounded(g,black,s*.782,.349,-2.301,.346,.219,.083,.041)
    duct.rotation.y=-s*.135
    for(let i=0;i<3;i++){
      box(g,trim,s*.801,.297+i*.055,-2.339,.237,.025,.032).rotation.y=-s*.135
    }
    for(let i=0;i<4;i++)cylinder(g,chrome,s*(.148+i*.225),.17,-2.337,.009,.015,'z',8)
    rounded(g,trim,s*.987,.162,-1.959,.104,.111,.555,.038).rotation.y=-.14*s
    line(g,chrome,[[s*1.055,1.013,-.686],[s*1.128,1.021,-.674],[s*1.216,1.023,-.693]],.005)
    rounded(g,lights.white,s*1.221,1.005,-.802,.056,.014,.075,.006)
    // Fuel cap, side marker and recessed exhaust surround.
    rounded(g,lights.ruby,s*1.055,.582,2.005,.022,.032,.21,.009)
    rounded(g,trim,s*1.018,.819,-1.786,.029,.057,.149,.018)
    rounded(g,accent,s*1.033,.82,-1.786,.009,.023,.105,.009)
    if(rally){
      for(const x of [.428,.525,.622])box(g,black,s*x,.283,2.305,.017,.192,.065).rotation.z=-.18*s
      line(g,trim,[[s*.18,1.265,1.968],[s*.47,1.248,1.99],[s*.724,1.238,2.008]],.007)
      rounded(g,lights.ruby,s*.861,.182,2.306,.18,.045,.021)
    }else if(nova){
      for(let i=0;i<3;i++)box(g,trim,s*(.705+i*.076),.512,2.345,.012,.06,.039)
      box(g,chrome,s*.918,.188,2.307,.136,.014,.072)
    }else if(v8){
      for(let i=0;i<3;i++)box(g,trim,s*(.153+i*.13),.25,2.313,.028,.179,.103)
    }else{
      for(let j=0;j<4;j++)box(g,trim,s*(.529+j*.064),.84+j*.017,-1.453+j*.116,.13,.02,.071).rotation.y=s*.22
    }
    const back=nova?2.339:2.315
    for(const y of [.37,.395,.42])box(g,trim,s*.451,y,back,.203,.009,.027)
    rounded(g,lights.red,s*.837,.461,nova?2.323:2.282,.194,.022,.024,.006)
  }
  cylinder(g,chrome,1.059,.827,1.963,.089,.021,'x')
  cylinder(g,trim,1.064,.827,1.963,.078,.016,'x')
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    cylinder(g,chrome,1.075,.827+Math.cos(a)*.061,1.963+Math.sin(a)*.061,.007,.008,'x',6)
  }
  const hook=mesh(g,new T.TorusGeometry(.053,.013,6,18),accent,-.353,.266,2.402)
  hook.rotation.y=.28
  box(g,black,-.353,.312,2.359,.089,.035,.106)
  for(let j=-1;j<=1;j++)box(g,chrome,j*.035,.555,-2.289,.02,.079,.016).rotation.z=-.41
  // Sill blades and paired wipers follow the cowl height.
  for(const s of [-1,1]){
    line(g,trim,[[s*1.032,.165,-.87],[s*1.071,.142,-.58],[s*1.084,.14,.46],[s*1.099,.183,.87]],.012)
    const cowl=nova?-1.149:v8?-.798:-.957
    const y=nova?.93:v8?.996:.958
    line(g,black,[[s*.646,y-.014,cowl],[s*.351,y,cowl+.014],[s*.029,y+.028,cowl+.029]],.011)
  }
}

function wrapTexture(style,spec){
  const tex=canvasTexture(1024,320,(c,w,h)=>{
    c.fillStyle=style===1?'#fff7de':'#102236'
    c.beginPath()
    for(const [x,y] of [[0,229],[407,229],[674,20],[1024,20],[1024,86],[741,86],[456,298],[0,298]])c.lineTo(x,y)
    c.fill()
    c.fillStyle=style===1?'#153152':'#44ebf8'
    c.beginPath()
    for(const [x,y] of [[0,183],[371,183],[601,8],[650,8],[389,211],[0,211]])c.lineTo(x,y)
    c.fill()
    for(let i=0;i<3;i++){
      c.fillStyle=i===2?'#ff5327':'#edf5fa'
      const x=696+i*65
      c.beginPath();c.moveTo(x,282);c.lineTo(x+109,119);c.lineTo(x+147,119);c.lineTo(x+38,282);c.fill()
    }
    c.font='italic 800 149px Display';c.textAlign='center'
    const labelX=spec.id==='nova'?351:spec.id==='rally'?245:195
    c.lineWidth=13;c.strokeStyle='#111926';c.strokeText(spec.number,labelX,156)
    c.fillStyle='#fff';c.fillText(spec.number,labelX,156)
  })
  return unlit(0xffffff,{map:tex,transparent:true,alphaTest:.25,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
}

export function graphics(body,spec,section,tex,combine){
  const sets=[]
  for(let i=0;i<3;i++){
    const g=new T.Group()
    body.add(g)
    const decal=i?wrapTexture(i,spec):tex.decal
    for(const n of [-1,1]){
      const lengths=Array.from({length:23},(_,j)=>((i?.875:.545)-j/22*(i?1.77:1.157))*n)
      const rows=[.83,.683,.545,.401,.27].map((h,j)=>lengths.map(z=>{
        const factor=[1.008,1.007,1.003,.996,.985][j]
        return [n*section(z)[1]*factor,h,z]
      }))
      surface(g,decal,rows,true)
    }
    if(!i&&spec.id==='v8'){
      const stripe=unlit(0xfffbed,{side:T.DoubleSide})
      for(const s of [-1,1]){
        const band=(z,y)=>[[s*.055,y,z],[s*.368,y,z]]
        surface(g,stripe,[-2.204,-2.112,-2.006,-1.88,-1.78,-1.64].map(z=>band(z,section(z)[2]+.006)))
        surface(g,stripe,[band(-.154,1.49),band(.003,1.499),band(.632,1.487),band(.795,1.45)])
        surface(g,stripe,[band(1.64,1.029),band(1.77,1.039),band(1.88,1.043),band(2.102,1.056)])
      }
    }
    if(i){
      const racing=unlit(i===1?0xfff8e8:0x101b2b,{side:T.DoubleSide})
      const edge=unlit(i===1?0x152536:0x42e0f5,{side:T.DoubleSide})
      const finish=spec.id==='rally'?1.67:spec.id==='nova'?.54:spec.id==='v8'?.8:.65
      const roof=spec.id==='rally'?1.713:spec.id==='nova'?1.332:spec.id==='v8'?1.513:1.486
      for(const [a,b,mat] of [[-.42,-.148,racing],[-.11,-.052,edge]]){
        const stripe=(z,y)=>[[a,y,z],[b,y,z]]
        surface(g,mat,[-2.21,-2.11,-1.88,-1.49,-1.22,-1.08].map(z=>stripe(z,section(z)[2]+.016)))
        surface(g,mat,[stripe(-.15,roof-.033),stripe(.097,roof),stripe(finish*.73,roof-.004),stripe(finish,roof-.031)])
        const z=spec.id==='rally'?2.087:1.622
        if(z<2)surface(g,mat,[stripe(z,1.042),stripe(1.872,1.055),stripe(2.115,1.066)])
      }
    }
    combine(g)
    sets.push(g)
  }
  return sets
}
