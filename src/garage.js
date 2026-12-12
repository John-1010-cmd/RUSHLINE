// Dimensions are in metres, speed is in m/s. Root scale and wheelbase share the same spec.
export const cars = [
  { id:'gt', name:'逐风 GT', number:'07', role:'均衡', color:0xff3611,
    scale:[1,.978,1.095], top:66, accel:12, steer:1, grip:1, brake:26, mass:1, boost:1, pitch:1 },
  { id:'rally', name:'飞隼 R2', number:'23', role:'灵巧', color:0x0874fd,
    scale:[.946,.954,.966], top:63, accel:14.3, steer:1.1, grip:1.22, brake:30, mass:.9, boost:.96, pitch:1.16 },
  { id:'nova', name:'极光 X', number:'91', role:'极速', color:0xffbd00,
    scale:[1.036,.932,1.126], top:72, accel:10.9, steer:.94, grip:.94, brake:25, mass:.96, boost:1.06, pitch:1.28 },
  { id:'v8', name:'雷鸣 V8', number:'68', role:'力量', color:0x242c38,
    scale:[1.02,.987,1.157], top:68, accel:13.5, steer:.91, grip:.88, brake:24, mass:1.29, boost:1.18, pitch:.72 },
].map(spec=>({
  ...spec, wheelbase:2.773*spec.scale[2], halfLength:2.25*spec.scale[2],
  halfWidth:1.043*spec.scale[0], radius:.398*spec.scale[1],
}))

export const colors=[
  ['赤焰橙',0xff3611],['日光黄',0xffbd00],['海湾蓝',0x0874fd],
  ['珍珠白',0xf6f7f4],['石墨黑',0x242c38],['薄荷绿',0x1ae4a8],
]
export const rivals=[
  {model:1,color:0x16cbd5},{model:2,color:0xf5ae14},{model:0,color:0x2d69ff},
  {model:3,color:0xb8296a},{model:2,color:0xf1f5fa},
]

export const setups=[
  {name:'原厂',tip:'均衡的动力与转向，适合熟悉路线。'},
  {name:'山路',tip:'加速与抓地力更强，牺牲少量极速。',accel:1.13,grip:1.19,steer:1.07,brake:1.14,top:.955},
  {name:'竞速',tip:'高速齿比提升极速与氮气动力，入弯要提前刹车。',top:1.075,boost:1.12,accel:.95,grip:.95,brake:.94},
]

export function tuned(car,index=0){
  const setup=setups[index]
  if(!index||!setup)return car
  const result={...car}
  for(const key of ['top','accel','grip','steer','brake','boost'])result[key]*=setup[key]??1
  return result
}
