import { ITEM } from './player.mjs'
/** Runs inside the page. Moves an emulated controller or hand the way an arm would. */
export async function installPlayer(page,hands=false){
  await page.evaluate(({hands,ITEM})=>{
    const game=document.querySelector('#game')
    const device=side=>hands?headset.hands[side]:headset.controllers[side]
    const until=n=>new Promise(done=>{const end=window.frames+n,step=()=>window.frames>=end?done():setTimeout(step,4);step()})
    const g=()=>game.session.a.g
    const local=([x,y,z])=>{
      const i=g().x.input,h=headset.quaternion,yaw=2*Math.atan2(i[12],i[14])-2*Math.atan2(h.y,h.w),c=Math.cos(yaw),s=Math.sin(yaw),dx=x-i[8],dz=z-i[10],p=headset.position
      return [c*dx-s*dz+p.x,y-i[9]+p.y,s*dx+c*dz+p.z]
    }
    const where=item=>{g().command('xr',24,item);const [x,y,z,shown]=g().args;return {at:[x,y,z],shown:!!shown}}
    const turn=(q,yaw,pitch,roll=0)=>{
      const a=Math.sin(yaw/2),b=Math.cos(yaw/2),c=Math.sin(pitch/2),d=Math.cos(pitch/2),e=Math.sin(roll/2),f=Math.cos(roll/2)
      const x=b*c,y=a*d,z=-a*c,w=b*d
      q.quaternion.set(x*f+y*e,y*f-x*e,z*f+w*e,w*f-z*e)
    }
    const press=async(value,side='right')=>{
      if(hands)headset.hands[side].updatePinchValue(value)
      else headset.controllers[side].updateButtonValue('trigger',value)
      await until(hands?12:3)
    }
    // The aim of a controller is not its grip, and a hand ray starts at the shoulder. Correct from what the game sees.
    const aim=async(world,side='right',roll=0,tries=hands?3:4)=>{
      const q=device(side)
      const slot=side==='right'?1:0
      const target=local(world)
      const from=[q.position.x,q.position.y,q.position.z]
      const d=target.map((v,i)=>v-from[i])
      let yaw=Math.atan2(-d[0],-d[2]),pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]))
      for(let i=0;i<tries;i++){
        turn(q,yaw,pitch,roll);await until(hands?14:5)
        const v=g().x.input,at=game.session.aimAt+slot*game.session.handStride
        const o=v.slice(at,at+3),[x,y,z,w]=v.slice(at+3,at+7)
        const f=[-2*(x*z+w*y),-2*(y*z-w*x),-(1-2*(x*x+y*y))]
        const t=target.map((v,i)=>v-o[i])
        yaw+=Math.atan2(-t[0],-t[2])-Math.atan2(-f[0],-f[2])
        pitch+=Math.atan2(t[1],Math.hypot(t[0],t[2]))-Math.atan2(f[1],Math.hypot(f[0],f[2]))
      }
      turn(q,yaw,pitch,roll);await until(hands&&tries>1?14:6)
    }
    const rest=(side='right')=>{const p=headset.position,q=device(side);q.position.set(p.x+(side==='right'?.19:-.19),p.y-.31,p.z-.27);turn(q,0,-.2)}
    // Close enough for a wide roller.
    const sweep=world=>aim(world,'right',0,1)
    window.player={sweep,ITEM,until,where,aim,press,rest,local,
      lesson(){g().command('xr',21);const [on,step,phase]=g().args;return {on:!!on,step,phase}},
      head:()=>[...g().x.input.slice(8,11)],
      plan:()=>g().read(),
      async tap(world){await aim(world);await press(1);await press(0)},
      async point(item,side='right'){await aim(where(item).at,side);await aim(where(item).at,side)},
      /** Puts a tool back by pressing over its empty place. */
      async stow(at){rest();await until(4);await aim(at);await aim(at);await press(1);await press(0);await until(6)},
      async take(item,side='right'){rest(side);await until(4);await this.point(item,side);await press(1,side);await press(0,side);await until(6)},
      look(yaw,pitch){turn(headset,yaw,pitch)}}
    rest('left');rest('right')
  },{hands,ITEM})
}
