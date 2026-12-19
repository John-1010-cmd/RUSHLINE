import {course,courses,LENGTH,LAPS,shortcuts} from './track.js'
import {selectCourse} from './features.js'
import {routeMap} from './route-map.js'
import {difficulties} from './difficulty.js'
import {cars} from './garage.js'

const $=id=>document.getElementById(id)
// Camera offsets are lateral, height and forward in the road's local frame.
const scouting={
  coast:{
    story:'沿海岸线掠过灯塔，穿越山体隧道。跨海桥上全力冲刺，驶入风场前留意连续急弯。',
    shots:[
      ['灯塔海湾',47,[5,4,-9],[-7,1.4,13],52],
      ['滨海公路',392,[3,3,-10],[-2,1,17],56],
      ['山脊风场',3070,[-5,7,-16],[2,1.4,21],53],
    ],
  },
  night:{
    story:'穿过霓虹闪烁的高架，驶上雨中的斜拉桥。左右两条加速带错开分布，提前变线能连吃两段。',
    shots:[
      ['霓虹高架',47,[4,2.4,-13],[-1,3.2,13],56],
      ['跨江大桥',2300,[-4,5,-8],[2,3,17],58],
      ['港区弯道',4040,[4,3,-10],[-1,2,17],60],
    ],
  },
  ridge:{
    story:'连续弯道穿过赤岩峡谷。两条近道先右后左，主路补给更丰富。上飞坡前摆正车头，直线冲顶。',
    shots:[
      ['峡谷发车区',12,[4,3,-14],[-2,2,16],57],
      ['近道分岔',940,[19,53,-85],[14,0,45],55],
      ['飞坡',2690,[4,3,-14],[-1,3,16],53],
    ],
  },
}
const hints=['对手节奏平稳，适合熟悉路线','对手会提前变线，争抢道具','对手高速攻弯，抓住空隙超车']
const button=(parent,label,select)=>{
  const el=document.createElement('button')
  el.setAttribute('aria-label',label)
  el.onclick=e=>{select();if(e.detail)el.blur()}
  $(parent).append(el)
  return el
}
function thumbnail(points){
  const xs=points.map(v=>v[0]),zs=points.map(v=>v[2])
  const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z
  const scale=Math.min(78/w,70/h)
  const path=new Path2D()
  const canvas=document.createElement('canvas')
  canvas.width=192;canvas.height=160
  const c=canvas.getContext('2d')
  c.scale(2,2)
  const px=([a,,b])=>[48+(a-x-w/2)*scale,40+(b-z-h/2)*scale]
  const midpoint=i=>{
    const [a,b]=px(points[i]),[u,v]=px(points[(i+1)%points.length])
    return [(a+u)/2,(b+v)/2]
  }
  path.moveTo(...midpoint(points.length-1))
  points.forEach((p,i)=>{
    path.quadraticCurveTo(...px(p),...midpoint(i))
  })
  path.closePath()
  c.lineWidth=4;c.strokeStyle='#fff';c.stroke(path)
  return canvas
}
export function selection(race,scene,shop,prefs,updateHUD){
  let shot=0
  function showShot(index){
    const shots=scouting[course.id].shots
    shot=index%shots.length
    const [name,d,eye,aim,fov]=shots[shot]
    $('cameraShot').querySelector('span').textContent=name
    $('cameraShot').querySelector('b').textContent=(shot+1)+' / '+shots.length
    scene.preview({d,eye,aim,fov})
  }
  function difficulty(index){
    race.difficulty=prefs.difficulty=index
    levels.forEach((btn,i)=>btn.setAttribute('aria-pressed',i===index))
    $('difficultyTip').textContent=hints[index]
  }
  const levels=difficulties.map(({name},i)=>{
    const el=button('difficulty',name,()=>{difficulty(i);prefs.saveGarage()})
    el.textContent=name
    return el
  })
  difficulty(prefs.difficulty)
  function choose(track){
    if(track!==course){
      selectCourse(track.id)
      race.records=prefs.records
      race.reset()
      race.mode='menu'
      scene.changeCourse()
      updateHUD()
      const url=new URL(location.href)
      url.searchParams.set('track',course.id)
      try{history.replaceState(null,'',url)}catch{}
    }
    info()
    showShot(0)
  }
  const tracks=courses.map((track,i)=>{
    const el=button('courseList',track.name,()=>choose(track))
    el.dataset.track=track.id
    const label=document.createElement('span')
    label.innerHTML='<small>0'+(i+1)+' / '+track.title+'</small>'+track.name
    el.append(thumbnail(track.points),label)
    return el
  })
  function info(){
    document.body.dataset.course=course.id
    $('world').setAttribute('aria-label','RUSHLINE '+course.name+'赛道')
    $('courseName').textContent=course.name
    $('courseTitle').textContent=course.title
    $('courseStory').textContent=scouting[course.id].story
    $('length').textContent=(LENGTH/1000).toFixed(2)+' KM'
    $('routePlan').setAttribute('aria-label',course.name+'路线图')
    routeMap($('routePlan').getContext('2d'),true)
    $('routeKey').hidden=!shortcuts.length
    tracks.forEach((el,i)=>el.setAttribute('aria-pressed',courses[i]===course))
  }
  $('laps').textContent=LAPS
  $('totalLap').textContent='/ '+LAPS
  info()
  function open(){
    shop.resetView(true)
    $('backToCars').querySelector('span').textContent=cars[race.model].name
    $('menu').hidden=true
    $('tracks').hidden=false
    showShot(0)
  }
  function close(){
    $('tracks').hidden=true
    $('menu').hidden=false
    scene.preview(null)
  }
  $('confirmCar').onclick=open
  $('backToCars').onclick=close
  $('cameraShot').onclick=e=>{showShot(shot+1);if(e.detail)$('cameraShot').blur()}
  function keyboard(e){
    const key=e.code
    if($('tracks').hidden){
      if(key!=='KeyH')return false
      if(!e.repeat)open()
    }else if(key==='Escape')close()
    else if(key==='KeyV'){if(!e.repeat)showShot(shot+1)}
    else if(['ArrowLeft','ArrowRight','KeyQ','KeyE','KeyH'].includes(key)){
      const dir=key==='ArrowLeft'||key==='KeyQ'?-1:1
      if(!e.repeat)choose(courses[(courses.indexOf(course)+dir+tracks.length)%tracks.length])
    }else if(/^Digit[1-3]$/.test(key)){
      if(!e.repeat)levels[Number(key.at(-1))-1].click()
    }else return key==='KeyT'
    if(!$('tracks').hidden&&document.activeElement instanceof HTMLButtonElement)
      $('start').focus({preventScroll:true})
    e.preventDefault()
    return true
  }
  return {keyboard,open,close}
}
