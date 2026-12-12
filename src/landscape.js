// The orientation prompt lives above the active dialog, including pause and results.
// Do not create a WebGL context until there is a landscape viewport to draw into.
export function landscapeGuard(){
  const prompt=document.getElementById('landscape')
  const portrait=matchMedia('(orientation: portrait)')
  const gate={
    async wait(){
      while(portrait.matches){
        await new Promise(resolve=>prompt.addEventListener('close',resolve,{once:true}))
      }
    },
    get blocked(){return portrait.matches},
    interrupt:null,
  }
  function sync(){
    if(portrait.matches){
      if(prompt.open)return
      gate.interrupt?.()
      document.getElementById('rotateHint').textContent=document.body.dataset.mode==='paused'
        ?'比赛已暂停，横屏后可继续比赛':'旋转设备或加宽窗口，进入赛道'
      prompt.showModal()
    }else{
      if(prompt.open)prompt.close()
    }
  }
  prompt.addEventListener('cancel',e=>e.preventDefault())
  portrait.addEventListener('change',sync)
  window.addEventListener('resize',sync)
  window.addEventListener('pageshow',sync)
  sync()
  return gate
}

export function bindFullscreen(button,mobile,updateIcon,unavailable){
  const root=document.documentElement
  const active=()=>document.fullscreenElement||document.webkitFullscreenElement
  let requesting=false
  function sync(){
    requesting=false
    const full=!!active()
    updateIcon('full',full?'shrink':'enlarge',full?'退出全屏':'全屏')
  }
  function failed(){
    if(!requesting)return
    requesting=false
    if(!active())unavailable()
  }
  for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,sync)
  for(const event of ['fullscreenerror','webkitfullscreenerror'])document.addEventListener(event,failed)
  button.onclick=async()=>{
    button.blur()
    if(requesting)return
    if(active()){
      const exit=document.exitFullscreen||document.webkitExitFullscreen
      try{await exit.call(document)}catch{sync()}
      return
    }
    // Call the native API within the tap. An unsupported or denied request
    // leaves the control visible, with instructions for a standalone launch.
    requesting=true
    try{
      if(root.requestFullscreen&&document.fullscreenEnabled!==false){
        await root.requestFullscreen({navigationUI:'hide'})
      }else if(root.webkitRequestFullscreen&&document.webkitFullscreenEnabled!==false){
        await root.webkitRequestFullscreen()
      }else return failed()
    }catch{return failed()}
    if(!active()){
      // Older prefixed implementations return before the change event.
      if(requesting)setTimeout(failed,1400)
      return
    }
    sync()
    if(mobile){
      try{await screen.orientation?.lock?.('landscape')}catch{}
    }
  }
  sync()
}
