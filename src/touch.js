// Each finger owns one side of the controls until it lifts. A captured pointer
// still needs a new hit test when it slides across a neighbouring button.
const steering=new Set(['left','right'])
const pedals=new Set(['gas','boost','brake'])
export function slideControl(first,next){
  if(steering.has(first))return steering.has(next)?next:null
  // Releasing either pedal into empty space must not open the throttle.
  if(!pedals.has(first)||!pedals.has(next)||next==='gas'&&first!=='gas')return null
  return next
}

export function driveInput(keys,fingers,automatic){
  const state={gas:automatic,brake:false,left:false,right:false,drift:false,boost:false}
  for(const key of keys.values())state[key]=true
  let touchBrake=false
  for(const {first,current} of fingers.values()){
    if(!current)continue
    state[current]=true
    if(current==='brake')touchBrake=true
    if(first==='gas'&&current==='boost')state.gas=true
  }
  if(state.brake)state.gas=state.boost=false
  // The driving model checks actual steering angle and the minimum drift speed.
  if(touchBrake&&state.left!==state.right)state.drift=true
  return state
}

// WebKit can dispatch a page-level pinch across different captured pointers.
// Cancel browser defaults without swallowing the Pointer Events used by the car
// viewer, or the ordinary taps and single-finger scroll inside a dialog.
export function bindPageGestures(surface){
  const options={capture:true,passive:false}
  const cancel=e=>{if(e.cancelable)e.preventDefault()}
  for(const name of ['gesturestart','gesturechange','gestureend']){
    surface.addEventListener(name,cancel,options)
  }
  const guard=e=>{
    if(e.touches?.length>1||e.target.closest?.('[data-drive]'))cancel(e)
  }
  for(const name of ['touchstart','touchmove','touchend','dblclick']){
    surface.addEventListener(name,guard,options)
  }
}

export function bindTouch(fingers,refresh,active){
  const pad=document.getElementById('touch')
  const target=el=>el?.closest('[data-drive]')?.dataset.drive
  pad.addEventListener('pointerdown',e=>{
    const first=target(e.target)
    if(!first||!active()||e.button!==0)return
    e.preventDefault()
    pad.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,{first,current:first})
    refresh()
  })
  pad.addEventListener('pointermove',e=>{
    const finger=fingers.get(e.pointerId)
    if(!finger)return
    const element=document.elementFromPoint(e.clientX,e.clientY)
    const next=slideControl(finger.first,target(element))
    if(finger.current===next)return
    finger.current=next
    refresh()
  })
  function release(e){
    if(fingers.delete(e.pointerId))refresh()
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(event,release)
  pad.addEventListener('contextmenu',e=>e.preventDefault())
}
