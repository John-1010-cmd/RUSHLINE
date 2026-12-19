import {LENGTH, sample, shortcuts, jumps} from './track.js'

// Both the HUD and the scouting map project the very same centreline in metres.
export function routeMap(ctx,preview=false){
  const points=[]
  for(let d=0;d<LENGTH;d+=5)points.push(sample(d))
  const x=points.map(p=>p.x),z=points.map(p=>p.z)
  const left=Math.min(...x),right=Math.max(...x),top=Math.min(...z),bottom=Math.max(...z)
  const {width:w,height:h}=ctx.canvas
  const margin=preview?47:26
  const scale=Math.min((w-2*margin)/(right-left),(h-2*margin)/(bottom-top))
  const coords=q=>[w/2+(q.x-(left+right)/2)*scale,h/2+(q.z-(top+bottom)/2)*scale]
  ctx.clearRect(0,0,w,h)
  ctx.save()
  ctx.lineCap=ctx.lineJoin='round'
  const draw=(points,color,closed)=>{
    ctx.beginPath()
    for(const p of points)ctx.lineTo(...coords(p))
    if(closed)ctx.closePath()
    ctx.strokeStyle='#08182ce0';ctx.lineWidth=preview?24:22;ctx.stroke()
    ctx.strokeStyle=color;ctx.lineWidth=preview?11:9;ctx.stroke()
  }
  draw(points,'#f4faff',true)
  for(const cut of shortcuts)draw([sample(cut.start),sample(cut.end)],'#50ecfa',false)
  for(const lip of jumps){
    const q=sample(lip)
    ctx.save()
    ctx.translate(...coords(q));ctx.rotate(-q.yaw)
    ctx.beginPath()
    for(const dy of [6,-8]){
      ctx.moveTo(-13,dy+6);ctx.lineTo(0,dy-4);ctx.lineTo(13,dy+6)
    }
    ctx.lineWidth=15;ctx.strokeStyle='#152335';ctx.stroke()
    ctx.lineWidth=7;ctx.strokeStyle='#ffbe47';ctx.stroke()
    ctx.restore()
  }
  ctx.translate(...coords(sample(0)))
  if(preview){
    ctx.fillStyle='#ff582a';ctx.strokeStyle='#fff';ctx.lineWidth=4
    ctx.beginPath();ctx.arc(0,0,24,0,Math.PI*2);ctx.fill();ctx.stroke()
    ctx.fillStyle='#fff'
    ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(12,11);ctx.lineTo(0,6);ctx.lineTo(-12,11);ctx.fill()
  }else{
    for(let x=-2;x<2;x++)for(let y=-1;y<1;y++){
      ctx.fillStyle=(x+y)%2?'#111e2f':'#fff';ctx.fillRect(x*8,y*8,8,8)
    }
  }
  ctx.restore()
  return coords
}
