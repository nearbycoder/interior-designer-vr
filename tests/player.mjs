import { Studio } from '../web/src/studio.js'
import * as abi from '../host/abi.js'
import { rig } from './rig.mjs'

export const ITEM=Object.freeze({house:2,book:3,hammer:4,roller:5,tape:6,tablet:7,figure:8,undo:9,redo:10,arc:11,sun:12,skip:13,key:14,bell:15,rack:16,palette:17,arrows:18,minis:24,held:32,ghost:33,wells:34,beacon:42,marker:43,card:48,toast:49,labels:50,job:46,leave:47,folders:84})
const rest=side=>({side,x:side?0.2:-0.2,y:1.0,z:-0.22,pitch:0.1})

/** Plays with controllers in front of a seated head, the way a person does: reach, point, press. */
export class Player {
  constructor(g,mode=abi.MODE_VR){
    this.g=g
    this.step=rig(g,mode)
    this.hands=[rest(0),rest(1)]
    this.events=[]
    this.height=1.33
  }
  static async load(module,mode){
    const g=await Studio.load(module)
    g.command('comfort',12,30,0,0,0.05,1,0,0x123456,0,1,1)
    return new Player(g,mode)
  }
  frame(n=1){
    let out
    for(let i=0;i<n;i++){
      out=this.step(this.hands,[],this.height)
      if(out[21])this.events.push({kind:out[21],code:out[28],hand:out[25],u:out[22],v:out[23]})
      this.out=out
    }
    return out
  }
  set(side,pose){Object.assign(this.hands[side],pose)}
  /** World to the player's own space. A frame leaves the head's place in the world in the input. */
  local([x,y,z]){
    const [px,py,pz,,qy,,qw]=this.g.x.input.subarray(abi.IN_HEAD,abi.IN_HEAD+7)
    const yaw=2*Math.atan2(qy,qw),dx=x-px,dz=z-pz,c=Math.cos(yaw),s=Math.sin(yaw)
    return [c*dx-s*dz,y-py+this.height,s*dx+c*dz]
  }
  where(item){
    this.g.command('xr',24,item)
    const [x,y,z,shown]=this.g.args
    return {at:[x,y,z],shown:!!shown}
  }
  aim(side,world){
    const h=this.hands[side],[x,y,z]=this.local(world)
    const dx=x-h.x,dy=y-h.y,dz=z-h.z
    this.set(side,{yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))})
    this.frame(8)
  }
  point(side,item){
    for(let i=0;i<3;i++)this.aim(side,this.where(item).at)
  }
  reach(side,world){
    const [x,y,z]=this.local(world)
    this.set(side,{x,y,z,yaw:0,pitch:0})
    this.frame(3)
  }
  press(side=1,button='trigger',hold=2){
    this.set(side,{[button]:1});this.frame(hold)
    this.set(side,{[button]:0});return this.frame(2)
  }
  fit(){this.g.command('xr',26);const [eye,arm,view,tracked,narrow]=this.g.args;return {eye,arm,view,tracked,narrow}}
  /** The head in the world after a frame. */
  head(){this.frame();return [...this.g.x.input.subarray(abi.IN_HEAD,abi.IN_HEAD+3)]}
  rest(side=1){this.hands[side]=rest(side);this.frame(2)}
  lesson(){
    this.g.command('xr',21)
    const [on,step,phase,time,skip,junk,chair,lamp]=this.g.args
    return {on:!!on,step,phase,time,skip,junk,chair,lamp}
  }
  grab(side,item){this.rest(side);this.point(side,item);this.press(side)}
}
