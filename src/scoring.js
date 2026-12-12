import {corners} from './features.js'
import {wrap, sample} from './track.js'

export function newScore(){
  return {points:0,drift:0,perfect:0,multiplier:1,pending:0,chain:0,
    award:null,corner:null,turn:0,hit:null,grace:0}
}

function award(race,kind,points){
  const s=race.score
  s.points+=points
  s.award={kind,points,time:race.time}
}

export function scoreStep(race,dt,finish=false){
  const p=race.player,s=race.score,d=wrap(p.d)
  const crash=race.impact && race.impact!==s.hit && !race.impact.saved
  s.hit=race.impact
  const clean=!crash && !p.scrape && Math.abs(p.x)<6.1
  const sliding=p.drift && p.speed>17 && Math.abs(p.heading-p.course)>.065
  if(clean && sliding){
    s.chain+=dt
    s.grace=.46
    s.multiplier=Math.min(4,1+Math.floor(s.chain/.8))
    s.pending+=p.speed*dt*s.multiplier*2.3
  }else s.grace-=dt
  if(!clean||(s.pending && (s.grace<=0||finish))){
    const amount=Math.floor(s.pending)
    if(clean && s.chain>.24){
      award(race,'drift',amount)
      s.drift+=amount
      p.nitro=Math.min(1,p.nitro+Math.min(.18,amount/2800))
    }else if(s.chain>.24)s.award={kind:'lost',points:0,time:race.time}
    s.pending=s.chain=0
    s.multiplier=1
  }
  // Judge the entire turn, including exit. The apex needs deliberate steering.
  const c=corners[s.turn]
  if(!c||d<c.d-36)return
  if(!s.corner)s.corner={ok:d<c.d-31,steered:0,peak:false}
  const check=s.corner
  if(!clean||p.speed<29||Math.abs(p.x)>5.45)check.ok=false
  if(p.steer*c.side>.16 && Math.sign(sample(p.d).k)===c.side)check.steered+=dt
  if(Math.abs(d-c.d)<12 && p.x*c.side>-.9)check.peak=true
  if(d<c.d+33)return
  if(check.ok && check.peak && check.steered>=.07){
    s.perfect++
    award(race,'perfect',c.sharp?500:300)
    p.nitro=Math.min(1,p.nitro+.12)
  }
  s.corner=null
  s.turn++
}
