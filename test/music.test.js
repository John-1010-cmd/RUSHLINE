import test from 'node:test'
import assert from 'node:assert/strict'
import {barTime,scoreBar,makeInstruments,Soundtrack} from '../src/music.js'

function audioClock(){
  const nodes=[]
  return {
    currentTime:0,nodes,
    createBuffer(numberOfChannels,length,rate){
      const pcm=Array.from({length:numberOfChannels},()=>new Float32Array(length))
      return {numberOfChannels,rate,getChannelData:i=>pcm[i]}
    },
    createGain(){
      return {connect:dest=>dest,gain:{value:1,setTargetAtTime(value){this.value=value}}}
    },
    createBufferSource(){
      const node={
        playbackRate:{value:1},connect:dest=>dest,
        start(time){this.startTime=time},
        stop(time){this.stopTime=time},
      }
      nodes.push(node)
      return node
    },
  }
}

test('the two-minute score loops, with different arrangements for the showroom and race',()=>{
  assert.equal(64*barTime,120)
  const bank=makeInstruments(audioClock())
  for(const race of [false,true]){
    for(let bar=0;bar<64;bar++){
      const notes=scoreBar(bar,race)
      assert.deepEqual(notes,scoreBar(bar+64,race))
      assert.ok(notes.some(n=>n.voice==='pad'))
      for(const {voice,step,gain,note,length} of notes){
        assert.ok(bank[voice])
        assert.ok(step>=0&&step<19&&gain>0&&gain<=1)
        if(bank[voice].pitch)assert.ok(Number.isInteger(note)&&note>0&&note<128)
        if(length!=null)assert.ok(length>0&&length<=16)
        if(!race)assert.ok(['keys','pad'].includes(voice))
      }
    }
  }
  const opening=scoreBar(0,true).map(n=>n.voice)
  for(const voice of ['bass','kick','clap','lead'])assert.ok(opening.includes(voice))
  assert.ok(!scoreBar(24,true).some(n=>n.voice==='kick'))
  assert.ok(scoreBar(28,true).some(n=>n.voice==='kick'))
})

test('synth samples are bounded, non-silent and have smooth endpoints',()=>{
  const bank=makeInstruments(audioClock())
  for(const [name,{buffer}] of Object.entries(bank)){
    for(let c=0;c<buffer.numberOfChannels;c++){
      const data=buffer.getChannelData(c)
      let peak=0
      for(const sample of data)peak=Math.max(peak,Math.abs(sample))
      assert.ok(peak>.05&&peak<2,name)
      assert.ok(data[0]===0&&data.at(-1)===0,name)
    }
  }
})

test('volume changes never retrigger music and a delayed frame cannot queue missed bars',()=>{
  const ctx=audioClock(),music=new Soundtrack(ctx,ctx.createGain())
  const size=bar=>scoreBar(bar,true).length
  music.update('race',55)
  assert.equal(ctx.nodes.length,size(0))
  const first=ctx.nodes[0].startTime
  for(let i=0;i<20;i++)music.update('race',35)
  assert.equal(ctx.nodes.length,size(0))
  assert.equal(music.session.channel.gain.value,.35)
  ctx.currentTime=first+barTime-.15
  music.update('race',35)
  assert.equal(ctx.nodes.length,size(0)+size(1))
  assert.equal(ctx.nodes[size(0)].startTime,first+barTime)
  ctx.currentTime+=80
  music.update('race',35)
  assert.equal(ctx.nodes.length,size(0)+size(1)+size(2))
  assert.ok(ctx.nodes.at(-size(2)).startTime>=ctx.currentTime)
})

test('countdown, pause and mute cancel future notes, finish returns to a quieter menu',()=>{
  const ctx=audioClock(),music=new Soundtrack(ctx,ctx.createGain())
  music.update('menu',55)
  const menu=music.session
  ctx.currentTime=.3
  music.update('countdown',55)
  assert.equal(menu.channel.gain.value,0)
  assert.ok(ctx.nodes.every(n=>n.stopTime<=ctx.currentTime+.18))
  assert.equal(music.session,null)
  music.update('race',55)
  const race=music.session
  const firstVoice=race.voices.values().next().value
  firstVoice.onended()
  assert.ok(!race.voices.has(firstVoice))
  ctx.currentTime+=barTime+.1
  music.update('paused',55)
  assert.equal(race.channel.gain.value,0)
  assert.equal(music.session,null)
  music.update('race',55)
  assert.equal(music.session.first,1)
  music.update('race',0)
  assert.equal(music.session,null)
  music.update('finish',55)
  assert.equal(music.session.section,'menu')
  assert.ok(music.session.channel.gain.value<.55)
  music.update('menu',55)
  assert.equal(music.session.channel.gain.value,.55)
})
