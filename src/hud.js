import {sample, timeString, LENGTH, LAPS, wrap} from './track.js'
import {features, kinds, upcoming, available, isAttack, refillIn} from './features.js'
import {targets} from './items.js'
const $=id=>document.getElementById(id)
const write=(id,s)=>{const el=$(id);if(el.textContent!==String(s))el.textContent=s}
export function gearFor(speed){
  return 1+[13,24,36,49,62].filter(n=>speed>=n).length
}
export function makeHUD(){
  const canvas=$('map'), c=canvas.getContext('2d')
  const route=new Path2D()
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  for(let d=0;d<LENGTH;d+=10){
    const {x,z}=sample(d)
    left=Math.min(left,x);right=Math.max(right,x)
    top=Math.min(top,z);bottom=Math.max(bottom,z)
  }
  const scale=Math.min(488/(right-left),366/(bottom-top))
  const coords=q=>[270+(q.x-(left+right)/2)*scale,210+(q.z-(top+bottom)/2)*scale]
  for(let d=0;d<LENGTH;d+=5)route.lineTo(...coords(sample(d)))
  route.closePath()
  const base=document.createElement('canvas')
  base.width=canvas.width;base.height=canvas.height
  const ctx=base.getContext('2d')
  ctx.lineCap=ctx.lineJoin='round'
  ctx.strokeStyle='#0a192bb8';ctx.lineWidth=22;ctx.stroke(route)
  ctx.strokeStyle='#ffffffdc';ctx.lineWidth=9;ctx.stroke(route)
  for(const f of features){
    if(f.kind==='pad'){
      ctx.strokeStyle=kinds.pad.color;ctx.lineWidth=11
      ctx.beginPath()
      for(let j=0;j<=f.length;j+=3)ctx.lineTo(...coords(sample(f.d+j)))
      ctx.stroke()
    }

  }
  ctx.save()
  ctx.translate(...coords(sample(0)))
  for(let x=-2;x<2;x++)for(let y=-1;y<1;y++){
    ctx.fillStyle=(x+y)%2?'#111e2f':'#fff';ctx.fillRect(x*8,y*8,8,8)
  }
  ctx.restore()
  function map(race,locked) {
    c.clearRect(0,0,540,420);c.drawImage(base,0,0)
    for(const f of features){
      if(f.kind!=='nitro'||!available(race,f))continue
      c.fillStyle=kinds.nitro.color;c.strokeStyle='#06445c';c.lineWidth=4
      c.beginPath();c.arc(...coords(sample(f.d)),8,0,Math.PI*2);c.fill();c.stroke()
    }
    if(race.ghostEnabled&&race.ghost&&!race.ghost.finished){
      c.strokeStyle='#6ffaff';c.lineWidth=6
      c.beginPath();c.arc(...coords(sample(race.ghost.d)),16,0,Math.PI*2);c.stroke()
    }
    for(const b of race.bots){
      const xy=coords(sample(b.d))
      c.fillStyle='#f8fbff';c.strokeStyle='#132034';c.lineWidth=4
      c.beginPath();c.arc(...xy,9,0,Math.PI*2);c.fill();c.stroke()
    }
    // Long-range targets can be behind a bend or outside the camera view.
    const action=race.player.action
    const recent=action?.kind==='pulse'&&race.time-action.time<1
    const target=locked||(recent&&race.drivers[action.target])
    if(target&&!target.finish){
      const xy=coords(sample(target.d))
      const tint=(!locked&&action.blocked?kinds.shield:kinds.pulse).color
      c.beginPath();c.arc(...xy,17,0,Math.PI*2)
      c.strokeStyle='#0a172c';c.lineWidth=10;c.stroke()
      c.strokeStyle=tint;c.lineWidth=6;c.stroke()
      c.beginPath();c.arc(...xy,8,0,Math.PI*2)
      c.fillStyle=locked?'#fff':tint;c.fill()
    }
    const q=sample(race.player.d)
    c.save()
    c.translate(...coords(q));c.rotate(-q.yaw+race.player.heading)
    c.fillStyle='#ff552a';c.strokeStyle='#fff';c.lineWidth=4.5;c.lineJoin='round'
    c.beginPath();c.moveTo(0,-23);c.lineTo(15,16);c.lineTo(0,10);c.lineTo(-15,16);c.closePath()
    c.stroke();c.fill();c.restore()
  }
  let lastBar=-1,previous
  function routeHint(race){
    const candidates=upcoming(race),first=candidates[0]
    const dist=first?first.d-wrap(race.player.d):0
    $('approach').hidden=!first||dist<5||race.mode!=='race'||race.time<.8
    if(!first)return
    const key=candidates.map(f=>f.index).join('-')
    if(previous!==key){
      previous=key
      const slots=candidates.map(f=>{
        const k=kinds[f.kind]
        const side=f.x===0?'中':f.x>0?'右':'左'
        return '<span style="color:'+k.color+'"><svg><use href="#'+k.icon+'"/></svg>'+side+'<em> · '+k.name+'</em>'+
          '<small hidden><svg><use href="#refill"/></svg><b></b></small></span>'
      })
      $('choices').innerHTML=slots.join('')
    }
    candidates.forEach((f,i)=>{
      const clock=$('choices').children[i].lastElementChild
      const wait=refillIn(race,f)
      clock.hidden=!wait
      if(!wait)return
      const label=(Math.ceil(wait*10)/10).toFixed(1)+'s'
      if(clock.lastElementChild.textContent!==label)clock.lastElementChild.textContent=label
    })
    write('meters',Math.ceil(dist/5)*5+' m')
  }
  const itemButton=$('useItem')
  function inventory(race,p){
    itemButton.hidden=!p.item||race.mode!=='race'
    if(itemButton.hidden)return
    const item=kinds[p.item]
    if(itemButton.dataset.kind!==p.item){
      itemButton.dataset.kind=p.item
      itemButton.style.setProperty('--item',item.color)
      itemButton.querySelector('use').setAttribute('href','#'+item.icon)
      itemButton.title='使用'+item.name+' · '+item.description
      write('itemName',item.name)
    }
    const list=targets(race,p)
    itemButton.classList.toggle('ready',!!list.length)
    const info=list.length?(p.item==='pulse'?'前车 '+Math.ceil(list[0].gap)+' m':'范围内 '+list.length+' 辆'):
      (p.item==='pulse'?'前方':'周围')+item.range+' m 无目标'
    write('targetInfo',info)
    if(p.item==='pulse')return list[0]?.car
  }
  return function update(race,input){
    const p=race.player
    const lap=Math.min(LAPS,race.laps.length+1)
    const skill=race.score,award=skill.award
    write('points',skill.points)
    const sliding=skill.pending>0
    let combo=sliding?'漂移 ×'+skill.multiplier+'   +'+Math.floor(skill.pending):''
    if(!combo&&award&&race.time-award.time<1.28){
      combo=award.kind==='lost'?'连击中断':(award.kind==='perfect'?'完美过弯':'漂移得分')+'  +'+award.points
    }
    write('chain',combo)
    const ghost=race.ghost
    $('gap').hidden=!race.ghostEnabled||!ghost||race.time-race.lapStart<.4
    if(!$('gap').hidden){
      write('gap','幽灵车  '+(ghost.delta>=0?'+':'−')+Math.abs(ghost.delta).toFixed(2)+' s')
      $('gap').classList.toggle('ahead',ghost.delta<0)
    }
    write('place',race.place)
    write('lap',lap)
    write('timer',timeString(race.time))
    write('lapTime',race.laps.length?'上圈  '+timeString(race.laps[0]):'')
    write('gear',gearFor(p.speed))
    write('speed',Math.round(p.speed*3.6))
    const bar=Math.round(p.nitro*1000)/10
    if(bar!==lastBar){
      $('fuel').style.transform='scaleX('+bar/100+')'
      lastBar=bar
    }
    let count=''
    if(race.mode==='countdown')count=String(Math.ceil(race.count))
    else if(race.mode==='race' && race.time<.77)count='GO!'
    if($('countdown').textContent!==count){
      write('countdown',count)
      if(count)$('countdown').animate([{opacity:.05,transform:'scale(1.27)'},{opacity:1,transform:'scale(1)',offset:.3},{opacity:1}],{duration:410})
    }
    const hit=race.impact,prize=race.pickup
    const age=hit?race.time-hit.time:Infinity
    const impulse=$('impact')
    impulse.hidden=race.mode!=='race'||age>.39
    if(!impulse.hidden){
      impulse.style.opacity=(1-age/.4)*(.28+.64*hit.power)
      impulse.style.setProperty('--impact-color',hit.saved?'#a16efccc':isAttack(hit.kind)?kinds[hit.kind].color+'ad':'#ff551daa')
      impulse.dataset.edge=hit.kind==='front'?'top':hit.kind==='back'?'bottom':hit.side>0?'right':'left'
    }
    $('armor').hidden=!p.shield
    $('traction').hidden=p.gripTime<=0
    write('gripLeft','抓地 '+Math.ceil(p.gripTime)+'s')
    const pad=p.pad&&!input.brake
    routeHint(race)
    const locked=inventory(race,p)
    const action=p.action
    let note='',tint='#fff'
    if(age<.69 && hit.saved){note='护盾抵挡';tint='#ddbaff'}
    else if(age<.95 && isAttack(hit.kind)){
      note='被'+kinds[hit.kind].name+'击中'
      tint=kinds[hit.kind].color
    }
    else if(age<.58 && hit.power>.4){
      note={wall:'撞上护栏',front:'追尾',back:'后方撞击',side:'侧面碰撞'}[hit.kind]
      tint='#ffb48b'
    }
    else if(action && race.time-action.time<1.05){
      note=action.hits?'命中 '+action.hits+' 辆':'对方护盾抵挡'
      if(action.hits&&action.blocked)note+=' · 护盾抵挡 '+action.blocked+' 辆'
      tint=kinds[action.kind].color
    }
    else if(p.item && race.time-race.noTarget<.9)note='暂无目标 · 道具已保留'
    else if(race.laps.length && race.time-race.lapStart<2.2)note='最后一圈'
    else if(prize && race.time-prize.time<1.05){
      note=isAttack(prize.kind)?kinds[prize.kind].name+'就绪':{nitro:'氮气已补满',shield:'护盾就绪',grip:'抓地力增强'}[prize.kind]
      tint=kinds[prize.kind].color
    }
    else if(pad){note='加速带';tint='#ffbf44'}
    else if(p.boost)note='氮气加速'
    else if(p.drift)note='漂移充能'
    else if(race.time>1.7 && p.speed<.32&&!input.brake&&!input.gas)note=document.body.dataset.throttle?'按住屏幕右侧空白处加速':'按住 W 或 ↑ 加速'
    // A frozen collision or pickup notice must not cover the resume countdown.
    write('notice',count?'':note)
    $('notice').style.color=tint
    $('hud').classList.toggle('boosting',race.mode==='race'&&(p.boost||pad))
    $('hud').classList.toggle('steady',race.stable)
    $('hud').classList.toggle('on-pad',pad)
    map(race,locked)
  }
}
