import * as a from '../../host/abi.js'

export const clamp = (v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const rad = Math.PI / 180
export const dot = (u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2]
export const difference = (u,v)=>[u[0]-v[0],u[1]-v[1],u[2]-v[2]]
export const scaledAdd = (p,v,d)=>[p[0]+d*v[0],p[1]+d*v[1],p[2]+d*v[2]]
export const normalized = v=>{const length=Math.hypot(...v)||1;return v.map(x=>x/length)}
export const lerp = (a,b,t)=>a+(b-a)*t
export function bounds(rooms) {
  const x0=Math.min(...rooms.map(r=>r.x-r.w/2)),x1=Math.max(...rooms.map(r=>r.x+r.w/2))
  const z0=Math.min(...rooms.map(r=>r.z-r.d/2)),z1=Math.max(...rooms.map(r=>r.z+r.d/2))
  return {x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,h:Math.max(...rooms.map(r=>r.h)),x0,x1,z0,z1}
}

// Mirror Room.staging_side when framing a photo without a running simulation.
export function roomFrame(r) {
  const wall=r.sides.map(s=>s.opening)
  const through=[1,3,4].includes(wall[0])
  let side=0
  if(through||r.use_id===2&&wall[0]!==0){
    const options=[2,3,1]
    side=options.find(k=>wall[k]===0)??(through?options.find(k=>[2,5].includes(wall[k]))??2:0)
  }
  const w=side%2?r.d:r.w,d=side%2?r.w:r.d
  function map(u,h,v){
    return [r.x+[u,-v,-u,v][side],h,r.z+[v,u,-v,-u][side]]
  }
  return {w,d,map,side}
}

export class Camera {
  constructor(){
    this.pos=[0,1.5,2.5]
    this.yaw=0
    this.pitch=-0.12
    this.fov=58
    this.aspect=1.6
    this.near=0.035
    this.far=210
    this.mode=0
    this.center=[0,0,0]
    this.radius=8
    this.shift=0
    this.shiftY=0
    this.fitWidth=1
    this.fitHeight=1
    this.orbit=false
    this.axes()
  }
  axes() {
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw),t=Math.sin(this.pitch),v=Math.cos(this.pitch)
    this.forward=[s*v,t,-c*v]
    this.right=[c,0,s]
    this.up=[-s*t,v,c*t]
    this.spread=Math.tan(this.fov*rad/2)
    if(this.orbit)this.pos=scaledAdd(this.center,this.forward,-this.radius)
    return this
  }
  face(pos,target,fov=this.fov){
    this.pos=pos
    const [x,y,z]=difference(target,pos)
    this.yaw=Math.atan2(x,-z)
    this.pitch=Math.atan2(y,Math.hypot(x,z))
    this.fov=fov
    this.orbit=false
    return this.axes()
  }
  room(r,game=null,before=false) {
    this.mode=0
    this.near=0.035
    const narrow=this.aspect<1.1
    const {map,w,d}=roomFrame(r)
    const large=r.use_id===0 && w>7.4
    const k=large?0.175:narrow?-0.121:-0.161
    const high=large?1.33:Math.min(1.49,r.h*0.49)
    const eyeline=large?1.287:r.use_id===1?1.346:1.13
    const start=map(w*k,high,d/2-0.312)
    const target=map(w*(large?-0.064:0.033),eyeline,-d*0.139)
    if(game && !game.command('tripod',start[0],start[2],+before,0.18)){
      const [x,z]=game.args
      if(Math.hypot(target[0]-x,target[2]-z)<0.38){
        // Tight rooms may leave a single clear spot right by the target.
        target[0]+=x-start[0]
        target[2]+=z-start[2]
      }
      start[0]=x
      start[2]=z
    }
    return this.face(start,target,narrow?72:large?63:60)
  }
  model(rooms,whole=false) {
    this.mode=whole?2:1
    this.orbit=true
    this.near=0.06
    const b=bounds(rooms)
    this.center=[b.x,b.h*0.29,b.z]
    this.yaw=-26*rad
    this.pitch=-38*rad
    this.fov=39
    this.radius=this.fit(b,1.255)
    return this.axes()
  }
  product(info,angle=-0.49,pitch=-0.31){
    this.mode=5
    this.near=0.005
    this.orbit=true
    this.center=[0,info.h*0.48,0]
    this.pitch=pitch
    this.yaw=angle
    this.fov=23
    this.radius=this.fit(info,1.11)
    return this.axes()
  }
  // Tight fit from the 8 projected corners, including depth foreshortening.
  fit({w,h,d},padding=1) {
    this.axes()
    let dist=0
    for(const x of [-w/2,w/2])for(const z of [-d/2,d/2])for(const y of [-this.center[1],h-this.center[1]]) {
      const p=[x,y,z]
      const half=Math.max(Math.abs(dot(p,this.right))/(this.aspect*this.fitWidth),Math.abs(dot(p,this.up))/this.fitHeight)
      dist=Math.max(dist,half*padding/this.spread-dot(p,this.forward))
    }
    return dist
  }
  cut() {
    if(!this.orbit)return 0
    const x=-Math.sin(this.yaw),z=Math.cos(this.yaw)
    return (z>0.08?4:z< -0.08?1:0)|(x>0.08?2:x< -0.08?8:0)
  }
  ray(u,v) {
    const dx=(u*2-1+this.shift)*this.spread*this.aspect
    const dy=(1-v*2+this.shiftY)*this.spread
    return normalized(scaledAdd(scaledAdd(this.forward,this.right,dx),this.up,dy))
  }
  project(position) {
    const q=difference(position,this.pos),depth=dot(q,this.forward)
    return [(1-this.shift+dot(q,this.right)/(depth*this.spread*this.aspect))/2,
      (1+this.shiftY-dot(q,this.up)/(depth*this.spread))/2,depth]
  }
  floor(u,v,y=0) {
    const dir=this.ray(u,v)
    if(Math.abs(dir[1])<0.00001)return null
    const t=(y-this.pos[1])/dir[1]
    return t>0?scaledAdd(this.pos,dir,t):null
  }
  write(input,seconds,dt){
    this.axes()
    input[a.IN_TIME]=seconds
    input[a.IN_DT]=dt
    input[a.IN_VIEW_COUNT]=1
    input[a.IN_DEVICE]=a.DEVICE_DESKTOP
    input[a.IN_MODE]=a.MODE_FLAT
    input[a.IN_BLEND]=a.BLEND_OPAQUE
    input.set(this.pos,a.IN_HEAD)
    const s=Math.sin(-this.yaw/2),c=Math.cos(this.yaw/2),p=Math.sin(this.pitch/2),cp=Math.cos(this.pitch/2)
    input.set([c*p,s*cp,-s*p,c*cp],a.IN_HEAD+3)
    const {right:r,up:u,forward:f,pos,near,far,spread,aspect}=this
    const o=a.IN_VIEWS
    input.set([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(pos,r),-dot(pos,u),dot(pos,f),1],o)
    input.set([1/(spread*aspect),0,0,0, 0,1/spread,0,0, this.shift,this.shiftY,(near+far)/(near-far),-1, 0,0,2*near*far/(near-far),0],o+16)
  }
}
