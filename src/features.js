import { LENGTH, wrap, course, setRoute, sample, shortcuts } from './track.js'
import {junction} from './junctions.js'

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
const coast=[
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
]
const highway=[
  ['nitro',125,-3,18],...pair(268),['shield',361,-3],['grip',361,3],
  ['pad',552,-2.3,105],['nitro',802,3,18],...pair(946,'wave'),
  ['shield',1090,3],['grip',1090,-3],['pad',1250,2.3,78],...pair(1478),
  ['nitro',1660,-3,18],['shield',1820,-3],['grip',1820,3],
  ['pad',1980,0,112],...pair(2180,'wave'),['nitro',2310,3,20],
  ['pad',2440,-2.4,158],...pair(2690),['pad',2810,2.4,128],
  ['grip',3060,-3],['shield',3060,3],['nitro',3270,3,18],...pair(3444),
  ['pad',3610,-2.3,104],['grip',3800,3],['shield',3800,-3],
  ...pair(3965,'wave'),['nitro',4120,-3,18],['pad',4270,2.3,93],
  ['shield',4450,-3],['grip',4450,3],...pair(4660),['nitro',4790,3,18],
  ['pad',4940,0,82],...pair(5175,'wave'),['grip',5350,3],['shield',5350,-3],
  ['nitro',5550,-3,18],...pair(5690),['grip',5860,-3],['shield',5860,3],
  ['pad',6070,0,105],
]
// Keep the shared junctions and the two landing zones clear. The long line
// offers extra nitro and acceleration in exchange for the extra distance.
const canyon=[
  ['nitro',95,3,16],['grip',218,-3],['shield',218,3],...pair(373),
  ['pad',457,0,48],['shield',688,-3],['grip',688,3],...pair(845,'wave'),
  ['nitro',1096,-3,17],...pair(1210),['pad',1341,0,68],
  ['grip',1480,-3],['shield',1480,3],['pad',1655,0,65],
  ['shield',1920,-3],['grip',1920,3],...pair(2060,'wave'),['nitro',2230,3,16],
  ['pad',2430,1.7,52],['grip',2540,-3],['shield',2540,3],
  ...pair(2740),['nitro',2915,3,16],['pad',3118,0,60],
  ['shield',3414,-3],['grip',3414,3],...pair(3550,'wave'),['nitro',3676,-3,17],
  ['grip',3812,-3],['shield',3812,3],['pad',3973,-1.6,51],
  ...pair(4202),['nitro',4366,3,16],['grip',4510,-3],['shield',4510,3],
  ['pad',4770,0,90],['nitro',4958,-3,16],...pair(5130,'wave'),
  ['pad',5240,0,72],['shield',5429,-3],['grip',5429,3],
  ['nitro',5787,-3,16],...pair(5930),['pad',6058,1.7,54],
  ['grip',6240,-3],['shield',6240,3],...pair(6477,'wave'),['nitro',6611,3,16],
  ['shield',6790,-3],['grip',6790,3],...pair(7025),['pad',7215,0,61],
  ['nitro',7515,3,16],['shield',7660,-3],['grip',7660,3],...pair(7900,'wave'),
  ['grip',8050,-3],['shield',8050,3],['pad',8140,0,57],
]
const canyonApexes=[166,282,448,552,615,792,909,967,1027,1169,1288,1615,1799,1855,2117,
  2368,2629,2993,3574,3918,4093,4150,4299,4626,4915,5050,5386,5606,5736,6000,6352,6415,
  6670,6920,7058,7791,7982,8310]
const layout=rows=>rows.map(([kind,d,x,length=2.6],index)=>({
  kind,d,x:course.id==='ridge'?x*.78:x,length,index,
  halfWidth:course.id==='ridge'?(kind==='pad'?(x===0?3.82:2.32):kind==='nitro'?2.06:1.52):
    kind==='pad'?(x===0?4.45:2.86):kind==='nitro'?2.47:1.75,
}))

const coastCorners=[
  197,-303,403,818,1044,-1295,1454,1553,-1863,-2050,2600,-2735,
  2990,-3250,3550,3700,3845,-3963,4205,4340,-4560,4800,-5007,-5080,5198,
].map(value=>({d:Math.abs(value),side:Math.sign(value),sharp:[2990,3845,4800,5007].includes(Math.abs(value))}))

// A strip is a road surface, sampled below the centre of each vehicle. There
// is no activation timer, owner, cooldown or carry-over to the next lane.
export let features,corners
let pads
// Switch only in the showroom, before resetting the race and rebuilding the HUD.
export function selectCourse(id){
  setRoute(id)
  const wet=course.id==='night',ridge=course.id==='ridge'
  features=layout(ridge?canyon:wet?highway:coast)
  corners=wet||ridge?(ridge?canyonApexes:[
    427,675,915,1180,1370,1516,1774,1978,3224,3420,3715,3900,
    4060,4190,4350,4518,4690,5110,5310,5505,5650,5785,5915,6050,
  ]).map(d=>{
    const k=sample(d).k
    return {d,side:Math.sign(k),sharp:Math.abs(k)>.007}
  }):coastCorners
  pads=features.filter(f=>f.kind==='pad')
}
selectCourse('coast')
export function onPad(car){
  if(car.cut||car.lift>0||car.speed<0||car.d<0)return false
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
  if(p.d<0||p.speed<0)return candidates
  for(const f of features){
    if(f.d<=distance)continue
    if(f.d-distance>Math.max(100,p.speed*2.6))break
    // A main-road pickup is not a turn instruction. Wait until the player
    // has passed the divider before suggesting a lane on that road.
    const fork=shortcuts.find(s=>f.d>=s.start&&f.d<s.end)
    if(fork&&(p.cut||distance<fork.start||junction(distance)?.split))continue
    if(!p.claimed?.has(Math.floor(p.d/LENGTH)*LENGTH+f.d) && readyOnArrival(race,p,f,f.d-distance)){
      if(candidates.length && candidates[0].d!==f.d)break
      candidates.push(f)
    }
  }
  return candidates
}
