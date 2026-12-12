import {clamp,sample,wrap,LENGTH,trackGap} from './track.js'
import {cars,rivals} from './garage.js'
import {features,readyOnArrival,onPad,isAttack} from './features.js'
import {makePlayer} from './driving.js'

export function grid(){
  return rivals.map(({model},i)=>({
    ...makePlayer(cars[model]),id:i+1,d:i*8+8,x:i%2?2.55:-2.55,
    cruise:49+i*3.85,side:i%2?1:-1,finish:0,
    nitro:.12+i*.026,
  }))
}

// Some opponents take the racing line, others gamble on a pickup. They cannot
// collect it remotely or reserve it before crossing the same trigger as the player.
function route(race,b,base){
  const d=wrap(b.d),lap=Math.floor(b.d/LENGTH)
  let aim=base,priority=0,passed=false
  for(const f of features){
    const gap=f.d-d
    if(gap>83)break
    if(gap< -f.length||!readyOnArrival(race,b,f,gap))continue
    if(f.kind!=='pad')passed=true
    const worth=f.kind==='pad'?1:isAttack(f.kind)?(b.item?0:.92):f.kind==='nitro'?1-b.nitro:
      f.kind==='shield'?(b.shield?0:.88):(b.gripTime>1?0:.85)
    const desire=worth-Math.abs(b.x-f.x)*.105
    if(desire>priority && (f.kind==='pad'||(Math.floor(f.d/79)+3*b.id+lap)%7<2)){
      priority=desire
      aim=f.x
    }
  }
  // Drivers saving their line pass through the central gap in paired pickups.
  return passed && !priority ? clamp(base*.14,-.62,.62) : aim
}

export function driveRivals(race,dt){
  const p=race.player
  for(const b of race.bots){
    if(b.finish)continue
    const i=b.id-1
    const ahead=sample(b.d+31)
    const corner=Math.max(Math.abs(ahead.k),Math.abs(sample(b.d+9).k))
    const grip=b.gripTime>0
    const pad=b.pad=onPad(b)
    b.boost=!pad && b.nitro>0 && b.speed>29 && corner<.0065
    if(b.boost)b.nitro=Math.max(0,b.nitro-dt*.255/b.spec.boost)
    const bonus=pad?20:b.boost?18:0
    const target=Math.min(b.cruise+bonus+Math.sin(race.time*.65+i)*1.5,
      Math.sqrt((32+i*2.45)*(grip?1.46:1)/(corner+.0005))+(pad?12:0))
    const catchup=clamp((p.d-b.d)*.022,-4,3.5)
    const thrust=pad?27:b.boost?18*b.spec.boost:7.4+.34*i
    const max=b.spec.top+bonus
    b.speed=b.speed>max?Math.max(max,b.speed-dt*13):
      clamp(b.speed+clamp((target+catchup-b.speed)*2,grip?-22:-17,thrust)*dt,0,max)
    let line=route(race,b,b.side*2.3+Math.sin(race.time*.68+i*7)*1.3+clamp(ahead.k*125,-2.05,2.05))
    for(const other of race.drivers){
      if(other===b||other.finish)continue
      const gap=trackGap(b.d,other.d)
      if(Math.abs(gap)<5.4 && Math.abs(other.x-b.x)>1.5){
        // Stay on this side until fully clear. A pickup must not cause a bot
        // to steer straight back into a car it has just bounced away from.
        const clearance=b.spec.halfWidth+other.spec.halfWidth+.58
        line=b.x>other.x?Math.max(line,other.x+clearance):Math.min(line,other.x-clearance)
      }else if(gap>0 && gap<13 && Math.abs(other.x-b.x)<2.35){
        line=other.x+(b.x>other.x?3.3:-3.3)
      }
    }
    const steer=clamp((clamp(line,-5.2,5.2)-b.x)*(grip?2.3:1.68),grip?-5.7:-4,grip?5.7:4)
    const recovery=b.impact&&!b.impact.saved?clamp((race.time-b.impact.time)/.33,.18,1):1
    b.lat=steer*Math.min(b.speed/12,1)*recovery+b.kick
    b.x=clamp(b.x+b.lat*dt,-6.35,6.35)
    b.heading=Math.atan2(b.lat,Math.max(15,b.speed))
    b.kick*=Math.exp(-4.5*dt)
    b.roll*=Math.exp(-8*dt)
    b.pitch*=Math.exp(-9*dt)
    b.d+=b.speed*dt
  }
}
