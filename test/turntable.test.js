import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {Turntable,lensDistance,lensSlope} from '../src/turntable.js'
import {cars} from '../src/garage.js'

const frame=(view,aspect=1.6,car=cars[0])=>view.step(1,aspect,car.scale)
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' ≠ '+b)

// Independently project the physical chassis through Three.js to catch wrong
// signs in the turntable, camera offsets, portrait crop and extreme panning.
function project(view,aspect,car){
  const {angle,span,aim,anchor}=frame(view,aspect,car)
  const camera=new PerspectiveCamera(2*Math.atan(span/(2*lensDistance*aspect))*180/Math.PI,aspect,.1,35)
  const [x,y,z]=aim
  camera.position.set(x,y+lensDistance*lensSlope,z+lensDistance)
  camera.lookAt(x,y,z)
  camera.setViewOffset(1000*aspect,1000,(.5-anchor.x)*1000*aspect,(.5-anchor.y)*1000,1000*aspect,1000)
  camera.updateMatrixWorld()
  return (x,y,z)=>new Vector3(x,y,z).multiply(new Vector3(...car.scale))
    .applyAxisAngle(new Vector3(0,1,0),-angle).project(camera)
}

test('manual drag takes over from a turning platform and entering inspection preserves direction',()=>{
  const v=new Turntable(),start=v.pose.angle
  v.spin()
  for(let n=0;n<600;n++)v.step(1/30,1.6,cars[0].scale)
  assert.ok(v.pose.angle>start+5)
  const pose=v.pose.angle
  v.turn(.4,true)
  assert.equal(v.auto,false)
  v.focus('whole',true)
  assert.ok(v.expanded)
  close(frame(v).angle,pose+.4)
  v.reset(true)
  assert.ok(!v.expanded&&!v.auto)
  close(Math.cos(v.pose.angle),Math.cos(start))
  close(v.pose.zoom,1)
})

test('pausing auto rotation stops motion and shot transitions take the short arc',()=>{
  const v=new Turntable()
  v.spin()
  for(let i=0;i<100;i++)v.step(.05,1.6,cars[0].scale)
  v.spin()
  const angle=v.pose.angle
  close(frame(v).angle,angle)
  v.turn(-13*Math.PI,true)
  for(const shot of ['rear','front','rim','side','whole']){
    v.focus(shot)
    assert.ok(Math.abs(v.goal.angle-v.pose.angle)<=Math.PI)
    frame(v)
  }
})

test('zoom is bounded and the workshop keeps its own layout',()=>{
  const v=new Turntable()
  for(const tuning of [true,false]){
    v.tuning=tuning
    v.zoom(20)
    assert.equal(v.expanded,!tuning)
    assert.equal(v.goal.zoom,5)
    v.pan(.23,-.4)
    v.zoom(.001)
    assert.equal(v.goal.zoom,1)
    assert.ok(!v.goal.px&&!v.goal.py&&!v.expanded)
  }
})

test('model-specific lamp, rim and tail targets remain central at all aspect ratios',()=>{
  const v=new Turntable()
  for(const car of cars)for(const aspect of [.46,.75,1.3,1.78,2.18]){
    for(const [shot,point] of [['rim',[1,.4,-1.397]],['front',[.61,.62,-2.31]],['rear',[.62,.844,2.31]]]){
      v.focus(shot)
      const pos=project(v,aspect,car)(...point)
      assert.ok(Math.abs(pos.x)<.52&&Math.abs(pos.y)<.51,car.id+' '+shot+' '+aspect)
    }
  }
})

test('side preset centers the complete profile for both phone and desktop screens',()=>{
  for(const aspect of [1.33,1.5,1.78,2.18,2.33])for(const car of cars){
    const view=new Turntable()
    frame(view,aspect,car)
    view.focus('side')
    const screen=project(view,aspect,car)
    close(Math.sin(view.pose.angle),1)
    for(const z of [-2.39,2.44])for(const y of [.19,1.05]){
      const edge=screen(.98,y,z)
      assert.ok(Math.abs(edge.x)<1&&Math.abs(edge.y)<1,car.id+' '+aspect)
    }
  }
})

test('changing from a wide screen to a tablet retains the full side view',()=>{
  for(const car of cars){
    const v=new Turntable()
    frame(v,2.4,car)
    v.focus('side')
    for(const aspect of [2.4,1.33,1.75,2.4]){
      const screen=project(v,aspect,car)
      for(const x of [-1,1])for(const z of [-2.39,2.44]){
        assert.ok(Math.abs(screen(x,.85,z).x)<1,car.id+' '+aspect)
      }
    }
  }
})

test('each stock car stays beside the mobile workshop controls throughout a turn',()=>{
  for(const rail of [.40,.44,.48,.50]){
    const v=new Turntable()
    v.tuning=true
    v.rail=rail
    for(const car of cars)for(let j=0;j<24;j++){
      v.turn(Math.PI/12,true)
      const screen=project(v,1.5,car)
      for(const x of [-1.04,1.04])for(const z of [-2.26,2.32]){
        const edge=(screen(x,.47,z).x+1)/2
        assert.ok(edge>=rail&&edge<1,[rail,car.id,j,edge].join(' '))
      }
    }
  }
})

test('all four models fit at every angle in whole-car view, including a narrow viewport',()=>{
  const v=new Turntable()
  for(const aspect of [.46,.75,1.6,2.18]){
    frame(v,aspect)
    v.focus('whole')
    for(const car of cars)for(let j=0;j<24;j++){
      v.turn(Math.PI/12,true)
      const screen=project(v,aspect,car)
      for(const x of [-1.04,1.04])for(const z of [-2.26,2.32]){
        const edge=screen(x,.47,z)
        assert.ok(Math.abs(edge.x)<1&&Math.abs(edge.y)<1,[aspect,car.id,j,edge.x,edge.y].join(' '))
      }
    }
  }
})

test('extreme panning at 5× cannot lose the vehicle when rotated to any side',()=>{
  for(const car of cars)for(const aspect of [.46,1.6,2.18]){
    const v=new Turntable()
    v.zoom(5)
    for(let a=0;a<12;a++){
      v.turn(Math.PI/6,true)
      for(const dx of [-20,20])for(const dy of [-20,20]){
        v.pan(dx,dy)
        const screen=project(v,aspect,car)
        let inside=false
        for(let i=-5;i<=5;i++)for(let j=-2;j<=2;j++)for(const h of [.36,.62,.79]){
          const pos=screen(.414*j,h,.407*i)
          if(Math.abs(pos.x)<.73&&Math.abs(pos.y)<.73)inside=true
        }
        assert.ok(inside,[car.id,aspect,a,dx,dy].join(' '))
      }
    }
  }
})
