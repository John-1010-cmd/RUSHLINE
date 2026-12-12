import * as T from 'three'
import { canvasTexture, unlit } from './geometry.js'
import {seedRandom} from './track.js'

// A wide studio highlight above a landscape reflection keeps the car readable through bends.
export function reflection(){
  const texture=canvasTexture(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [y,color] of [[0,'#3771a6'],[.27,'#80bcf1'],[.38,'#d3f1ff'],[.47,'#fffce9'],
      [.49,'#c9e7fc'],[.51,'#525b61'],[.54,'#111d2b'],[.62,'#2d3540'],[.88,'#827977'],[1,'#28252b']])g.addColorStop(y,color)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    const rng=seedRandom(120)
    for(let i=0;i<200;i++){
      const x=rng()*w,y=212+rng()*45
      c.fillStyle=i%2?'#24485a':'#1b3f50'
      c.fillRect(x,y,5+rng()*22,271-y)
      c.fillStyle='#405966'; c.fillRect(x,y,3,271-y)
    }
    c.fillStyle='#fff'
    c.fillRect(40,151,390,27);c.fillRect(710,154,240,33)
    c.fillStyle='#ffffffc9';c.fillRect(438,154,47,22)
    c.fillRect(80,257,683,4);c.fillRect(440,272,397,3)
  })
  texture.mapping=T.EquirectangularReflectionMapping
  return texture
}
export function carTextures({number,id}){
  const shadow=canvasTexture(256,256,(c,w,h)=>{
    const g=c.createRadialGradient(128,128,35,128,128,127)
    g.addColorStop(0,'#020416eb');g.addColorStop(.55,'#040510bd')
    g.addColorStop(.84,'#04041446');g.addColorStop(1,'#090d1800')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    // Contact shadows stop at the four tyre patches, including on the dais.
    for(const x of [58,198])for(const y of [74,182]){
      const patch=c.createRadialGradient(x,y,4,x,y,26)
      patch.addColorStop(0,'#010309ff');patch.addColorStop(.53,'#02040ac9')
      patch.addColorStop(1,'#02040a00')
      c.fillStyle=patch;c.fillRect(x-26,y-26,52,52)
    }
  })
  const plate=canvasTexture(512,128,(c,w,h)=>{
    c.fillStyle='#111a22';c.fillRect(0,0,w,h)
    c.fillStyle='#f8f4da';c.fillRect(5,5,w-10,h-10)
    c.fillStyle='#182130';c.font='italic 800 110px Display, sans-serif';c.textAlign='center'
    c.fillText('RUSHLINE',w/2,103)
    for(const i of [17,495]){
      c.fillStyle='#898e90';c.beginPath();c.arc(i,59,6,0,Math.PI*2);c.fill()
    }
  })
  const decal=canvasTexture(1024,512,(c,w,h)=>{
    c.textAlign='center'
    if(id==='v8'){
      c.translate(512,260)
      c.scale(.85,1)
      for(const [r,color] of [[218,'#13161d'],[213,'#f6efda'],[197,'#142130'],[190,'#f6efda']]){
        c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()
      }
      c.fillStyle='#141d29';c.font='italic 800 310px Display'
      c.fillText(number,-10,107)
      return
    }
    if(id==='rally'){
      const x=512
      c.fillStyle='#171f28';c.fillRect(x-175,57,350,415)
      c.fillStyle='#fff9e9';c.fillRect(x-163,122,326,338)
      c.fillStyle='#ff6933';c.fillRect(x-162,69,59,42)
      c.fillStyle='#fff7e9';c.font='italic 800 45px Display'
      c.fillText('R2',x-134,106);c.fillText('RUSHLINE',x+29,106)
      c.fillStyle='#0d131b';c.font='italic 800 407px Display';c.fillText(number,x-12,434)
      return
    }
    if(id==='nova'){
      c.translate(546,240);c.transform(1,-.14,-.29,1,0,0)
      c.fillStyle='#111927';c.fillRect(-228,-100,434,207)
      c.fillStyle='#ffd867';c.fillRect(-228,111,434,11)
      c.fillStyle='#fbfaf4';c.font='italic 800 226px Display'
      c.fillText(number,-97,83)
      c.font='italic 800 50px Display';c.fillText('N O V A',97,18)
      c.fillStyle='#ffd867';c.font='600 27px Label';c.fillText('R U S H L I N E',97,61)
      return
    }
    c.save()
    c.translate(534,365);c.transform(1,0,-.085,1,0,0)
    c.font='italic 800 407px Display, sans-serif'
    c.textAlign='center'
    c.strokeStyle='#212939';c.lineWidth=32;c.lineJoin='round'
    c.strokeText(number,0,0)
    c.fillStyle='#fffdf0';c.fillText(number,0,0)
    c.restore()
    c.fillStyle='#171d29'
    c.beginPath();c.moveTo(170,414);c.lineTo(838,414);c.lineTo(777,484);c.lineTo(120,484);c.fill()
    c.font='italic 800 67px Display, sans-serif';c.textAlign='center'
    c.fillStyle='#fff';c.fillText('R U S H L I N E',482,471)
    c.fillStyle='#ff5923'
    for (const x of [0,715])for(let i=0;i<3;i++){
      c.beginPath();c.moveTo(x+64*i,414);c.lineTo(x+64*i+39,414);c.lineTo(x+64*i+1,484);c.lineTo(x+64*i-38,484);c.fill()
    }
  })
  return {
    ao:unlit(0xffffff,{map:shadow,transparent:true,depthWrite:false,opacity:.87}),
    plate:new T.MeshStandardMaterial({map:plate,metalness:.22,roughness:.39,emissive:0x262322,emissiveMap:plate}),
    decal:new T.MeshPhysicalMaterial({map:decal,metalness:.32,clearcoat:1,roughness:.27,alphaTest:.3,polygonOffset:true,polygonOffsetFactor:-1}),
  }
}
