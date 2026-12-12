import {clamp} from './track.js'

// These budgets apply only to the renderer. Simulation always runs at 120 Hz.
export const qualityLevels={
  high:    {pixels:1650000,studio:2850000,dpr:1.75,shadow:1536,detail:44,scenery:445,particles:1,   fps:60},
  balanced:{pixels:1000000,studio:1800000,dpr:1.5, shadow:1024,detail:35,scenery:365,particles:.66, fps:60},
  low:     {pixels: 540000,studio:1150000,dpr:1.12,shadow:0,   detail:26,scenery:300,particles:.36, fps:30},
}

export function pixelRatio(level,menu,w,h,dpr,scale){
  const limit=menu?level.studio:level.pixels
  return Math.min(dpr,menu?1.75:level.dpr,Math.sqrt(limit/(w*h)))*(menu?1:scale)
}

export function adaptiveScale(scale,fps,goal){
  const load=fps/goal
  return clamp(scale+(load<.44?-.18:load<.65?-.10:load>.9?.06:0),.6,1)
}
