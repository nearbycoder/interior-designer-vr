import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Player, ITEM } from './player.mjs'
import * as abi from '../host/abi.js'
const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const near=(a,b,by=0.02)=>assert.ok(Math.abs(a-b)<by,a+' is not close to '+b)
const comfort=(p,{pace=1.4,eye=0,arm=1,sharp=0,turn=30}={})=>p.g.command('comfort',12,turn,pace,eye,0.05,1,0,0x123456,0,1,1,0,arm,sharp)
/** Two rooms side by side with an open doorway between them. */
async function house(options){
  const p=await Player.load(module),{g}=p
  comfort(p,options)
  g.command('lesson',1);p.frame(3);g.command('lesson',0);p.frame(3)
  return p
}
const push=(p,side,x,y,frames,extra=0)=>{p.set(side,{stick:[x,y],extra});p.frame(frames);p.set(side,{stick:[0,0],extra:0});p.frame(20)}

test('the left stick walks where the player looks and the right one turns',async()=>{
  const p=await house()
  const [x,y,z]=p.head()
  push(p,0,0,-1,45)
  const a=p.head()
  near(a[0],x);near(a[1],y,1e-4)
  assert.ok(z-a[2]>0.55&&z-a[2]<0.95,'half a second at a relaxed pace: '+(z-a[2]))
  push(p,1,1,0,10)
  const b=p.head()
  near(b[0],a[0]);near(b[2],a[2])
  // Turned 30 degrees to the right, so forwards now also leads east.
  push(p,0,0,-1,20)
  const c=p.head()
  assert.ok(c[0]-b[0]>0.09&&c[2]<b[2])
  near((c[0]-b[0])/(b[2]-c[2]),Math.tan(Math.PI/6),0.05)
  p.g.free()
})

test('clicking the stick hurries until it is let go',async()=>{
  const walked=async extra=>{
    const p=await house()
    const from=p.head()[2]
    p.set(0,{stick:[0,-1],extra});p.frame(3);p.set(0,{extra:0});p.frame(42)
    const far=from-p.head()[2]
    p.g.free()
    return far
  }
  near(await walked(4)/await walked(0),1.8,0.12)
})

test('walls and furniture stop a walk, and the view softens only while it slides',async()=>{
  const p=await house()
  p.set(0,{stick:[-1,0]});p.frame(20)
  assert.ok(p.fit().narrow>0.3)
  p.frame(400)
  const x=p.head()[0]
  assert.ok(x>-2.7&&x<-2.3,'stopped by the west wall at '+x)
  assert.ok(p.fit().narrow<0.02,'nothing slides against a wall')
  p.g.free()
  const q=await house({sharp:1})
  q.set(0,{stick:[0,-1]});q.frame(20)
  assert.equal(q.fit().narrow,0)
  q.g.free()
})

test('teleport only keeps the sticks from walking',async()=>{
  const p=await house({pace:0}),from=p.head()
  push(p,0,0,-1,60)
  assert.deepEqual(p.head(),from)
  p.g.free()
})

test('the free hand walks while the other one carries a piece',async()=>{
  const p=await house(),{g}=p
  g.command('xr',25,0)
  const v=g.read().pieces[0]
  p.rest();p.aim(1,[v.x,0.4,v.z])
  p.set(1,{trigger:1});p.frame(4)
  assert.ok(p.out[26]&32,'holding the armchair')
  const from=p.head()
  p.set(0,{stick:[-1,0]});p.frame(60);p.set(0,{stick:[0,0]});p.frame(10)
  const to=p.head()
  assert.ok(from[0]-to[0]>0.6)
  p.set(1,{trigger:0});p.frame(4)
  const now=g.read().pieces.find(n=>n.id===v.id)
  near(v.x-now.x,from[0]-to[0],0.12)
  g.free()
})

