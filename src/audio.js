import {isAttack} from './features.js'
import {Soundtrack} from './music.js'

// All sounds are synthesised locally. The audio context only starts on a user gesture.
export class Sound {
  enabled=true
  volume=100
  musicLevel=0
  start(){
    if(!this.enabled || !window.AudioContext)return
    if(this.ctx){
      if(['suspended','interrupted'].includes(this.ctx.state))this.ctx.resume().catch(()=>{})
      return
    }
    const ctx=this.ctx=new AudioContext()
    ctx.addEventListener('statechange',()=>this.onStateChange?.())
    this.master=ctx.createGain()
    this.master.gain.value=.32*this.volume/100
    this.master.connect(ctx.destination)
    const bus=(cutoff,type='lowpass')=>{
      const level=ctx.createGain(),filter=ctx.createBiquadFilter()
      filter.type=type
      filter.frequency.value=cutoff
      filter.connect(level).connect(this.master)
      level.gain.value=0
      return {filter,level:level.gain}
    }
    this.motor=bus(520)
    this.tones=['sawtooth','triangle','sawtooth'].map((wave,i)=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain()
      osc.type=wave
      gain.gain.value=[.53,.38,.15][i]
      osc.connect(gain).connect(this.motor.filter)
      osc.start()
      return osc
    })
    const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    const wind=ctx.createBufferSource()
    wind.buffer=noise;wind.loop=true
    this.air=bus(770,'lowpass')
    this.slip=bus(1740,'bandpass')
    this.hit=bus(240,'lowpass')
    this.scrape=bus(2400,'bandpass')
    this.slip.filter.Q.value=2.8
    for(const dest of [this.air,this.slip,this.hit,this.scrape])wind.connect(dest.filter)
    wind.start()
  }
  strike(hit){
    if(hit.saved){
      this.beep(1046,0,.34,.24)
      this.beep(659,.074,.33,.25)
      return
    }
    if(isAttack(hit.kind)){
      for(const [i,hz] of [466,349,174].entries())this.beep(hz,i*.062,.25,.31)
      return
    }
    const ctx=this.ctx,t=ctx.currentTime
    const wall=hit.kind==='wall'
    const level=hit.power*.85+.15
    this.hit.filter.frequency.value=wall?960:620
    this.hit.level.cancelScheduledValues(t)
    this.hit.level.setValueAtTime(level*1.24,t)
    this.hit.level.exponentialRampToValueAtTime(.0001,t+.24+level*.18)
    const pan=ctx.createStereoPanner()
    pan.pan.value=hit.side*(hit.kind==='front'||hit.kind==='back'?.16:.67)
    pan.connect(this.master)
    const osc=ctx.createOscillator(),gain=ctx.createGain()
    osc.type='triangle'
    osc.frequency.setValueAtTime(wall?197:133,t)
    osc.frequency.exponentialRampToValueAtTime(37,t+.19)
    gain.gain.setValueAtTime(level*.85,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.32)
    osc.connect(gain).connect(pan)
    osc.start(t);osc.stop(t+.34)
    osc.onended=()=>pan.disconnect()
  }
  setVolume(volume,muted=false){
    this.volume=volume
    this.enabled=!muted&&volume>0
    if(this.enabled)this.start()
    if(this.ctx)this.master.gain.setTargetAtTime(this.enabled?.32*volume/100:0,this.ctx.currentTime,.02)
  }
  suspend(){
    this.music?.stop()
    if(this.ctx?.state==='running')this.ctx.suspend().catch(()=>{})
  }
  beep(frequency,delay=0,duration=.12,volume=.36){
    if(!this.ctx||!this.enabled)return
    const ctx=this.ctx,t=ctx.currentTime+delay
    const gain=ctx.createGain(),osc=ctx.createOscillator()
    osc.frequency.value=frequency
    osc.type='sine'
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+.009)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    gain.connect(this.master)
    osc.connect(gain)
    osc.start(t);osc.stop(t+duration+.01)
  }
  update(race,input,gear){
    if(!this.ctx)return
    const level=this.enabled&&this.ctx.state==='running'?this.musicLevel:0
    if(level&&!this.music)this.music=new Soundtrack(this.ctx,this.master)
    this.music?.update(race.mode,level)
    const p=race.player,running=race.mode==='race',grid=race.mode==='countdown'
    const t=this.ctx.currentTime
    const tune=(param,value,k=.06)=>param.setTargetAtTime(value,t,k)
    const lane=p.pad&&!input.brake
    const thrust=p.boost||lane
    if(running&&lane&&!this.lane)this.beep(330,0,.24,.2)
    this.lane=lane
    if(running&&p.action&&p.action!==this.lastAction){
      this.lastAction=p.action
      const notes=p.action.kind==='pulse'?[523,830,1244]:[330,494,659]
      notes.forEach((hz,i)=>this.beep(hz,i*.042,.32,.23))
    }
    const speed=Math.abs(p.speed)
    const pitch=(34+(speed-[0,0,9,20,32,45,58][gear])*3.8+(input.gas?10:0)+(thrust?15:0))*p.spec.pitch
    this.tones.forEach((osc,i)=>tune(osc.frequency,pitch*[1,2.015,.499][i]))
    tune(this.motor.filter.frequency,230+pitch*3.5+(input.gas?120:0))
    tune(this.motor.level,running?(input.gas?.32:.16):grid?.105:0)
    tune(this.air.level,running?(speed*.0036+(thrust?.42:0)):0)
    tune(this.slip.level,running&&p.drift?.31:0)
    tune(this.slip.filter.frequency,1100+Math.sin(race.time*6.1)*77+10*speed)
    tune(this.scrape.level,running&&p.scrape?Math.min(.42,speed*.009):0,.026)
    if(running&&race.impact&&this.lastHit!==race.impact){
      this.lastHit=race.impact
      if(race.time-race.impact.time<.3)this.strike(race.impact)
    }
    if(running&&race.pickup&&this.lastPrize!==race.pickup){
      this.lastPrize=race.pickup
      if(race.time-race.pickup.time<.3){
        const tone={nitro:659,shield:523,grip:784,pulse:740,wave:440}[race.pickup.kind]
        this.beep(tone,0,.18,.18);this.beep(tone*1.5,.064,.23,.15)
      }
    }
  }
}
