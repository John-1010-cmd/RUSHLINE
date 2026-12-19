import {test,beforeEach,afterEach} from 'node:test'
import assert from 'node:assert/strict'
import {course,LENGTH,sample,at,shortcuts,jumps,routeScale,setRoute} from '../src/track.js'

beforeEach(()=>setRoute('ridge'))
afterEach(()=>setRoute('coast'))

// Integrate changes in heading instead of counting spline vertices. Flatten
// tiny wiggles and only count turns that actually change the racing line.
function turns(start,end,cut){
  let angle=0
  const bends=[]
  for(let d=start;d<end;d++){
    const a=sample(d,cut),b=sample(d+1,cut)
    const step=Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz)
    if(Math.abs(step)<.001)continue
    if(step*angle<0){
      if(Math.abs(angle)>.45)bends.push(angle)
      angle=0
    }
    angle+=step
  }
  if(Math.abs(angle)>.45)bends.push(angle)
  return bends
}

test('the new canyon has sustained sweepers, hairpins and switchbacks on both approaches',()=>{
  assert.notEqual(course.key,'rushline:crimson-ridge:1')
  assert.ok(LENGTH>8000&&LENGTH<8500)
  const bends=turns(0,LENGTH,false)
  assert.ok(bends.filter(a=>Math.abs(a)>2.8).length>=7)
  assert.ok(bends.filter(a=>Math.abs(a)>1&&Math.abs(a)<2.8).length>=12)
  assert.ok(bends.some((a,i)=>Math.abs(a)>2.7&&a*bends[i+1]<-6&&bends[i+1]*bends[i+2]<-6))
  for(const lip of jumps){
    for(let d=-80;d<=190;d++){
      assert.ok(Math.abs(sample(lip+d).k)<.0002)
      if(d>=0&&d<=140)assert.ok(Math.abs(sample(lip+d).slope)<.001)
    }
  }
})

test('opposite forks are coplanar and symmetric while a car can still switch lines',()=>{
  assert.deepEqual(shortcuts.map(f=>f.side),[1,-1])
  for(const f of shortcuts){
    for(const [origin,sign] of [[f.start,1],[f.end,-1]]){
      const q=sample(origin)
      for(let i=-15;i<=60;i++){
        const d=origin+sign*i
        const a=sample(d),b=sample(d,true)
        assert.equal(routeScale(d,true),1)
        assert.ok(Math.abs(a.x-b.x)<.01&&Math.abs(a.y-b.y)<.01)
        assert.ok(Math.abs(a.y-q.y)<.01)
        assert.ok(Math.abs(a.z+b.z-2*q.z)<.01)
        assert.ok(Math.abs(a.tz+b.tz)<.004)
        if(i<0)assert.ok(Math.abs(a.tz)<.001)
        if(i>=10)assert.ok((b.z-a.z)*q.tx*f.side>0)
        if(i===45)assert.ok(b.z-a.z>11&&b.z-a.z<12.5)
      }
    }
  }
})

test('each alternate route is a shorter, independently curved line with physical distance preserved',()=>{
  for(const f of shortcuts){
    const bends=turns(f.start,f.end,true)
    assert.ok(bends.length>=4&&Math.min(...bends)<-.8&&Math.max(...bends)>.8)
    let distance=0
    for(let d=f.start;d<f.end;d+=.5){
      const next=Math.min(d+.5,f.end),scale=routeScale((d+next)/2,true)
      assert.ok(scale>.45&&scale<=1)
      const step=at(sample(d,true)).distanceTo(at(sample(next,true)))
      assert.ok(Math.abs(step-(next-d)*scale)<.002)
      distance+=step
    }
    assert.ok(f.saved>110&&Math.abs(f.end-f.start-distance-f.saved)<.1)
  }
})

test('the canyon lanes clear one another outside the two intentional junctions',()=>{
  // Check every 3 m against non-neighbouring segments in nearby spatial cells.
  const cells=new Map()
  function check(d,cut){
    const {x,z}=sample(d,cut)
    const a=Math.floor(x/24),b=Math.floor(z/24)
    for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
      const nearby=cells.get(i+','+j)
      if(!nearby)continue
      for(const p of nearby){
        const gap=Math.abs(d-p.d)
        if(gap<65||LENGTH-gap<65)continue
        assert.ok((x-p.x)**2+(z-p.z)**2>24**2,'lane conflict near '+d+' and '+p.d)
      }
    }
    const key=a+','+b
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push({x,z,d})
  }
  for(let d=0;d<LENGTH;d+=3)check(d,false)
  for(const f of shortcuts)for(let d=f.start;d<f.end;d+=3)check(d,true)
})
