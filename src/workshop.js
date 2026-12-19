import {cars,colors,setups,tuned} from './garage.js'
import {viewerControls} from './viewer-controls.js'
import {stock} from './profile.js'
const $=id=>document.getElementById(id)
const designs={
  gt:['弧顶轿跑','GRAND TOURER','一道长弧，驭风千里。'],
  rally:['拉力掀背','RALLY HATCH','生得方正，偏爱弯道。'],
  nova:['楔形超跑','MID-ENGINE','贴地而行，破风而出。'],
  v8:['宽肩溜背','AMERICAN MUSCLE','长机盖下，雷声将至。'],
}
const choices=[
  ['wing','尾翼',['原厂','低翼','双层翼']],
  ['wheel','轮毂',['原厂','金色锻造','银色涡轮']],
  ['wrap','拉花',['车号','疾风白','极夜蓝','纯色']],
  ['setup','调校',setups.map(s=>s.name)],
]
export function workshop(race,scene,profile){
  let draft=null
  const settings=()=>draft||profile.garage[race.model]
  const buttons=[]
  const active=()=>draft!==null
  function render(){
    const state=settings(),spec=tuned(cars[race.model],state.setup)
    if(!active())race.setup=state.setup
    scene.configure(state)
    $('modelName').textContent=spec.name
    $('viewName').textContent=spec.name
    const design=$('designProfile')
    if(design.dataset.model!==spec.id){
      design.dataset.model=spec.id
      const [title,category,slogan]=designs[spec.id]
      $('designTitle').textContent=title
      $('designCategory').textContent=category
      $('designSlogan').textContent=slogan
    }
    $('modelRole').textContent=state.setup?setups[state.setup].name:spec.role
    carButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',i===race.model))
    const stats=[
      ['极速',Math.round(spec.top*3.6),'km/h'],
      ['起步加速度',spec.accel.toFixed(1),'m/s²'],
      ['抓地力',Math.round(spec.grip*100),'%'],
    ]
    const metrics=$(draft?'metrics':'stats')
    metrics.replaceChildren()
    for(const [name,value,unit] of stats){
      const cell=document.createElement('div')
      cell.innerHTML='<span>'+name+'</span><strong>'+value+'</strong> '+unit
      metrics.append(cell)
    }
    document.querySelectorAll('#colors button').forEach((b,i)=>b.setAttribute('aria-pressed',colors[i][1]===state.color))
    if(!draft)return
    $('shopCar').textContent=spec.name
    $('setupTip').textContent=setups[state.setup].tip
    for(const {btn,key,index} of buttons)btn.setAttribute('aria-pressed',state[key]===index)
  }
  function selectCar(delta){
    race.model=(race.model+delta+cars.length)%cars.length
    profile.model=race.model
    scene.select(race.model)
    render()
    if(delta)profile.saveGarage()
  }
  const carButtons=cars.map((car,i)=>{
    const btn=document.createElement('button')
    btn.setAttribute('aria-label',car.name)
    btn.title=car.name
    btn.textContent=String(i+1).padStart(2,'0')
    btn.onclick=()=>selectCar(i-race.model)
    $('lineup').append(btn)
    return btn
  })
  for(const [label,color] of colors){
    const btn=document.createElement('button')
    btn.title=label;btn.setAttribute('aria-label',label)
    btn.style.setProperty('--paint','#'+color.toString(16).padStart(6,'0'))
    btn.onclick=()=>{
      settings().color=color
      render()
      if(!draft)profile.saveGarage()
    }
    $('colors').append(btn)
  }
  for(const [key,title,options] of choices){
    const row=document.createElement('div')
    row.dataset.category=key
    row.setAttribute('role','group');row.setAttribute('aria-label',title)
    const label=document.createElement('b')
    label.textContent=title
    row.append(label)
    options.forEach((name,index)=>{
      const btn=document.createElement('button')
      btn.textContent=name;btn.dataset.part=key
      btn.onclick=()=>{draft[key]=index;render()}
      row.append(btn)
      buttons.push({btn,key,index})
    })
    $('parts').append(row)
  }
  function open(){
    viewer.reset()
    scene.view.tuning=true
    draft={...settings()}
    $('workshop').hidden=false
    document.body.classList.add('tuning')
    render()
    $('applyMods').focus({preventScroll:true})
  }
  function close(save){
    if(save){profile.garage[race.model]=draft;profile.saveGarage()}
    draft=null
    scene.view.tuning=false
    viewer.reset()
    $('workshop').hidden=true
    document.body.classList.remove('tuning')
    render()
    $('confirmCar').focus({preventScroll:true})
  }
  const viewer=viewerControls(race,scene.view,selectCar)
  $('customize').onclick=open
  $('applyMods').onclick=()=>close(true)
  $('cancelMods').onclick=()=>close(false)
  $('factory').onclick=()=>{draft=stock(cars[race.model]);render()}
  function keyboard(e){
    if(viewer.keyboard(e))return true
    if(!draft)return false
    if(e.code==='Escape'){e.preventDefault();close(false)}
    return true
  }
  selectCar(0)
  return {open,keyboard,selectCar,resetView:viewer.reset}
}
