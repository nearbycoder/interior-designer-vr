import * as abi from '../host/abi.js'
import {Camera} from '../web/src/camera.js'

function pose(x,y,z,yaw,pitch){
  const s=Math.sin(yaw/2),c=Math.cos(yaw/2),p=Math.sin(pitch/2),t=Math.cos(pitch/2)
  return [x,y,z,c*p,s*t,-s*p,c*t]
}

/** The 25 joints of a bare hand pointing forwards, palm down. `curl` closes the fingers; `lean` tips a raised thumb to the right. */
function fingers(side,x,y,z,curl,lean){
  const out=side?1:-1,list=[[x,y,z]]
  const bone=(from,length,[a,b,c])=>[from[0]+a*length,from[1]+b*length,from[2]+c*length]
  const up=lean===null?[-out*.6,0,-.8]:[Math.sin(lean),Math.cos(lean),0]
  let at=[x-out*.025,y,z-.03]
  list.push(at)
  for(const length of [.04,.034,.028])list.push(at=bone(at,length,up))
  for(let f=0;f<4;f++){
    const across=out*(-.03+f*.02)
    list.push([x+across*.6,y,z-.03],at=[x+across,y,z-.095])
    let bend=0
    for(const [length,share] of [[.045,1.4],[.026,1.7],[.022,.8]]){bend+=curl*share;list.push(at=bone(at,length,[0,-Math.sin(bend),-Math.cos(bend)]))}
  }
  return list
}

export function rig(g,mode=abi.MODE_VR) {
  let tick=0
  const camera=new Camera().face([0,1.33,0],[0,1.33,-1],88)
  camera.aspect=1
  return (hands=[],planes=[],height=1.33,look=0)=>{
    camera.face([0,height,0],[-Math.sin(look),height,-Math.cos(look)],88)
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
    for(const {side=1,yaw=0,pitch=0,x=0,y=1.33,z=0,trigger=0,squeeze=0,stick=[0,0],extra=0,bare=false,curl=.15,lean=null,tracked=abi.TRACKED_AIM|abi.TRACKED_GRIP} of hands){
      const at=abi.IN_HANDS+side*abi.HAND_STRIDE
      b.set([abi.HAND_CONTROLLER,tracked,extra+(trigger?1:0)+(squeeze?2:0),0,trigger,squeeze,...stick],at)
      b.set(pose(x,y,z,yaw,pitch),at+abi.HAND_GRIP)
      b.set(pose(x,y,z,yaw,pitch),at+abi.HAND_AIM)
      if(!bare)continue
      b[at+abi.HAND_KIND]=abi.HAND_TRACKED_HAND
      b[at+abi.HAND_TRACKED]|=abi.TRACKED_JOINTS
      fingers(side,x,y,z,curl,lean).forEach((p,i)=>b.set([...p,0,0,0,1,.008],at+abi.HAND_JOINTS+i*abi.JOINT_STRIDE))
    }
    b[abi.IN_PLANE_COUNT]=planes.length
    planes.forEach((p,i)=>b.set(p,abi.IN_PLANES+i*abi.PLANE_STRIDE))
    x.frame()
    return Array.from(x.out)
  }
}
