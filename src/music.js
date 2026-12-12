// TIDELINE • an original F# minor score for Azure Coast, 4/4 at 128 BPM.
// Timing is in sixteenth notes. All playback is on the audio clock.
export const stepTime=60/128/4
export const barTime=16*stepTime
const changes=[
  // bass, sustained voicing, top line for the arpeggiator
  [42,[52,57,61,68],[73,76,80,78]], // F#m9
  [38,[50,57,61,66],[69,73,76,78]], // Dmaj9
  [45,[52,57,61,71],[69,71,73,76]], // Aadd9
  [40,[52,56,59,66],[68,71,76,78]], // Eadd9
  [35,[50,54,57,61],[69,73,74,78]], // Bm9
  [37,[52,56,59,64],[68,71,73,76]], // C#m7
]
const verses=[
  [0,1,2,3,0,1,2,3],
  [1,3,0,5,4,1,3,3],
  [0,1,2,3,4,1,0,3],
  [4,5,1,3,4,1,3,5],
]
// Short answers to the sustained notes leave space for the engine and the road.
const hook=[
  [[0,73,4],[6,69,2],[9,71,2],[12,73,3]],
  [[2,76,3],[6,73,3],[10,69,4]],
  [[0,71,2],[3,73,3],[7,76,2],[10,73,2],[12,71,3]],
  [[0,68,6],[9,66,2],[12,68,2],[14,69,2]],
  [[0,73,4],[6,69,2],[9,71,2],[12,76,4]],
  [[2,78,4],[7,76,2],[10,73,4]],
  [[0,71,3],[4,69,2],[7,66,3],[11,69,2],[13,71,2]],
  [[0,68,5],[7,71,3],[11,68,3]],
]
const lift=[
  [[2,66,3],[6,69,3],[10,73,4]],
  [[0,71,6],[8,68,2],[11,71,2],[13,76,2]],
  [[0,73,6],[7,69,2],[10,66,3]],
  [[4,68,3],[8,71,3],[12,73,3]],
  [[0,74,5],[7,73,2],[10,71,4]],
  [[1,69,4],[7,66,3],[11,69,3]],
  [[0,71,2],[3,73,2],[6,76,4],[12,73,2]],
  [[0,71,5],[8,68,4]],
]

export function scoreBar(bar,race){
  const section=Math.floor(bar/8)%8,part=bar%8
  const phrase=[0,1,2,3,0,3,1,2][section]
  const [root,chord,arp]=changes[verses[phrase][part]]
  const out=[]
  const play=(voice,step,gain,note,length)=>out.push({voice,step,gain,note,length})
  const breakDown=race&&section===3&&part<4
  const fill=part===7
  for(const [i,n] of chord.entries())play('pad',i*.045,race?.155:.20,n,14.8)
  const shape=part%2?[2,1,0,1,3,2]:[0,1,3,2,1,2]
  for(const [i,at] of [0,3,6,8,11,14].entries()){
    const note=arp[shape[i]]
    if(race&&!breakDown&&i%2===0&&section!==5)continue
    play('keys',at,race?.112:.24,note)
    play('keys',at+3,.045,note)
  }
  if(!race){
    play('pad',0,.24,root,14)
    if(part%2===0)play('keys',7,.16,arp[2]-12)
    return out
  }
  if(!breakDown){
    for(const at of [0,4,8,12]){
      if(fill&&at===12)continue
      play('kick',at,.95)
      if(at===4||at===12)play('clap',at+.03,.57)
      play('hat',at+2,.24)
      if(section!==0||part>=4)play('tick',at+3.08,.105)
      play('bass',at+.62,.44,root,1.24)
      play('bass',at+2,.64,root,1.5)
      if(at===4||at===12)play('bass',at+3.17,.27,root+12,.68)
    }
    if(fill){
      play('clap',12,.48)
      play('clap',14,.32)
      play('clap',15,.25)
    }else if(part%4===3)play('kick',15,.57)
  }else{
    play('pad',0,.26,root,14)
    play('tick',6,.13)
    play('tick',14,.13)
  }
  if(part===0||section===3&&part===4)play('wash',0,.23)
  if(fill)play('rise',8,.24)
  if(!breakDown&&section!==5){
    const melody=phrase===1?lift:hook
    for(const [at,n,len] of melody[part]){
      play('lead',at,.31,n,len)
      play('keys',at+3,.087,n)
      if(section===4||section===7)play('keys',at,.10,n+12)
    }
  }
  return out
}

