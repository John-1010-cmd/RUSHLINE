const $=id=>document.getElementById(id)

export function viewerControls(race,view,selectCar){
  const menu=$('menu'),pointers=new Map()
  const preview=$('preview'),spin=$('spin')
  const shots=[...document.querySelectorAll('[data-shot]')]
  const blocked=el=>el.closest('button,#bench,#colors,#viewerTools,#shotList,#keys')
  const active=()=>race.mode==='menu'&&!menu.hidden&&!$('panel').open&&!$('landscape').open
  let lastUI=''
  function sync(){
    const state=[view.expanded,view.auto,view.goal.zoom,view.shot].join('/')
    if(lastUI===state)return
    lastUI=state
    document.body.classList.toggle('inspecting',view.expanded)
    spin.setAttribute('aria-pressed',view.auto)
    spin.querySelector('span').textContent=view.auto?'暂停旋转':'自动旋转'
    spin.querySelector('use').setAttribute('href',view.auto?'#pause':'#orbit')
    $('zoomLevel').textContent=view.goal.zoom.toFixed(1)+'×'
    $('zoomOut').disabled=view.goal.zoom<=1
    $('zoomIn').disabled=view.goal.zoom>=5
    for(const button of shots)button.setAttribute('aria-pressed',button.dataset.shot===view.shot)
  }
  function reset(immediate=false){
    const wasExpanded=view.expanded
    pointers.clear()
    menu.classList.remove('dragging')
    view.reset(immediate)
    sync()
    if(wasExpanded&&!immediate)$('confirmCar').focus({preventScroll:true})
  }
  function show(key){
    const entering=!view.expanded
    view.focus(key,entering)
    sync()
    if(entering)$('leaveView').focus({preventScroll:true})
  }
  function zoom(factor,x,y){
    view.zoom(factor,x,y)
    sync()
  }
  function toggle(){
    if(view.expanded)reset()
    else show('whole')
  }
  function rotate(angle){view.turn(angle);sync()}
  function play(){view.spin();sync()}
  function change(delta){
    selectCar(delta)
    sync()
  }
  preview.onclick=toggle
  $('leaveView').onclick=()=>reset()
  $('resetView').onclick=()=>reset()
  $('zoomLevel').onclick=()=>reset()
  $('zoomIn').onclick=()=>zoom(1.25)
  $('zoomOut').onclick=()=>zoom(.8)
  $('spin').onclick=play
  $('viewPrev').onclick=()=>change(-1)
  $('viewNext').onclick=()=>change(1)
  for(const button of shots)button.onclick=()=>show(button.dataset.shot)

  menu.addEventListener('wheel',e=>{
    if(!active()||blocked(e.target)||e.metaKey)return
    e.preventDefault()
    const unit=e.deltaMode===1?16:e.deltaMode===2?window.innerHeight:1
    zoom(Math.exp(-Math.max(-.36,Math.min(.36,e.deltaY*unit*(e.ctrlKey?.012:.002)))),
      e.clientX/innerWidth,e.clientY/innerHeight)
  },{passive:false})
  menu.addEventListener('dblclick',e=>{
    if(!active()||blocked(e.target)||view.tuning)return
    if(view.expanded)reset()
    else zoom(2,e.clientX/innerWidth,e.clientY/innerHeight)
  })
  menu.addEventListener('contextmenu',e=>{
    if(active()&&!blocked(e.target))e.preventDefault()
  })
  menu.addEventListener('pointerdown',e=>{
    if(!active()||blocked(e.target)||pointers.size>=2||e.button===1)return
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey})
    menu.setPointerCapture(e.pointerId)
    menu.classList.add('dragging')
  })
  menu.addEventListener('pointermove',e=>{
    const last=pointers.get(e.pointerId)
    if(!last||!active())return
    const dx=e.clientX-last.x,dy=e.clientY-last.y
    if(!dx&&!dy)return
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p!==last)
      const dist=(x,y)=>Math.max(10,Math.hypot(other.x-x,other.y-y))
      view.zoom(dist(e.clientX,e.clientY)/dist(last.x,last.y),
        (last.x+other.x)/2/innerWidth,(last.y+other.y)/2/innerHeight)
      view.pan(dx/2/innerWidth,dy/2/innerHeight)
    }else if(last.pan||e.shiftKey){
      view.pan(dx/innerWidth,dy/innerHeight)
    }else{
      view.turn(-dx*5.7/Math.max(370,Math.min(innerWidth*.65,innerHeight)),true)
      if(view.goal.zoom>1)view.pan(0,dy/innerHeight)
    }
    last.x=e.clientX;last.y=e.clientY
    sync()
  })
  function release(e){
    pointers.delete(e.pointerId)
    if(!pointers.size)menu.classList.remove('dragging')
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])menu.addEventListener(name,release)
  window.addEventListener('blur',()=>{pointers.clear();menu.classList.remove('dragging')})
  window.addEventListener('resize',()=>{
    pointers.clear()
    menu.classList.remove('dragging')
    if(innerWidth<=innerHeight)return
    view.aspect=innerWidth/innerHeight
    if(view.shot==='whole'){view.goal.zoom=view.wholeZoom;sync()}
  })

  function keyboard(e){
    if(!active())return false
    const k=e.code
    if(k==='ArrowLeft'||k==='ArrowRight')rotate((k==='ArrowLeft'?-1:1)*Math.PI/9)
    else if(k==='Equal'||k==='NumpadAdd')zoom(1.25)
    else if(k==='Minus'||k==='NumpadSubtract')zoom(.8)
    else if(k==='Digit0'||k==='Numpad0')reset()
    else if(k==='KeyO'){if(!e.repeat)play()}
    else if(k==='KeyV'&&!view.tuning){if(!e.repeat)toggle()}
    else if(view.expanded){
      if(k==='Escape')reset()
      else if(k==='KeyQ'||k==='KeyE'){if(!e.repeat)change(k==='KeyE'?1:-1)}
      else if(/^Digit[1-5]$/.test(k))show(shots[Number(k.at(-1))-1].dataset.shot)
      else return true
    }else return false
    e.preventDefault()
    return true
  }
  sync()
  return {reset,keyboard}
}
