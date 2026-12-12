import {cars,colors} from './garage.js'
import {validLap} from './laps.js'
import {qualityLevels} from './quality.js'

const garageKey='rushline:garage:1'
const trackKey='rushline:azure-coast:5315:1'
const read=(store,key)=>{
  try{return JSON.parse(store?.getItem(key))||{}}catch{return {}}
}
const validLevel=(n,fallback)=>Number.isInteger(n)&&n>=0&&n<=100?n:fallback
function preferences(saved={}){
  return {
    throttle:saved?.throttle==='manual'?'manual':'auto',
    quality:Object.keys(qualityLevels).includes(saved?.quality)?saved.quality:'balanced',
    camera:saved?.camera==='dynamic'?'dynamic':'steady',
    volume:validLevel(saved?.volume,100),
    muted:saved?.muted===true,
    musicVolume:validLevel(saved?.musicVolume,55),
    musicMuted:saved?.musicMuted===true,
  }
}
export const stock=spec=>({color:spec.color,wing:0,wheel:0,wrap:0,setup:0})

export function profile(store){
  const saved=read(store,garageKey),raw=read(store,trackKey)
  const garage=cars.map((car,i)=>{
    const value=stock(car),edit=saved.garage?.[i]
    if(colors.some(([,color])=>color===edit?.color))value.color=edit.color
    for(const k of ['wing','wheel','wrap','setup'])if([0,1,2].includes(edit?.[k]))value[k]=edit[k]
    return value
  })
  const records={}
  if(validLap(raw.lap))records.lap=raw.lap
  if(Number.isFinite(raw.time)&&raw.time>0)records.time=raw.time
  if(Number.isSafeInteger(raw.points)&&raw.points>=0)records.points=raw.points
  const settings=preferences(saved.settings)
  const profile={
    settings,
    garage,records,persistent:!!store,ghost:saved.ghost!==false,
    model:Number.isInteger(saved.model)&&cars[saved.model]?saved.model:0,
    saveGarage(){write(garageKey,{garage,model:profile.model,ghost:profile.ghost,settings})},
    saveRecords(){write(trackKey,records)},
  }
  function write(key,value){
    try{store?.setItem(key,JSON.stringify(value))}catch{profile.persistent=false}
  }
  return profile
}
