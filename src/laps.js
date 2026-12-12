import {LENGTH,clamp,lerp} from './track.js'
import {cars} from './garage.js'

// Four values per sample, in deciseconds, with millisecond-accurate finish time.
// Only completed laps are retained. The replay never joins the physical grid.
const hz=10,stride=4,cap=hz*60*20*stride
export function validLap(lap){
  if(!lap||!cars[lap.model]||!Number.isInteger(lap.model)||!Number.isFinite(lap.time)||lap.time<1)return false
  const a=lap.trace
  if(!Array.isArray(a)||a.length>cap||a.length<8||a.length%stride||!a.every(Number.isFinite))return false
  if(Math.abs((a.length/stride-1)/hz-lap.time)>.101||a[0]!==0||Math.abs(a.at(-stride)-LENGTH)>.1)return false
  for(let i=0;i<a.length;i+=stride){
    if((i>0&&a[i]<a[i-stride])||Math.abs(a[i+1])>9||Math.abs(a[i+2])>1||Math.abs(a[i+3])>1)return false
  }
  return true
}

export function beginLap(race){
  race.trace=[]
  race.reference=race.records.lap
  race.ghost=null
  capture(race,0)
}
// JSON has no negative zero. Normalize at capture to keep stored and live traces identical.
const quantize=(value,scale)=>Math.round(value*scale)/scale+0
function capture(race,d){
  const p=race.player
  race.trace.push(quantize(d,100),quantize(p.x,100),
    quantize(p.heading,1000),quantize(p.wheel,1000))
}

export function recordStep(race,finished){
  const elapsed=race.time-race.lapStart
  const d=race.player.d-race.laps.length*LENGTH
  if(race.trace.length<cap && (finished||elapsed*hz+1e-5>=race.trace.length/stride))
    capture(race,finished?LENGTH:d)
  race.ghost=race.ghostEnabled&&race.reference?playback(race.reference,elapsed,d):null
  if(finished && (!race.records.lap || elapsed<race.records.lap.time) && race.trace.length<cap){
    race.records.lap={time:elapsed,trace:race.trace,model:race.model}
    race.newLap=true
    race.saveRecords(race.records)
  }
}

export function playback(lap,t,d){
  const a=lap.trace,last=a.length/stride-1
  const index=Math.min(Math.floor(t*hz),last-1)
  const timeAt=i=>i===last?lap.time:i/hz
  const u=clamp((t-timeAt(index))/(timeAt(index+1)-timeAt(index)),0,1)
  const read=j=>lerp(a[index*stride+j],a[(index+1)*stride+j],u)
  let lo=0,hi=last
  while(hi-lo>1){
    const m=(lo+hi)>>1
    if(a[m*stride]<d)lo=m
    else hi=m
  }
  const span=a[hi*stride]-a[lo*stride]
  const expected=lerp(timeAt(lo),timeAt(hi),span>0?clamp((d-a[lo*stride])/span,0,1):0)
  return {model:lap.model,d:read(0),x:read(1),heading:read(2),wheel:read(3),
    delta:t-expected,finished:t>=lap.time}
}
