import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const V = (x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const palette = new Map()
function tint(value){
  if (value?.isColor) return value
  if (!palette.has(value)) palette.set(value,new T.Color(value))
  return palette.get(value)
}
export function canvasTexture(w,h,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=8
  return texture
}
export const matte=(color,options)=>new T.MeshLambertMaterial({color,...options})
export const unlit=(color,options)=>new T.MeshBasicMaterial({color,...options})
export function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const item=new T.Mesh(geo,mat)
  item.position.set(x,y,z)
  parent.add(item)
  return item
}
export function box(parent,mat,x,y,z,w,h,d) {
  return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z)
}
export function rounded(parent,mat,x,y,z,w,h,l,r=.025) {
  return mesh(parent,new RoundedBoxGeometry(w,h,l,parent.userData.simple?1:2,r),mat,x,y,z)
}
export function cylinder(parent,mat,x,y,z,r,l,axis='z',seg=32) {
  const part=mesh(parent,new T.CylinderGeometry(r,r,l,seg),mat,x,y,z)
  if(axis==='z')part.rotation.x=Math.PI/2
  else part.rotation.z=Math.PI/2
  return part
}
export function surface(parent,mat,rows,reverse=false){
  const geo=new T.BufferGeometry(), positions=[], uv=[], indices=[]
  const m=rows.length, n=rows[0].length
  rows.forEach((row,i)=>row.forEach((pt,j)=>{
    positions.push(...pt)
    uv.push(j/(n-1),1-i/(m-1))
    if(i>0 && j>0){
      const a=i*n+j, b=a-1, c=a-n, d=c-1
      if(reverse) indices.push(d,b,a,d,a,c)
      else indices.push(d,c,a,d,a,b)
    }
  }))
  geo.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return mesh(parent,geo,mat)
}

// Merge the roadside into spatial batches so that hundreds of trees cost a few draw calls.
export class Batch {
  constructor() {this.coords=[]; this.colors=[]}
  tri(a,b,c,color) {
    this.coords.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    const {r,g,b:blue}=tint(color)
    this.colors.push(r,g,blue,r,g,blue,r,g,blue)
  }
  quad(a,b,c,d,color) {this.tri(a,b,d,color);this.tri(b,c,d,color)}
  block(center,w,h,l,color,yaw=0) {
    const x=V(Math.cos(yaw)*w/2,0,-Math.sin(yaw)*w/2)
    const z=V(Math.sin(yaw)*l/2,0,Math.cos(yaw)*l/2)
    const a=center.clone().sub(x).sub(z),b=center.clone().add(x).sub(z)
    const c=center.clone().add(x).add(z),d=center.clone().sub(x).add(z)
    for(const v of [a,b,c,d]) v.y-=h*.5
    const [e,f,g,k]=[a,b,c,d].map(v=>v.clone().add(V(0,h)))
    this.quad(a,e,f,b,color);this.quad(b,f,g,c,color)
    this.quad(c,g,k,d,color);this.quad(d,k,e,a,color)
    this.quad(e,k,g,f,color);this.quad(d,a,b,c,color)
  }
  rod(a,b,r1,r2,color,n=7) {
    const dir=b.clone().sub(a).normalize()
    const x=dir.clone().cross(Math.abs(dir.y)>.92?V(1):V(0,1)).normalize()
    const z=dir.clone().cross(x)
    let u,v
    for(let i=0;i<=n;i++){
      const angle=i*2*Math.PI/n
      const edge=x.clone().multiplyScalar(Math.cos(angle)).addScaledVector(z,Math.sin(angle))
      const p=a.clone().addScaledVector(edge,r1), q=b.clone().addScaledVector(edge,r2)
      if(i){
        this.quad(u,p,q,v,color)
        if(r2>0) this.tri(b,v,q,color)
        if(r1>0) this.tri(a,p,u,color)
      }
      u=p; v=q
    }
  }
  rock(center,rx,ry,rz,color,rng,n=7) {
    const ring=(y,r)=>Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n+y*.43, radius=r*(.85+rng()*.27)
      return center.clone().add(V(Math.cos(a)*rx*radius,ry*(y+rng()*.17),Math.sin(a)*rz*radius))
    })
    const low=ring(-.53,.79),mid=ring(.05,1),top=ring(.67,.57)
    const apex=center.clone().add(V(rx*.05,ry,0))
    for(let i=0;i<n;i++) {
      const k=(i+1)%n
      this.quad(low[i],mid[i],mid[k],low[k],color)
      this.quad(mid[i],top[i],top[k],mid[k],color)
      this.tri(top[i],apex,top[k],color)
    }
  }
  finish(parent,mat,casts=true){
    if(!this.coords.length) return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.coords,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    const m=mesh(parent,g,mat)
    m.receiveShadow=true; m.castShadow=casts
    this.coords=null; this.colors=null
    return m
  }
}
