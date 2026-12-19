import { LENGTH, LAPS } from './track.js'
import { cars, tuned } from './garage.js'
import { features } from './features.js'
import { makePlayer, drive, applyFeatures, updateRoute } from './driving.js'
import { wallContact, collide } from './contact.js'
import { useRivalItems } from './items.js'
import { grid,driveRivals } from './rivals.js'
import { newScore,scoreStep } from './scoring.js'
import { beginLap,recordStep } from './laps.js'

export class Race {
  constructor(records={},saveRecords=()=>{}){
    this.records=records
    this.saveRecords=saveRecords
    this.ghostEnabled=true
    this.model=0
    this.setup=0
    this.difficulty=0
    this.stable=true
    this.reset()
    this.mode='menu'
  }
  countdown(){
    this.mode='countdown'
    this.count=3
  }
  reset(){
    this.countdown()
    this.time=0
    this.laps=[]
    this.lapStart=0
    this.impact=this.pickup=null
    this.contacts=new Set()
    this.noTarget=-Infinity
    this.readyAt=new Float64Array(features.length)
    this.place=6
    this.player=makePlayer(tuned(cars[this.model],this.setup))
    this.player.id=0
    this.bots=grid(this.difficulty)
    this.drivers=[this.player,...this.bots]
    this.score=newScore()
    this.newLap=this.newBest=this.newScore=false
    beginLap(this)
  }
  step(dt,input){
    if(this.mode==='countdown'){
      this.count-=dt
      if(this.count<=0)this.mode='race'
      return
    }
    if(this.mode!=='race')return
    const end=LENGTH*LAPS
    this.time+=dt
    const p=this.player
    for(const car of this.drivers){
      car.prevD=car.d;car.prevX=car.x;car.prevHeading=car.heading
    }
    drive(p,input,dt)
    driveRivals(this,dt)
    for(const car of this.drivers)if(!car.finish)updateRoute(car,dt)
    for(let i=0;i<this.drivers.length;i++){
      const a=this.drivers[i]
      if(a.finish)continue
      for(let j=i+1;j<this.drivers.length;j++){
        const b=this.drivers[j]
        if(!b.finish)collide(this,a,b)
      }
    }
    wallContact(this,dt)
    for(const b of this.bots)if(b.d>=end&&!b.finish)b.finish=this.time
    applyFeatures(this,dt,this.drivers)
    if(p.d<end)useRivalItems(this)
    this.place=1+this.bots.filter(b=>b.d>p.d||b.finish).length
    const line=p.d>=(this.laps.length+1)*LENGTH
    scoreStep(this,dt,line)
    recordStep(this,line)
    if(!line)return
    this.laps.push(this.time-this.lapStart)
    this.lapStart=this.time
    if(this.laps.length<LAPS){
      this.score.turn=0
      this.score.corner=null
      beginLap(this)
      return
    }
    this.mode='finish'
    p.boost=p.drift=p.pad=false
    this.newBest=!this.records.time||this.time<this.records.time
    this.newScore=this.score.points>(this.records.points||0)
    if(this.newBest)this.records.time=this.time
    if(this.newScore)this.records.points=this.score.points
    this.saveRecords(this.records)
  }
}
