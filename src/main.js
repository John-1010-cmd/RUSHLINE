import { createScene } from './scene.js'
import { Race } from './race.js'
import { course,courses,LENGTH,LAPS } from './track.js'
import { selectCourse } from './features.js'
import { controls } from './controls.js'
import { makeHUD, gearFor } from './hud.js'
import { Sound } from './audio.js'
import { profile } from './profile.js'
import { workshop } from './workshop.js'
import { landscapeGuard } from './landscape.js'
import { bindPageGestures } from './touch.js'
const $=id=>document.getElementById(id)
const mobile=matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints>0&&matchMedia('(max-width:1180px)').matches)
document.documentElement.classList.toggle('mobile',mobile)
if(mobile)bindPageGestures(document)
const guard=landscapeGuard()
let store
try{store=window.localStorage}catch{}
const savedCourse=new URLSearchParams(location.search).get('track')
selectCourse(savedCourse)
const prefs=profile(store)
const race=new Race(prefs.records,prefs.saveRecords)
race.model=prefs.model
race.ghostEnabled=prefs.ghost
const input={gas:false,brake:false,left:false,right:false,drift:false,boost:false}
async function run(){
  await Promise.all([document.fonts.load('italic 800 48px Display'),document.fonts.load('600 16px Label')])
  await guard.wait()
  const scene=createScene($('world'),mobile?prefs.settings.quality:null)
  let hud=makeHUD()
  const sound=new Sound()
  const shop=workshop(race,scene,prefs)
  const ui=controls(race,input,sound,shop,prefs,{mobile,scene,guard})
  function courseInfo(){
    document.body.dataset.course=course.id
    $('courseName').textContent=course.name
    $('courseTitle').textContent=course.title
    $('world').setAttribute('aria-label','RUSHLINE '+course.name+'赛道')
    $('switchTrack').title='切换到'+courses.find(c=>c!==course).name+' (H)'
    $('length').textContent=(LENGTH/1000).toFixed(2)+' KM'
  }
  function switchTrack(){
    if(race.mode!=='menu'||guard.blocked||$('panel').open||scene.view.tuning||scene.view.expanded)return
    $('switchTrack').blur()
    selectCourse(courses.find(c=>c!==course).id)
    race.records=prefs.records
    race.reset()
    race.mode='menu'
    scene.changeCourse()
    hud=makeHUD()
    courseInfo()
    const url=new URL(location.href)
    url.searchParams.set('track',course.id)
    try{history.replaceState(null,'',url)}catch{}
  }
  courseInfo()
  $('switchTrack').onclick=switchTrack
  $('laps').textContent=LAPS
  $('totalLap').textContent='/ '+LAPS
  $('menu').hidden=false
  $('actions').hidden=false
  $('splash').hidden=true
  let then=performance.now(), accumulated=0
  const step=1/120
  function frame(now) {
    if(guard.blocked||document.hidden){
      then=now
      accumulated=0
      requestAnimationFrame(frame)
      return
    }
    const interval=race.mode==='menu'?30:mobile?1000/scene.fps-1:0
    if(now-then<interval){
      requestAnimationFrame(frame)
      return
    }
    const dt=Math.max(0,Math.min(.25,(now-then)/1000))
    then=now
    const count=race.mode==='countdown'?Math.ceil(race.count):0
    if(race.mode==='countdown'||race.mode==='race'){
      accumulated+=dt
      while(accumulated>=step){
        race.step(step,input)
        accumulated-=step
      }
      if(race.mode==='finish')ui.finish()
      if(count>0 && Math.ceil(race.count)<count){
        if(race.mode==='race'){
          document.body.dataset.mode='race'
          sound.beep(987,0,.45)
        }
        else sound.beep(495,0,.18)
      }
    }else accumulated=0
    sound.update(race,input,gearFor(race.player.speed))
    if(race.mode!=='menu'&&race.mode!=='paused')hud(race,input)
    scene.draw(race,input,dt)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
run().catch(e=>{
  console.error(e)
  document.querySelector('#splash span').textContent='无法加载 3D 赛道，请使用支持 WebGL 2 的 Chrome 或 Edge 并启用硬件加速。'
})
