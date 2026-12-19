import {trackGap,sample,at} from './track.js'
import {kinds} from './features.js'
import {hitDriver} from './contact.js'

// A pursuit pulse follows race progress, so a lapped car cannot intercept it.
// The nearby wave instead uses physical distance either side of the timing line.
export function targets(race,source){
  const kind=source.item
  if(!kind)return []
  const range=kinds[kind].range
  const result=[]
  for(const car of race.drivers){
    if(car===source||car.finish)continue
    const gap=kind==='pulse'?car.d-source.d:trackGap(source.d,car.d)
    if(kind==='pulse'){
      if(gap>0&&gap<=range&&(!result.length||gap<result[0].gap))result[0]={car,gap}
    }else if(source.cut||car.cut){
      const pos=c=>at(sample(c.d,c.cut),c.x,c.lift)
      if(pos(source).distanceToSquared(pos(car))<=range*range)result.push({car,gap})
    }else if(Math.hypot(gap,car.x-source.x)<=range)result.push({car,gap})
  }
  return result
}

export function useItem(race,source=race.player){
  const kind=source.item
  if(race.mode!=='race'||source.finish||!kind||race.time<source.itemReady)return false
  const victims=targets(race,source)
  if(!victims.length){
    if(source===race.player)race.noTarget=race.time
    return false
  }
  const pulse=kind==='pulse'
  const action=source.action={kind,time:race.time,hits:0,blocked:0,target:victims[0].car.id}
  source.item=null
  for(const {car,gap} of victims){
    const hit=hitDriver(race,car,{
      kind,source:source.id,forward:gap>=0?-1.9:1.9,
      side:Math.sign(source.x-car.x)||(source.id<car.id?1:-1),
      force:pulse?.9:.72,loss:pulse?.29:.18,kick:pulse?4.3:8.4,yaw:pulse?.1:.125,
    })
    if(hit)action.hits++
    else action.blocked++
  }
  return true
}

export function useRivalItems(race){
  for(const b of race.bots){
    if(b.finish||!b.item||race.time<b.itemReady)continue
    if(!useItem(race,b))b.itemReady=race.time+.16
  }
}
