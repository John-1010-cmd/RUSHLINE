import { CatmullRomCurve3, Vector3 } from 'three'

// The racing line is parametrised in metres. Positive offsets are to the driver's right.
const controls = [
  [0,14,0],[2,14,-91],[48,16,-173],[142,23,-219],
  [211,24,-313],[306,19,-337],[416,11,-269],[489,9,-265],
  [586,11,-324],[678,15,-291],[718,23,-177],[645,27,-63],
  [665,25,34],[779,18,138],[766,13,236],[628,10,274],
  [493,9,236],[407,9,274],
  // From the bridge, climb around the southern peninsula, cross the wind farm
  // and descend along the bluff to rejoin the original spectator hairpin.
  [356,13,370],[405,19,461],[557,29,506],[720,41,469],
  [832,53,520],[862,57,635],[967,53,713],[1041,42,812],
  [978,31,910],[830,24,933],[710,21,1013],[582,17,1089],
  [442,14,1084],[354,11,982],[376,13,856],[298,19,790],
  [161,28,802],[87,35,718],[113,34,631],[229,27,554],[241,22,485],[197,20,429],
  [116,23,371],[120,20,277],[185,16,192],[161,14,128],[36,14,93],
]
// R7 climbs from the financial district to a long viaduct, then loops
// through the docklands and returns past the west interchange.
const expressway=[
  [0,20,0],[0,20,-215],[60,22,-420],[227,26,-520],
  [520,32,-526],[753,36,-584],[870,39,-753],[1020,43,-839],
  [1204,45,-787],[1304,48,-583],[1304,52,-246],[1304,55,145],
  [1304,51,459],[1237,42,660],[1056,35,730],[865,27,647],
  [693,21,445],[560,19,422],[474,17,518],[499,18,693],
  [452,22,865],[286,27,969],[73,25,966],[-83,23,868],
  [-117,19,706],[-44,17,557],[111,16,480],[171,17,375],
  [139,18,282],[26,20,176],
]
// The two pairs of junctions sit on level terrain and share the tangent of
// their approach. Between each pair the main road wraps around a sandstone fin.
const ridge=[
  [0,30,0],[0,30,-164],[67,34,-266],[50,40,-374],[-46,46,-461],
  [-40,49,-562],[55,51,-652],[147,51,-630],[225,51,-649],
  [305,51,-709],[393,51,-761],[490,51,-760],[576,51,-706],[664,51,-651],
  [755,51,-630],[858,51,-654],[962,55,-682],[1070,63,-673],
  [1110,70,-590],[1050,74,-505],[938,76,-476],[881,77,-399],
  [925,78,-309],[1030,78,-255],[1084,78,-155],[1084,78,-70],
  [1084,78,70],[1084,78,226],[1084,78,298],[1016,72,397],
  [901,65,422],[814,57,501],[835,52,594],[961,48,644],
  [995,45,755],[919,43,810],[797,43,837],[705,43,816],
  [620,43,756],[536,43,703],[440,43,705],[364,43,756],[289,43,816],
  [195,43,837],[93,43,814],[22,37,926],[-92,34,966],
  [-163,31,886],[-137,29,789],[-33,28,719],[-19,28,622],
  [-123,28,542],[-237,30,574],[-321,30,528],[-332,30,424],
  [-332,30,320],[-332,30,184],[-332,30,76],[-332,30,-13],
  [-265,30,-97],[-183,30,-55],[-164,30,75],[-83,30,148],[0,30,99],
]
export const courses=[
  {id:'coast',name:'蔚蓝海岸',title:'AZURE COAST',key:'rushline:azure-coast:5315:1',points:controls},
  {id:'night',name:'夜雨高速',title:'NIGHT EXPRESS',key:'rushline:night-express:1',points:expressway},
  {id:'ridge',name:'赤岩峡谷',title:'CRIMSON RIDGE',key:'rushline:crimson-ridge:1',points:ridge},
]
export let course,LENGTH,shortcuts,jumps
let N,table
export const LAPS = 2
export const fromFinish = metres => LENGTH-metres
export const clamp = (x,min,max) => Math.max(min,Math.min(x,max))
export const lerp = (a,b,t) => a+(b-a)*t
export function wrap(d){
  const x=d%LENGTH
  return x<0?x+LENGTH:x
}
// Signed road distance, even when two drivers straddle the start line.
export function trackGap(from,to){
  const d=(to-from)%LENGTH
  return d>LENGTH/2?d-LENGTH:d< -LENGTH/2?d+LENGTH:d
}
export function seedRandom(seed) {
  return () => ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Interpolate a uniform table so scenery, opponents and physics share an identical line.
function buildTable(points){
  const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p)),true)
  curve.arcLengthDivisions=16000
  const LENGTH=curve.getLength()
  const N = Math.ceil(LENGTH*2)
  const table = Array.from({length:N}, (_,i) => {
    const v = curve.getPointAt(i/N)
    const t = curve.getTangentAt(i/N)
    const m = Math.hypot(t.x,t.z)
    return {x:v.x, y:v.y, z:v.z, tx:t.x/m, tz:t.z/m, slope:t.y/m}
  })
  for (let i=0; i<N; i++) {
    const a=table[(i+N-8)%N], b=table[(i+8)%N]
    table[i].k=(a.tx*b.tz-a.tz*b.tx)/(16*LENGTH/N)
  }
  const shortcuts=[],jumps=[]
  if(points===ridge){
    const atVertex=index=>curve.getLengths()[Math.round(index/points.length*curve.arcLengthDivisions)]
    for(const [from,to,side] of [[7,14,1],[36,43,-1]]){
      const start=atVertex(from),end=atVertex(to)
      const [x,y,z]=points[from],length=Math.abs(x-points[to][0])
      shortcuts.push({start,end,side,saved:end-start-length,x,y,z,tx:Math.sign(points[to][0]-x)})
    }
    jumps.push(atVertex(25),atVertex(55))
  }
  return {LENGTH,table,shortcuts,jumps}
}
const routes=new Map()
export function setRoute(id){
  course=courses.find(c=>c.id===id)||courses[0]
  if(!routes.has(course))routes.set(course,buildTable(course.points))
  const route=routes.get(course)
  LENGTH=route.LENGTH
  shortcuts=route.shortcuts
  jumps=route.jumps
  table=route.table
  N=table.length
}
setRoute('coast')
function crossing(d){
  return shortcuts.find(f=>d>=f.start&&d<f.end)
}
// Timing, ranking and lap recording all use distance on the main road. The
// derivative of the shortcut remap converts real metres to course progress.
export function routeScale(d,cut){
  if(!cut)return 1
  d=wrap(d)
  const f=crossing(d)
  if(!f)return 1
  const u=(d-f.start)/(f.end-f.start)
  return 1-f.saved*6*u*(1-u)/(f.end-f.start)
}
export function sameRoad(a,b){
  if(!!a.cut===!!b.cut)return true
  const car=a.cut?a:b,main=sample(car.d),spur=sample(car.d,true)
  return Math.hypot(main.x-spur.x,main.z-spur.z)<2
}
export const rampLength=32,rampSlope=.17
export function sample(d,cut=false) {
  d=wrap(d)
  if(cut){
    const f=crossing(d)
    if(f){
      const u=(d-f.start)/(f.end-f.start)
      const along=d-f.start-f.saved*u*u*(3-2*u)
      return {x:f.x+f.tx*along,y:f.y,z:f.z,tx:f.tx,tz:0,yaw:-f.tx*Math.PI/2,slope:0,k:0}
    }
  }
  const v=d*N/LENGTH, i=Math.floor(v), t=v-i
  const a=table[i%N], b=table[(i+1)%N]
  const tx=lerp(a.tx,b.tx,t), tz=lerp(a.tz,b.tz,t)
  let y=lerp(a.y,b.y,t),slope=lerp(a.slope,b.slope,t)
  for(const lip of jumps){
    const offset=d-lip
    if(offset< -rampLength||offset>=210)continue
    const h=rampSlope*rampLength/2
    if(offset<0){
      const u=1+offset/rampLength
      y+=h*u*u
      slope+=rampSlope*u
    }else{
      const u=Math.max(0,(offset-145)/65)
      y+=h*(1-u*u*(3-2*u))
      slope-=h*6*u*(1-u)/65
    }
  }
  return {x:lerp(a.x,b.x,t),y,z:lerp(a.z,b.z,t),
    tx,tz,yaw:Math.atan2(-tx,-tz),slope,k:lerp(a.k,b.k,t)}
}
export function at(p,lateral=0,up=0,forward=0) {
  return new Vector3(p.x-p.tz*lateral+p.tx*forward,p.y+up+forward*p.slope,p.z+p.tx*lateral+p.tz*forward)
}
export const point=(d,lateral=0,up=0) => at(sample(d),lateral,up)
export function timeString(s) {
  const ms=Math.floor(s*1000+0.001)
  const fmt=(v,n=2)=>String(v).padStart(n,'0')
  return fmt(Math.floor(ms/60000))+':'+fmt(Math.floor(ms/1000)%60)+'.'+fmt(ms%1000,3)
}
