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
const curve = new CatmullRomCurve3(controls.map(p=>new Vector3(...p)),true)
curve.arcLengthDivisions = 16000
export const LENGTH = curve.getLength()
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
export function sample(d) {
  const v=wrap(d)*N/LENGTH, i=Math.floor(v), t=v-i
  const a=table[i%N], b=table[(i+1)%N]
  const tx=lerp(a.tx,b.tx,t), tz=lerp(a.tz,b.tz,t)
  return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,t),
    tx,tz,yaw:Math.atan2(-tx,-tz),slope:lerp(a.slope,b.slope,t),k:lerp(a.k,b.k,t)}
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