test('one controller alone walks and turns',async()=>{
  const p=await house()
  p.hands=[{side:1,x:0.2,y:1,z:-0.22,stick:[0,0]}]
  p.frame(30)
  const from=p.head()
  p.hands[0].stick=[0,-1];p.frame(45);p.hands[0].stick=[0,0];p.frame(20)
  assert.ok(from[2]-p.head()[2]>0.5)
  const turned=()=>2*Math.atan2(p.g.x.input[abi.IN_HEAD+4],p.g.x.input[abi.IN_HEAD+6])
  const yaw=turned()
  p.hands[0].stick=[1,0];p.frame(10)
  near(yaw-turned(),Math.PI/6,0.01)
  p.g.free()
})

test('eye height follows the player, or stays where they set it',async()=>{
  const p=await house()
  near(p.head()[1],1.55,1e-3)
  // Getting up from the chair does not make a giant.
  p.height=1.72;p.frame(200)
  near(p.head()[1],1.72,2e-3)
  // Crouching is real.
  p.height=1.1;p.frame(120)
  near(p.head()[1],1.1,0.01)
  p.height=1.72;p.frame(30)
  comfort(p,{eye:1.2});p.frame(90)
  near(p.head()[1],1.2,2e-3)
  comfort(p,{eye:0});p.frame(90)
  near(p.head()[1],1.72,2e-3)
  p.g.free()
})

test('a longer reach picks up what the arm itself cannot touch',async()=>{
  for(const arm of [1,1.75]){
    const p=await house({arm}),{g}=p
    const hammer=p.where(ITEM.hammer)
    assert.ok(hammer.shown)
    const [x,y,z]=p.local(hammer.at)
    // Two thirds of the way from the shoulder to the hammer, pointing up and away from it.
    const s=[0.17,1.08,0],t=0.72
    p.set(1,{x:s[0]+(x-s[0])*t,y:s[1]+(y-s[1])*t,z:s[2]+(z-s[2])*t,yaw:-1.5,pitch:1.2});p.frame(6)
    p.set(1,{squeeze:1});p.frame(3);p.set(1,{squeeze:0});p.frame(3)
    assert.equal(p.out[26]>>8&15,arm>1?7:0,'reach '+arm)
    g.free()
  }
})

test('the stick alone leads through every room of an empty house',async()=>{
  const p=await Player.load(module),{g}=p
  assert.equal(g.command('begin',1,5,0,4,2,99),0)
  comfort(p);g.command('xr',1);g.command('xr',25,0);p.frame(5)
  const {rooms}=g.read()
  const side=(a,b)=>{
    const dx=b.x-a.x,dz=b.z-a.z
    if(Math.abs(Math.abs(dx)-(a.w+b.w)/2)<0.2&&Math.abs(dz)<(a.d+b.d)/2-0.8)return dx>0?1:3
    if(Math.abs(Math.abs(dz)-(a.d+b.d)/2)<0.2&&Math.abs(dx)<(a.w+b.w)/2-0.8)return dz>0?2:0
  }
  const walkTo=(x,z,what)=>{
    for(let i=0;i<900;i++){
      const [hx,,hz]=p.head(),dx=x-hx,dz=z-hz,n=Math.hypot(dx,dz)
      if(n<0.1){p.set(0,{stick:[0,0]});p.frame(8);return}
      const [,,,,qy,,qw]=g.x.input.subarray(abi.IN_HEAD),yaw=2*Math.atan2(qy,qw),c=Math.cos(yaw),s=Math.sin(yaw),speed=Math.min(1,0.35+n)
      p.set(0,{stick:[(c*dx-s*dz)/n*speed,(s*dx+c*dz)/n*speed]})
    }
    assert.fail('never reached '+what)
  }
  const seen=new Set([g.status().room]),visit=i=>{
    rooms.forEach((b,j)=>{
      const a=rooms[i],k=side(a,b)
      if(seen.has(j)||k===undefined||![1,3,4].includes(a.sides[k].opening))return
      seen.add(j)
      const door=k%2?[a.x+(k===1?1:-1)*a.w/2,a.z]:[a.x,a.z+(k===2?1:-1)*a.d/2]
      walkTo(a.x,a.z,'the middle of room '+i);walkTo(...door,'the door to room '+j);walkTo(b.x,b.z,'room '+j)
      assert.equal(g.status().room,j)
      visit(j)
      walkTo(b.x,b.z,'room '+j);walkTo(...door,'the door back');walkTo(a.x,a.z,'room '+i)
    })
  }
  visit(g.status().room)
  assert.equal(seen.size,rooms.length)
  g.free()
})

