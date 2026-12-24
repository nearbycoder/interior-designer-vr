import * as abi from '../host/abi.js'
import {Camera} from '../web/src/camera.js'

function pose(x,y,z,yaw,pitch){
  const s=Math.sin(yaw/2),c=Math.cos(yaw/2),p=Math.sin(pitch/2),t=Math.cos(pitch/2)
  return [x,y,z,c*p,s*t,-s*p,c*t]
}

export function rig(g,mode=abi.MODE_VR) {
  let tick=0
  const camera=new Camera().face([0,1.33,0],[0,1.33,-1],88)
  camera.aspect=1
  return (hands=[],planes=[],height=1.33)=>{
    camera.face([0,height,0],[0,height,-1],88)
    const {x}=g
    const b=x.input
    b.fill(0)
    camera.write(b,tick++/90,1/90)
    b[abi.IN_VIEW_COUNT]=2
    b.copyWithin(abi.IN_VIEWS+abi.VIEW_STRIDE,abi.IN_VIEWS,abi.IN_VIEWS+abi.VIEW_STRIDE)
    b[abi.IN_MODE]=mode
    b[abi.IN_DEVICE]=abi.DEVICE_QUEST
    b[abi.IN_REFRESH_HZ]=90
    b[abi.IN_BLEND]=mode===abi.MODE_AR?abi.BLEND_ALPHA:0
    for(const {side=1,yaw=0,pitch=0,x=0,y=1.33,z=0,trigger=0,squeeze=0,stick=[0,0],extra=0} of hands){
      const at=abi.IN_HANDS+side*abi.HAND_STRIDE
      b.set([abi.HAND_CONTROLLER,abi.TRACKED_AIM|abi.TRACKED_GRIP,extra+(trigger?1:0)+(squeeze?2:0),0,trigger,squeeze,...stick],at)
      b.set(pose(x,y,z,yaw,pitch),at+abi.HAND_GRIP)
      b.set(pose(x,y,z,yaw,pitch),at+abi.HAND_AIM)
    }
    b[abi.IN_PLANE_COUNT]=planes.length
    planes.forEach((p,i)=>b.set(p,abi.IN_PLANES+i*abi.PLANE_STRIDE))
    x.frame()
    return Array.from(x.out)
  }
}
