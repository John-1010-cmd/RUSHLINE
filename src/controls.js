import {course,LAPS, timeString} from './track.js'
import {kinds} from './features.js'
import {useItem} from './items.js'
import {bindTouch,driveInput} from './touch.js'
import {bindFullscreen} from './landscape.js'
import {difficulties} from './difficulty.js'
const $=id=>document.getElementById(id)
const keyMap={
  KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  Space:'drift',ShiftLeft:'boost',ShiftRight:'boost'
}
export function controls(race,input,sound,shop,prefs,{mobile,scene,guard,tracks}) {
  const {selectCar}=shop
  const keys=new Map(),pointers=new Map(),panel=$('panel')
  const {settings}=prefs
  const pads=[...document.querySelectorAll('[data-drive]')]
  const active=()=>!guard.blocked&&!panel.open&&['countdown','race'].includes(race.mode)
  let previousMode='race',dialogType=''
  function refresh(){
    const automatic=mobile&&settings.throttle==='auto'&&active()
    Object.assign(input,driveInput(keys,pointers,automatic))
    for(const btn of pads)btn.classList.toggle('held',input[btn.dataset.drive])
  }
  function clear(){keys.clear();pointers.clear();refresh()}
  function mode(m) {
    race.mode=m
    const menu=m==='menu'
    $('menu').hidden=!menu
    $('hud').hidden=menu
    $('actions').hidden=m==='paused'||m==='finish'
    $('pauseGame').hidden=menu
    $('help').hidden=!menu
    document.body.dataset.mode=m
    displayMusic()
    refresh()
  }
  function dismiss(){
    panel.close()
    dialogType=''
    clear()
    if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
  }
  function start() {
    tracks.close()
    shop.resetView(true)
    dismiss()
    sound.start()
    race.reset()
    mode(race.mode)
    sound.beep(495,0,.18)
  }
  function back(){dismiss();mode('menu')}
  function resume(){
    dismiss()
    sound.start()
    if(mobile){
      // Reuse the starting lights without resetting the lap or pickup clocks.
      race.countdown()
      mode(race.mode)
      sound.beep(495,0,.18)
    }else mode(previousMode)
  }
  function show(type,topic,title,rows,note,actions,allowClose=false){
    dialogType=type
    panel.dataset.type=type
    $('driveSettings').hidden=!mobile||!['settings','paused'].includes(type)
    $('audioMix').hidden=!['settings','paused'].includes(type)
    $('topic').textContent=topic
    $('heading').textContent=title
    $('content').replaceChildren()
    for(const [label,value] of rows){
      const row=document.createElement('div')
      const key=document.createElement('b'),val=document.createElement('strong')
      key.textContent=label;val.textContent=value
      row.append(key,val);$('content').append(row)
    }
    if(note){
      const p=document.createElement('p')
      p.textContent=note;$('content').append(p)
    }
    $('close').hidden=!allowClose
    $('panelButtons').replaceChildren()
    actions.forEach(([label,fn],i)=>{
      const button=document.createElement('button')
      button.className=i?'minor':'primary'
      if(i) button.textContent=label
      else{
        button.innerHTML='<span></span><svg viewBox="0 0 32 24"><use href="#next"/></svg>'
        button.querySelector('span').textContent=label
      }
      button.onclick=fn
      $('panelButtons').append(button)
    })
    panel.showModal()
    panel.scrollTop=0
    $('panelButtons').firstElementChild.focus({preventScroll:true})
  }
  function switchGhost(){
    race.ghostEnabled=!race.ghostEnabled
    prefs.ghost=race.ghostEnabled
    prefs.saveGarage()
    toast('幽灵车已'+(race.ghostEnabled?'开启':'关闭'))
  }
  function records(){
    const {lap,time,points}=race.records
    show('records',course.title,'个人纪录',[
      ['最快单圈',lap?timeString(lap.time):'—'],
      ['最快完赛',time?timeString(time):'—'],
      ['最高技巧分',points||0],
    ],(lap?'青色幽灵车重现你的最快单圈，不参与碰撞和道具争抢。':'跑完第一圈后，下一圈就能和自己的幽灵车比赛。')+
      (prefs.persistent?'纪录保存在本机当前浏览器。':'浏览器未提供本地存储，纪录仅在本页有效。'),
      [['幽灵车',()=>{switchGhost();refresh()}],['返回',dismiss]],true)
    const btn=$('panelButtons').firstElementChild
    function refresh(){
      btn.querySelector('span').textContent='幽灵车  ·  '+(race.ghostEnabled?'开':'关')
      btn.setAttribute('aria-pressed',race.ghostEnabled)
    }
    refresh()
  }
  $('records').onclick=records
  function help(){
    const rows=mobile?
      [['左侧方向键','按住转向，滑到空隙回正'],['自动油门','松开刹车即加速'],['手动油门','按住屏幕右侧空白处加速'],['刹车 + 转向','超过 47 km/h 可漂移充能'],['氮气','按住加速']]:
      [['切换赛车或赛道','Q / E · Enter 确认'],['改装 / 选图','T / H'],['赛道视角 / 难度','V / 1、2、3'],['镜头 / 幽灵车','C / G'],['加速 / 刹车','W / S  ·  ↑ / ↓'],['向左 / 向右','A / D  ·  ← / →'],['漂移','Space + 转向'],['氮气加速','Shift'],['暂停 / 重新开始','Esc / R']]
    rows.unshift(['转台 / 放大查看',mobile?'拖动 / 双指缩放':'拖动 / 滚轮 · V'])
    rows.push(['倒车',mobile?'刹停后继续按住刹车':'刹停后继续按住 S 或 ↓'])
    rows.push(['使用攻击道具',mobile?'点道具图标':'F 或点击道具'],['背景音乐',mobile?'点音符键，暂停可调音量':'M · 暂停可调音量'])
    show('help','CONTROLS','驾驶操作',rows,
      '跑完 '+LAPS+' 圈，率先冲线获胜。道具先到先得，原地补充。右上角倒计时提示哪些道具预计能在你到达前补好。用氮气追赶，按道具键干扰前车。攻击道具可带一个，没目标时保留。碰撞时双方减速偏转，护盾只保护自己一次。',
      [['知道了',dismiss]],true)
    const legend=document.createElement('section')
    legend.className='legend'
    for(const k of Object.values(kinds)){
      const item=document.createElement('span')
      item.style.color=k.color
      const refill=k.respawn?k.respawn+' 秒补充':'常驻'
      item.innerHTML='<svg><use href="#'+k.icon+'"/></svg><b>'+k.name+'</b><em>'+k.description+' · '+refill+'</em>'
      legend.append(item)
    }
    $('content').append(legend)
    panel.scrollTop=0
  }
  function freezeRace(){
    previousMode=race.mode
    mode('paused')
    clear()
  }
  function pause(){
    if(!['race','countdown'].includes(race.mode))return
    freezeRace()
    show('paused',course.name+' · '+difficulties[race.difficulty].name,'比赛暂停',[
      ['当前排名',race.place+' / 6'],['比赛用时',timeString(race.time)],
    ],mobile?'':'弯道里按住漂移并转向可补充氮气。',[
      ['继续比赛',resume],['重新开始',start],['返回主界面',back]
    ],true)
  }
  function finish(){
    clear()
    mode('finish')
    const winner=race.place===1
    const times=race.laps.map((s,i)=>['第 '+(i+1)+' 圈',timeString(s)])
    show('finish',winner?'VICTORY':'FINISH',winner?'冠军！':'第 '+race.place+' 名',
      [['完赛用时',timeString(race.time)],...times,['最快单圈',timeString(race.records.lap?.time??Math.min(...race.laps))],
        ['技巧分',race.score.points],['漂移得分 / 完美过弯',race.score.drift+' / '+race.score.perfect+' 次']],
      [race.newBest?'最快完赛':'',race.newLap?'最快单圈':'',race.newScore?'最高技巧分':''].filter(Boolean).map(t=>'刷新'+t).join(' · '),
      [['再跑一次',start],['返回主界面',back]])
    ;[523,659,784,1047].forEach((f,i)=>sound.beep(f,i*.105,.45,.26))
  }
  function close(){
    if(dialogType==='fullscreen')closeFullscreenGuide()
    else if(['help','records','settings'].includes(dialogType))dismiss()
    else if(dialogType==='paused')resume()
    else if(dialogType==='finish')back()
  }
  $('mobilePrefs').onclick=()=>show('settings','DRIVING','驾驶设置',[], '',[['完成',dismiss]],true)
  $('start').onclick=start
  $('prevCar').onclick=()=>selectCar(-1)
  $('nextCar').onclick=()=>selectCar(1)
  // A pointer selection shouldn't turn the next Enter into another click.
  // Tab navigation still activates the focused button as usual.
  $('menu').addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(e.detail&&button===document.activeElement)button.blur()
  })
  $('pauseGame').onclick=pause
  $('useItem').onclick=()=>{useItem(race);$('useItem').blur()}
  $('help').onclick=help
  $('close').onclick=close
  panel.addEventListener('cancel',e=>{e.preventDefault();close()})
  const changeIcon=(id,icon,title)=>{
    $(id).querySelector('use').setAttribute('href','#'+icon)
    if(id==='full')$('full').querySelector('span').textContent=icon==='shrink'?'退出':'全屏'
    $(id).title=title
    $(id).setAttribute('aria-label',title)
  }
  let toastTimer
  function toast(text){
    $('modeToast').textContent=text
    $('modeToast').hidden=false
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>{$('modeToast').hidden=true},1300)
  }
  const waitingForAudio=()=>race.mode==='menu'&&sound.enabled&&sound.ctx?.state!=='running'
  function displayMusic(){
    const on=sound.musicLevel>0,waiting=on&&waitingForAudio()
    const label=waiting?'播放背景音乐':on?'关闭背景音乐':'开启背景音乐'
    changeIcon('music',on?'musicOn':'musicOff',label)
    $('music').title='TIDELINE · '+label+' (M)'
    $('music').setAttribute('aria-pressed',on&&!waiting)
  }
  sound.onStateChange=displayMusic
  function displaySettings(){
    const stable=settings.camera==='steady'
    race.stable=stable
    const camera=stable?'稳定镜头':'动态镜头'
    changeIcon('motion',stable?'steady':'dynamic',camera)
    $('motion').setAttribute('aria-pressed',stable)
    changeIcon('audio',sound.enabled?'sound':'silent',sound.enabled?'关闭声音':'开启声音')
    sound.musicLevel=settings.musicMuted?0:settings.musicVolume
    displayMusic()
    $('volume').value=sound.enabled?settings.volume:0
    $('volumeText').textContent=$('volume').value+'%'
    $('musicVolume').value=sound.musicLevel
    $('musicText').textContent=sound.musicLevel+'%'
    if(!mobile)return
    document.body.dataset.throttle=settings.throttle
    $('mobilePrefs').querySelector('span').textContent=settings.throttle==='auto'?'自动油门':'手动油门'
    for(const group of $('driveSettings').querySelectorAll('[data-pref]')){
      for(const b of group.querySelectorAll('button'))b.setAttribute('aria-pressed',settings[group.dataset.pref]===b.value)
    }
    scene.setQuality(settings.quality)
  }
  function save(){
    displaySettings()
    prefs.saveGarage()
  }
  sound.volume=settings.volume
  sound.enabled=!settings.muted&&settings.volume>0
  displaySettings()
  // The first menu interaction unlocks Web Audio. Let the two sound buttons
  // handle their own gestures, so pressing mute doesn't start the soundtrack.
  function unlockMenu(e){
    if(guard.blocked||race.mode!=='menu'||!sound.musicLevel||!sound.enabled)return
    if(e.target.closest?.('#music,#audio,#audioMix')||e.code==='KeyM')return
    if(e.metaKey||e.altKey||e.ctrlKey||e.repeat)return
    if(sound.ctx?.state!=='running')sound.start()
  }
  window.addEventListener('pointerup',unlockMenu)
  window.addEventListener('click',unlockMenu)
  window.addEventListener('keydown',unlockMenu)
  $('volume').oninput=()=>{
    settings.volume=Number($('volume').value)
    settings.muted=settings.volume===0
    sound.setVolume(settings.volume)
    displaySettings()
  }
  $('volume').onchange=()=>{prefs.saveGarage();sound.beep(740)}
  $('musicVolume').oninput=()=>{
    const level=Number($('musicVolume').value)
    if(level)settings.musicVolume=level
    settings.musicMuted=!level
    displaySettings()
    if(level&&race.mode==='menu')sound.start()
  }
  $('musicVolume').onchange=()=>prefs.saveGarage()
  $('music').onclick=()=>{
    settings.musicMuted=!!sound.musicLevel&&!waitingForAudio()
    if(!settings.musicMuted){
      settings.musicVolume=settings.musicVolume||55
      sound.start()
    }
    save()
    toast(settings.musicMuted?'背景音乐已关闭':sound.enabled?'♫  TIDELINE':'总音量已静音')
    $('music').blur()
  }
  if(mobile){
    $('help').querySelector('use').setAttribute('href','#info')
    $('driveSettings').addEventListener('click',e=>{
      const option=e.target.closest('button')
      if(!option)return
      settings[option.parentElement.dataset.pref]=option.value
      save()
    })
    bindTouch(pointers,refresh,active)
    // While another thumb steers, a secondary touch may never emit a click.
    for(const id of ['useItem','pauseGame']){
      $(id).addEventListener('pointerdown',e=>{
        if(e.pointerType!=='touch'||e.isPrimary||!active())return
        e.preventDefault()
        $(id).click()
      })
    }
  }
  $('motion').onclick=()=>{
    settings.camera=race.stable?'dynamic':'steady'
    save()
    $('motion').blur()
    toast(race.stable?'稳定镜头':'动态镜头')
  }
  $('audio').onclick=()=>{
    settings.muted=sound.enabled
    settings.volume=settings.volume||100
    sound.setVolume(settings.volume,settings.muted)
    if(sound.enabled)sound.beep(740)
    save()
    $('audio').blur()
  }
  function closeFullscreenGuide(){
    if(race.mode==='paused')resume()
    else dismiss()
  }
  function fullscreenGuide(){
    if(guard.blocked||panel.open)return
    if(mobile&&(navigator.standalone||matchMedia('(display-mode: standalone)').matches)){
      toast('已在独立窗口中运行')
      return
    }
    if(active())freezeRace()
    const rows=mobile?[
      ['第一步','打开浏览器的分享或菜单'],
      ['第二步','选择「添加到主屏幕」'],
      ['第三步','从主屏幕打开 RUSHLINE'],
    ]:[]
    const note=mobile?'浏览器未允许直接全屏。若有「作为网页 App 打开」选项，请开启它。iPhone 上也可以用 Safari 打开本页后再添加。':
      '浏览器未允许网页全屏，请使用浏览器菜单里的全屏命令。'
    show('fullscreen','FULLSCREEN','全屏游玩',rows,note,
      [[race.mode==='paused'?'继续比赛':'知道了',closeFullscreenGuide]],true)
  }
  bindFullscreen($('full'),mobile,changeIcon,fullscreenGuide)
  window.addEventListener('keydown',e=>{
    if(guard.blocked)return
    if(e.metaKey||e.ctrlKey||e.altKey)return
    const key=e.code
    if(panel.open){
      if(key==='KeyR' && !e.repeat && dialogType==='paused')start()
      return
    }
    if(key==='KeyM'){if(!e.repeat)$('music').click();return}
    if(shop.keyboard(e))return
    if(race.mode==='menu'&&tracks.keyboard(e))return
    if(key==='KeyF'&&race.mode==='race'){
      e.preventDefault()
      if(!e.repeat)useItem(race)
      return
    }
    if(key==='KeyG'){if(!e.repeat)switchGhost();return}
    if(key==='Escape'||key==='KeyP'){
      if(!e.repeat)pause()
      e.preventDefault()
      return
    }
    if(key==='KeyR' && race.mode!=='menu'){
      if(!e.repeat)start()
      return
    }
    if(key==='KeyC'){
      if(!e.repeat)$('motion').click()
      return
    }
    if(race.mode==='menu'){
      if(e.repeat)return
      if(key==='KeyT'){shop.open();return}
      if(key==='KeyE'||key==='KeyQ'){
        selectCar(key==='KeyE'?1:-1)
        if(document.activeElement instanceof HTMLButtonElement)$('confirmCar').focus({preventScroll:true})
        return
      }
      if(['Enter','Space'].includes(key)&&document.activeElement instanceof HTMLButtonElement)return
      if(!['Enter','KeyW','ArrowUp','Space'].includes(key))return
      e.preventDefault()
      if($('tracks').hidden){tracks.open();return}
      start()
    }
    if(keyMap[key]){
      e.preventDefault()
      keys.set(key,keyMap[key]);refresh()
    }
  })
  window.addEventListener('keyup',e=>{if(keys.delete(e.code))refresh()})
  function interrupt(){
    pause()
    clear()
    sound.suspend()
  }
  guard.interrupt=interrupt
  window.addEventListener('blur',interrupt)
  window.addEventListener('pagehide',interrupt)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()})
  return {finish}
}