const heading=p=>{p.frame();const q=p.g.x.input.subarray(abi.IN_HEAD+4,abi.IN_HEAD+7);return 2*Math.atan2(q[0],q[2])}
/** Both arms swing like someone out for a stroll, `apart` radians out of step. */
function stroll(p,frames,apart=Math.PI){
  for(let i=0;i<frames;i++){
    const at=side=>.17*Math.sin(i/90*Math.PI*2*1.1+(side?apart:0))
    for(const side of [0,1])p.set(side,{bare:true,x:side?.2:-.2,y:.86+Math.abs(at(side))*.1,z:-.12+at(side),pitch:0,curl:.5})
    p.frame()
  }
}
test('bare hands walk by swinging both arms and stop when the arms do',async()=>{
  const p=await house()
  stroll(p,1)
  const from=p.head()
  stroll(p,180)
  const to=p.head()
  assert.ok(from[2]-to[2]>.8,'walked forwards: '+(from[2]-to[2]))
  near(to[0],from[0],.25)
  p.frame(40)
  const rest=p.head();p.frame(30)
  assert.deepEqual(p.head(),rest)
})
test('a seated jog starts straight ahead while looking to either side of the room',async()=>{
  for(const look of [-1.2,1.2]){
    const p=await house(),{g}=p
    const [x,,z]=p.head()
    for(let i=-30;i<=90;i++){
      const t=Math.max(0,i/90)
      for(const side of [0,1]){
        const reach=(side?-1:1)*.17*Math.sin(t*2*Math.PI*1.2)
        p.set(side,{bare:true,x:side?.23:-.23,y:.85+.4*reach,z:-.2-reach,pitch:0,curl:.5})
      }
      p.step(p.hands,[],p.height,look*Math.sin(t*1.7))
    }
    const [tx,,tz]=g.x.input.subarray(abi.IN_HEAD)
    assert.ok(z-tz>.4,'forward travel after a second: '+(z-tz))
    near(tx,x,.1)
    g.free()
  }
})
test('recentering during a jog does not slide the player past the arrival point',async()=>{
  const p=await house(),{g}=p
  const start=p.head()
  stroll(p,105)
  assert.ok(start[2]-p.head()[2]>.2)
  g.command('xr',1)
  const arrival=p.head()
  p.frame(45)
  assert.deepEqual(p.head(),arrival)
  g.free()
})
test('arms that move together, or a walk set to teleport only, go nowhere',async()=>{
  for(const [options,apart] of [[{},0],[{pace:0},Math.PI]]){
    const p=await house(options)
    stroll(p,1)
    const from=p.head()
    stroll(p,150,apart)
    const to=p.head()
    near(to[0],from[0],1e-3);near(to[2],from[2],1e-3)
  }
})
test('a raised thumb turns the way it leans, and not while it stands up straight',async()=>{
  const p=await house()
  p.set(0,{bare:true});p.set(1,{bare:true,curl:1,lean:0});p.frame(60)
  const from=heading(p)
  p.set(1,{lean:.6});p.frame(20)
  const right=heading(p)
  near(right,from-Math.PI/6,.02)
  p.set(1,{lean:0});p.frame(20)
  near(heading(p),right,1e-3)
  p.set(1,{lean:-.6});p.frame(20)
  near(heading(p),from,.02)
})
