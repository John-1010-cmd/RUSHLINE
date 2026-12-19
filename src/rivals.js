import {clamp,sample,wrap,LENGTH,trackGap,sameRoad,routeScale,shortcuts} from './track.js'
import {cars,rivals} from './garage.js'
import {features,readyOnArrival,onPad,isAttack} from './features.js'
import {makePlayer} from './driving.js'
import {difficulties} from './difficulty.js'

export function grid(difficulty=0){
  const skill=Number.isInteger(difficulty)&&difficulties[difficulty]||difficulties[0]
  return rivals.map(({model},i)=>{
    const spec=cars[model],base=49+i*3.85
    return {
      ...makePlayer(spec),id:i+1,d:i*8+8,x:i%2?2.55:-2.55,
      skill,cruise:base+(spec.top-base)*skill.pace,side:i%2?1:-1,finish:0,
      nitro:.12+i*.026,
    }
  })
}

// Some opponents take the racing line, others gamble on a pickup. They cannot
// collect it remotely or reserve it before crossing the same trigger as the player.
function route(race,b,base){
  const d=wrap(b.d),lap=Math.floor(b.d/LENGTH)
  if(b.cut)return base
  // Commit before the fork, but leave the entry gate and actual time saving
  // to the same lane test and road geometry used for the player's car.
  for(const fork of shortcuts){
    if(d>=fork.start||d<fork.start-100)continue
    const take=(b.id+lap+(fork.side>0?0:2))%5<b.skill.cuts
    return take?fork.side*3.4:-fork.side*1.8
  }
  let aim=base,priority=0,passed=false
  for(const f of features){
    const gap=f.d-d
    if(gap>83)break
    if(gap< -f.length||!readyOnArrival(race,b,f,gap))continue
    if(f.kind!=='pad')passed=true
    const worth=f.kind==='pad'?1:isAttack(f.kind)?(b.item?0:.92):f.kind==='nitro'?1-b.nitro:
      f.kind==='shield'?(b.shield?0:.88):(b.gripTime>1?0:.85)
    const desire=worth-Math.abs(b.x-f.x)*.105
    if(desire>priority && (f.kind==='pad'||(Math.floor(f.d/79)+3*b.id+lap)%7<b.skill.pickups)){
      priority=desire
      aim=f.x
    }
  }
  // Drivers saving their line pass through the central gap in paired pickups.
  return passed && !priority ? clamp(base*.14,-.62,.62) : aim
}

function advance(b,dt){
  b.x=clamp(b.x+b.lat*dt,-6.35,6.35)
  b.kick*=Math.exp(-4.5*dt)
  b.roll*=Math.exp(-8*dt)
  b.pitch*=Math.exp(-9*dt)
  b.d+=b.speed*dt*(b.lift?Math.cos(b.heading):1)/routeScale(b.d,b.cut)
}

export function driveRivals(race,dt){
  const p=race.player
  for(const b of race.bots){
    if(b.finish)continue
    // A launch locks in the departure heading. No mid-air lane changes or
    // boost thrust, even if another driver or a pickup comes into range.
    if(b.lift){
      b.pad=b.boost=false
      b.speed=Math.max(0,b.speed-dt*1.2)
      b.lat=b.speed*Math.sin(b.heading)
      advance(b,dt)
      continue
    }
    const i=b.id-1
    const skill=b.skill
    const ahead=sample(b.d+31,b.cut)
    const corner=Math.max(Math.abs(ahead.k),Math.abs(sample(b.d+9,b.cut).k))
    const grip=b.gripTime>0
    const pad=b.pad=onPad(b)
    const limit=Math.sqrt((32+i*2.45)*skill.corner*(grip?1.46:1)/(corner+.0005))
    b.boost=!pad && b.nitro>0 && b.speed>29 && corner<.0065*skill.corner &&
      (!skill.pace||limit>b.speed+1)
    if(b.boost)b.nitro=Math.max(0,b.nitro-dt*.255/b.spec.boost)
    const bonus=pad?20:b.boost?18:0
    const target=Math.min(b.cruise+bonus+Math.sin(race.time*.65+i)*1.5,
      limit+(pad?12:0))
    const catchup=clamp((p.d-b.d)*.022,-4,3.5)
    const launch=b.spec.accel*(1-.68*b.speed/b.spec.top)*skill.launch
    const thrust=pad?27:b.boost?18*b.spec.boost:Math.max(7.4+.34*i,launch)
    const max=b.spec.top+bonus
    b.speed=b.speed>max?Math.max(max,b.speed-dt*13):
      clamp(b.speed+clamp((target+catchup-b.speed)*2,grip?-22:-17,thrust)*dt,0,max)
    let line=route(race,b,b.side*2.3+Math.sin(race.time*.68+i*7)*1.3+clamp(ahead.k*125,-2.05,2.05))
    for(const other of race.drivers){
      if(other===b||other.finish)continue
      const gap=trackGap(b.d,other.d)
      const passAt=13+skill.passes*clamp(b.speed-other.speed,0,24)
      if(gap<=-5.4||gap>=passAt||!sameRoad(b,other))continue
      if(Math.abs(gap)<5.4 && Math.abs(other.x-b.x)>1.5){
        // Stay on this side until fully clear. A pickup must not cause a bot
        // to steer straight back into a car it has just bounced away from.
        const clearance=b.spec.halfWidth+other.spec.halfWidth+.58
        line=b.x>other.x?Math.max(line,other.x+clearance):Math.min(line,other.x-clearance)
      }else if(gap>0 && Math.abs(other.x-b.x)<2.35){
        // Start a pass earlier at high closing speed. If the preferred side
        // is blocked by the barrier, pass on the inside.
        let side=b.x>other.x?1:-1
        if(skill.passes && side*other.x+2.5>5.2)side=-side
        line=other.x+side*3.3
      }
    }
    const steer=clamp((clamp(line,-5.2,5.2)-b.x)*(grip?2.3:1.68),grip?-5.7:-4,grip?5.7:4)*skill.agility
    const recovery=b.impact&&!b.impact.saved?clamp((race.time-b.impact.time)/.33,.18,1):1
    b.lat=steer*Math.min(b.speed/12,1)*recovery+b.kick
    b.heading=Math.atan2(b.lat,Math.max(15,b.speed))
    advance(b,dt)
  }
}
