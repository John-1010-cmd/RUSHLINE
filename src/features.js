import { LENGTH, wrap } from './track.js'

export const kinds={
  nitro:{name:'氮气站',color:'#1ce3ff',icon:'bolt',respawn:2,description:'补满氮气'},
  pad:{name:'加速带',color:'#ffab21',icon:'next',description:'只在带内加速'},
  shield:{name:'护盾',color:'#b78aff',icon:'shield',respawn:4,description:'挡一次碰撞或干扰'},
  grip:{name:'抓地胎',color:'#44eba0',icon:'tire',respawn:3,description:'强化过弯 9 秒'},
  pulse:{name:'干扰脉冲',color:'#ff6494',icon:'pulse',range:400,respawn:2,description:'前方 400 米内最近一车'},
  wave:{name:'震荡环',color:'#ffdf4c',icon:'wave',range:30,respawn:3,description:'周围 30 米内所有对手'},
}

export const isAttack=kind=>kind==='pulse'||kind==='wave'
const pair=(d,left='pulse')=>[[left,d,-2.95],[left==='pulse'?'wave':'pulse',d,2.95]]

// The same intervals drive the road meshes, map markings, approach cues and collision tests.
export const features=[
  ['nitro',132,2.9,16], ['shield',254,-2.85], ['grip',254,2.85],
  ...pair(375),
  ['pad',492,-2.25,61], ['nitro',689,-3.08,18],
  ['grip',871,-2.9], ['shield',871,2.9],
  ['pad',1006,1.5,72], ...pair(1179,'wave'), ['nitro',1270,3.02,18],
  ['shield',1413,-2.85], ['grip',1413,2.85],
  ['pad',1629,0,87], ...pair(1800), ['nitro',1904,-3.07,18],
  ['grip',1992,-2.8], ['shield',1992,2.8],
  ['pad',2154,2.55,79], ['nitro',2320,-3,17],
  ['shield',2465,-2.9], ['grip',2465,2.9], ...pair(2560,'wave'), ['pad',2655,-2.15,64],
  ['nitro',2812,3,18], ['grip',2916,-2.85], ['shield',2916,2.85],
  ['pad',3112,0,74], ['nitro',3260,-3,18], ...pair(3352),
  ['shield',3435,-2.9], ['grip',3435,2.9], ['pad',3570,2.35,88],
  ['nitro',3720,3,18], ['grip',3880,-2.9], ['shield',3880,2.9],
  ['pad',4045,-2.6,69], ['nitro',4167,3,17], ...pair(4249,'wave'),
  ['shield',4322,-2.85], ['grip',4322,2.85], ['pad',4450,0,72],
  ['nitro',4610,-3.06,16], ['grip',4744,-2.9], ['shield',4744,2.9],
  ['pad',4848,2.35,61], ['nitro',4946,3,16],
  ['shield',5052,-2.9], ['grip',5052,2.9], ...pair(5144), ['pad',LENGTH-83,0,69],
].map(([kind,d,x,length=2.6],index)=>({
  kind,d,x,length,index,
  halfWidth:kind==='pad'?(x===0?4.45:2.86):kind==='nitro'?2.47:1.75,
}))

export const corners=[
  197,-303,403,818,1044,-1295,1454,1553,-1863,-2050,2600,-2735,
  2990,-3250,3550,3700,3845,-3963,4205,4340,-4560,4800,-5007,-5080,5198,
].map(value=>({d:Math.abs(value),side:Math.sign(value),sharp:[2990,3845,4800,5007].includes(Math.abs(value))}))

// A strip is a road surface, sampled below the centre of each vehicle. There
// is no activation timer, owner, cooldown or carry-over to the next lane.
const pads=features.filter(f=>f.kind==='pad')
export function onPad(car){
  const lap=Math.floor(car.d/LENGTH)*LENGTH
  return pads.some(f=>car.d>=lap+f.d&&car.d<lap+f.d+f.length&&
    car.x>=f.x-f.halfWidth&&car.x<=f.x+f.halfWidth)
}

// A physical pickup has one race-clock deadline shared by all six cars and laps.
// Ignore rounding noise from accumulating 1/120 s physics steps.
export function refillIn(race,f){
  const seconds=race.readyAt[f.index]-race.time
  return f.kind!=='pad'&&seconds>1e-8?seconds:0
}
export const available=(race,f)=>refillIn(race,f)===0

// Let the player and the AI plan for an item that will be back by the time
// their nose gets there. Actual collection still requires a live pickup.
export function readyOnArrival(race,car,f,gap){
  return refillIn(race,f)*Math.max(1,car.speed)<=Math.max(0,gap-car.spec.halfLength)
}

export function upcoming(race){
  const p=race.player,distance=wrap(p.d)
  const candidates=[]
  for(const f of features){
    if(f.d-distance>Math.max(100,p.speed*2.6))break
    if(f.d>distance && readyOnArrival(race,p,f,f.d-distance)){
      if(candidates.length && candidates[0].d!==f.d)break
      candidates.push(f)
    }
  }
  return candidates
}
