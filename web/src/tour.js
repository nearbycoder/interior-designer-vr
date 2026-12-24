import { rad, lerp, clamp } from './camera.js'

// These paths are evaluated on the built room. Their distances adjust when a wall moves.
export function tourFrame(camera,r,plan,step,progress) {
  const t=clamp(progress,0,1)
  const ease=0.66*t+0.34*t*t*(3-2*t)
  const mix=(lo,hi)=>lerp(lo,hi,ease)
  const sign=[1,3,4].includes(r.sides[0].opening)?-1:1
  const pos=(x,y,z)=>[r.x+x*r.w*sign,Math.min(y,r.h-0.28),r.z+z*r.d*sign]
  const kitchen=r.use_id===1
  const large=r.use_id===0&&r.w>7.4
  const eye=kitchen?1.48:large?1.31:1.21
  if(step===2||step===3){
    camera.model(step===3?plan.rooms:[r],step===3)
    camera.yaw=mix(-46,-14)*rad
    camera.pitch=mix(-39,-31)*rad
    camera.radius*=mix(1.035,0.947)
    camera.axes()
    return
  }
  camera.mode=0
  camera.near=0.033
  if(step===1) {
    camera.face(pos(mix(-0.359,-0.232),mix(1.271,1.46),mix(0.317,0.419)),pos(mix(0.05,0.134),eye-0.103,-0.142),mix(57,54))
  } else if(step===4){
    camera.face(pos(mix(0.437,0.293),mix(1.41,1.32),mix(0.315,0.372)),pos(mix(-0.207,-0.059),1.24,-0.136),mix(51,58))
  } else {
    const a=large?0.244:-0.193,b=large?0.069:0.051
    camera.face(pos(mix(a,b),mix(1.57,kitchen?1.448:1.197),mix(0.455,0.401)),
      pos(mix(large?-0.087:0.055,large?0.025:-0.041),eye,mix(-0.124,-0.171)),mix(63,54))
  }
}