// Synthesize one small reusable sample per instrument. Pitched voices are
// transposed by the browser, so neither note count nor song length adds PCM.
export function makeInstruments(ctx){
  const rate=24000,tau=2*Math.PI,{sin,exp,min,tanh}=Math
  let seed=7521
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
  const bank={}
  function sample(name,seconds,pitch,fn,stereo=false){
    const buffer=ctx.createBuffer(stereo?2:1,Math.ceil(seconds*rate),rate)
    for(let ch=0;ch<buffer.numberOfChannels;ch++){
      const data=buffer.getChannelData(ch)
      let prev=0
      for(let i=0;i<data.length;i++){
        const t=i/rate,white=noise(),high=(white-prev)*.5
        data[i]=fn(t,ch?1:-1,white,high)*min(1,i/12,(data.length-1-i)/180)
        prev=white
      }
    }
    bank[name]={buffer,pitch}
  }
  sample('kick',.46,0,(t,d,w)=>{
    const a=tau*(51*t+2.55*(1-exp(-55*t))+.4*(1-exp(-390*t)))
    return tanh(1.65*sin(a)+w*.55*exp(-210*t))*exp(-8.8*t)
  })
  sample('clap',.27,0,(t,d,w,h)=>{
    const slap=exp(-110*(t%.011))*(t<.033?1:0)
    return (h*.54+w*.55)*(.55*exp(-16*t)+slap*.65)+sin(tau*188*t)*.53*exp(-27*t)
  },true)
  sample('hat',.21,0,(t,d,w,h)=>h*exp(-21*t),true)
  sample('tick',.075,0,(t,d,w,h)=>h*exp(-67*t))
  sample('wash',1.8,0,(t,d,w,h)=>h*exp(-3.8*t),true)
  sample('rise',8*stepTime,0,(t,d,w,h)=>h*(t/(8*stepTime))**3,true)
  sample('bass',.5,40,t=>{
    const a=tau*41.2034*t
    return min(1,t*320)*tanh(.87*sin(a)+.59*sin(2*a)+.31*sin(4*a)*exp(-19*t)) * exp(-3.7*t)
  })
  sample('pad',3.4,57,(t,d)=>{
    const a=tau*220*t
    return min(1,t*6)*(.41*sin(a)+.29*sin(a*1.004+d*.6)+.16*sin(a*1.996-d)+.105*sin(3.006*a+d))*exp(-.21*t)
  },true)
  sample('keys',1.44,69,(t,d)=>{
    const a=tau*440*t
    return min(1,t*345)*(.7*sin(a+1.18*sin(2*a)*exp(-19*t))+.27*sin(a*(1+d*.003)))*exp(-5.8*t)
  },true)
  sample('lead',1.6,69,(t,d)=>{
    const a=tau*440*t+.11*sin(tau*5.6*t)-.72*(1-exp(-135*t))
    const bright=exp(-6*t)
    const note=.49*sin(a)+.23*sin(a*1.005+d*.43)+.16*sin(a*.996-d*.46)
    return min(1,t*92)*tanh(1.25*note+.23*sin(a*.5)+bright*(.21*sin(a*2)+.15*sin(a*3)))*exp(-.86*t)
  },true)
  return bank
}

export function scheduleBar(ctx,bank,output,time,notes,voices){
  for(const {voice,step,gain,note,length} of notes){
    const {buffer,pitch}=bank[voice]
    const source=ctx.createBufferSource(),envelope=ctx.createGain()
    const start=time+step*stepTime
    source.buffer=buffer
    if(pitch)source.playbackRate.value=2**((note-pitch)/12)
    envelope.gain.value=gain
    source.connect(envelope).connect(output)
    if(voices){
      voices.add(source)
      source.onended=()=>voices.delete(source)
    }
    source.start(start)
    if(length){
      const release=voice==='pad'?.16:voice==='lead'?.042:.012
      const end=start+length*stepTime
      envelope.gain.setTargetAtTime(0,end,release)
      source.stop(end+release*6)
    }
  }
}

// A short lookahead schedules whole bars on the Web Audio clock. No timers,
// fetches or background workers survive a paused race or a muted soundtrack.
export class Soundtrack{
  constructor(ctx,output){
    this.ctx=ctx
    this.output=output
    this.bank=makeInstruments(ctx)
    this.cursor={menu:0,race:0}
  }
  stop(){
    if(!this.session)return
    const {channel,voices,section,first,start}=this.session
    const now=this.ctx.currentTime
    this.cursor[section]=(first+Math.floor(Math.max(0,now-start)/barTime))%64
    channel.gain.setTargetAtTime(0,now,.026)
    for(const source of voices)source.stop(now+.17)
    this.session=null
  }
  update(mode,level){
    const section=mode==='race'?'race':mode==='menu'||mode==='finish'?'menu':null
    if(!level||!section){this.stop();return}
    if(this.session?.section!==section){
      this.stop()
      const channel=this.ctx.createGain()
      channel.gain.value=0
      channel.connect(this.output)
      const first=this.cursor[section],start=this.ctx.currentTime+.018
      this.session={channel,voices:new Set(),section,first,start,bar:first,next:start}
    }
    const s=this.session,now=this.ctx.currentTime
    const gain=level/100*(mode==='finish'?.42:1)
    if(s.gain!==gain){
      s.channel.gain.setTargetAtTime(gain,now,s.gain==null?.035:.02)
      s.gain=gain
    }
    // A sleeping tab must never replay a backlog of missed notes.
    if(s.next<now)s.next=now+.015
    if(s.next>now+.48)return
    scheduleBar(this.ctx,this.bank,s.channel,s.next,scoreBar(s.bar,section==='race'),s.voices)
    s.bar=(s.bar+1)%64
    s.next+=barTime
  }
}
