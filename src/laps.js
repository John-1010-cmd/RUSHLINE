import {LENGTH,clamp,lerp,jumps,shortcuts} from './track.js'
import {cars} from './garage.js'
import {playerWheel} from './wheel-motion.js'
import {roadPose} from './junctions.js'

// Keep the four-value replay format on the original circuits. On the ridge,
// the ghost also records the road chosen, height and pitch at 10 Hz.
const hz=10,maxSamples=hz*60*20
const progressIndex=new WeakMap()
const sampleSize=()=>(jumps.length||shortcuts.length)?7:4
export function validLap(lap){
  if(!lap||!cars[lap.model]||!Number.isInteger(lap.model)||!Number.isFinite(lap.time)||lap.time<1)return false
  const a=lap.trace,stride=sampleSize()
  if(!Array.isArray(a)||a.length>maxSamples*stride||a.length<stride*2||a.length%stride||!a.every(Number.isFinite))return false
  if(Math.abs((a.length/stride-1)/hz-lap.time)>.101||a[0]!==0||Math.abs(a.at(-stride)-LENGTH)>.1)return false
  for(let i=0;i<a.length;i+=stride){
    // Reverse travel and reprojection across a fork can reduce the station.
    if(a[i]< -lap.time*12||a[i]>LENGTH+.1||Math.abs(a[i+1])>9||
      Math.abs(a[i+2])>Math.PI||Math.abs(a[i+3])>1)return false
    if(stride===7&&(![0,1].includes(a[i+4])||a[i+5]<0||a[i+5]>5||Math.abs(a[i+6])>1))return false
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
    quantize(p.heading,1000),quantize(playerWheel(p),1000))
  if(sampleSize()===7)race.trace.push(+p.cut,quantize(p.lift,100),quantize(p.tilt,1000))
}

export function recordStep(race,finished){
  const stride=sampleSize(),cap=maxSamples*stride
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
  const stride=sampleSize(),a=lap.trace,last=a.length/stride-1
  const index=Math.min(Math.floor(t*hz),last-1)
  const timeAt=i=>i===last?lap.time:i/hz
  const u=clamp((t-timeAt(index))/(timeAt(index+1)-timeAt(index)),0,1)
  const read=j=>lerp(a[index*stride+j],a[(index+1)*stride+j],u)
  // Compare first arrivals without flattening the actual reverse motion.
  let furthest=progressIndex.get(lap)
  if(!furthest){
    furthest=new Float64Array(last+1)
    for(let i=1;i<=last;i++)furthest[i]=Math.max(furthest[i-1],a[i*stride])
    progressIndex.set(lap,furthest)
  }
  let lo=0,hi=last
  while(hi-lo>1){
    const m=(lo+hi)>>1
    if(furthest[m]<d)lo=m
    else hi=m
  }
  const span=a[hi*stride]-a[lo*stride]
  const expected=d<=0?0:lerp(timeAt(lo),timeAt(hi),span>0?clamp((d-a[lo*stride])/span,0,1):0)
  const ghost={model:lap.model,d:read(0),x:read(1),heading:read(2),wheel:read(3),
    cut:stride===7&&read(4)>=.5,lift:stride===7?read(5):0,tilt:stride===7?read(6):0,
    delta:t-expected,finished:t>=lap.time}
  // The same point in an open fork has different offsets on the two roads.
  // Interpolate in one frame so a late change of line cannot snap the ghost.
  const i=index*stride,j=i+stride
  if(stride===7&&a[i+4]!==a[j+4]){
    const before=!!a[i+4]===ghost.cut
    const source=before?j:i,base=before?i:j,weight=before?u:1-u
    const pose=roadPose(a[source],a[source+1],!ghost.cut,ghost.cut)
    ghost.d=lerp(a[base],pose.d,weight)
    ghost.x=lerp(a[base+1],pose.x,weight)
    ghost.heading=lerp(a[base+2],a[source+2]+pose.angle,weight)
  }
  return ghost
}
