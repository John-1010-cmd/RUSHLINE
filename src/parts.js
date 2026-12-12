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
  const accent=new T.MeshStandardMaterial({color:0xdd401b,metalness:.48,roughness:.26})
  for(const s of [-1,1]){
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
      for(let j=0;j<4;j++){
        const z=-1.52+j*.098
        const row=(dz,lip)=>[0,.1,.5,.9,1].map(t=>{
          const d=z+dz+.044*t, [,w,y,h]=helpers.section(d)
          return [s*w*(.496+.175*t),y+.54*(h-y)*(.016+t*.175)/.26+.004+lip*Math.sin(t*Math.PI),d]
        })
        surface(g,black,[row(0,0),row(.09,0)])
        surface(g,trim,[row(.004,.002),row(.06,.022),row(.074,.018)])
      }
    }
    const back=nova?2.339:2.315
    for(const y of [.37,.395,.42])box(g,trim,s*.451,y,back,.203,.009,.027)
    rounded(g,lights.red,s*.837,.461,nova?2.323:2.282,.194,.022,.024,.006)
  }
  if(!nova){
    const r=v8?.109:rally?.073:.082
    cylinder(g,v8?chrome:trim,1.059,.827,1.963,r,.021,'x')
    cylinder(g,rally?black:paint,1.067,.827,1.963,r-.009,.015,'x')
    if(v8){
      cylinder(g,trim,1.075,.827,1.963,.086,.009,'x')
      rounded(g,chrome,1.085,.827,1.963,.021,.032,.15,.009)
    }
    if(rally)for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      cylinder(g,chrome,1.076,.827+Math.cos(a)*.053,1.963+Math.sin(a)*.053,.007,.008,'x',6)
    }
  }
  if(rally||spec.id==='gt'){
    const hook=mesh(g,new T.TorusGeometry(.053,.013,6,18),accent,-.353,.266,2.402)
    hook.rotation.y=.28
    box(g,black,-.353,.312,2.359,.089,.035,.106)
  }
  // Sill blades and paired wipers follow the cowl height.
  for(const s of [-1,1]){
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
  return new T.MeshStandardMaterial({map:tex,metalness:.3,roughness:.27,alphaTest:.25,polygonOffset:true,polygonOffsetFactor:-2})
}

export function graphics(body,spec,section,tex,combine){
  const sets=[]
  for(let i=0;i<3;i++){
    const g=new T.Group()
    body.add(g)
    const decal=i?wrapTexture(i,spec):tex.decal
    for(const n of [-1,1]){
      const center=!i&&spec.id==='rally'?-.27:!i&&spec.id==='nova'?-.18:0
      const lengths=Array.from({length:26},(_,j)=>center+(.5-j/25)*(i?1.77:1.157)*n)
      const rows=Array.from({length:18},(_,j)=>.83-.56*j/17).map(h=>lengths.map(z=>{
        const factor=1.011-.024*((.83-h)/.56)**2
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
