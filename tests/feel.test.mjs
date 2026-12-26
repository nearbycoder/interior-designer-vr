import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Player, ITEM } from './player.mjs'
import * as abi from '../host/abi.js'
const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const load=async(tray=false)=>{
  const p=await Player.load(module)
  p.g.command('begin',1,5,0,4,1,99);p.g.command('xr',1);p.frame(80)
  if(!tray){p.g.command('xr',25,0);p.frame(30)}
  return p
}
/** The nearest loose piece of the room, and a way to look it up again. */
function pick(p){
  const plan=p.g.read(),r=plan.rooms[0],h=p.head()
  const far=v=>Math.hypot(r.x+v.x-h[0],r.z+v.z-h[2])
  const v=plan.pieces.filter(v=>v.room===0&&v.y<.05&&v.h>.4&&v.w<1.4&&!v.locked).sort((a,b)=>far(a)-far(b))[0]
  return {v,at:[r.x+v.x,v.h*.6,r.z+v.z],now:()=>p.g.read().pieces.find(o=>o.id===v.id)}
}
const sounds=p=>{const {x}=p.g,list=[];for(let i=0;i<x.out[abi.OUT_EVENTS];i++)if(x.events[i*abi.EVENT_STRIDE]===abi.EVENT_SOUND)list.push(x.events[i*abi.EVENT_STRIDE+1]);return list}
/** Frames in which the room and its cached light were drawn again. */
const redraws=(p,n,each=()=>{})=>{let count=0,id=p.out[18];for(let i=0;i<n;i++){each(i);p.frame();if(p.out[18]!==id)count++;id=p.out[18]}return count}

test('a carried piece never redraws the room, however far it goes',async()=>{
  const p=await load(),{at,now,v}=pick(p)
  p.aim(1,at);p.set(1,{trigger:1});p.frame(4)
  const yaw=p.hands[1].yaw
  assert.ok(redraws(p,90,i=>p.set(1,{yaw:yaw+i*.002}))<=1,'one redraw takes it out of the room')
  assert.equal(redraws(p,60,i=>p.set(1,{yaw:yaw+.18-i*.001})),0)
  assert.ok(p.where(ITEM.ghost).shown)
  p.set(1,{trigger:0})
  let heard=[]
  assert.ok(redraws(p,40,()=>{if(p.out)heard.push(...sounds(p))})<=1,'one redraw puts it back')
  heard.push(...sounds(p))
  const impacts=heard.filter(id=>[83,84,73,abi.SND_DROP].includes(id))
  assert.equal(impacts.length,1,'a carried piece lands once')
  assert.ok([83,84].includes(impacts[0]),'aided placement snaps into place')
  assert.ok(!p.where(ITEM.ghost).shown)
  assert.ok(Math.hypot(now().x-v.x,now().z-v.z)>.1)
})
test('free placement lands with a normal impact, never a snap',async()=>{
  const p=await load(),{at,now,v}=pick(p)
  p.g.command('comfort',10,30,1.4,0,0,0,0,0,0,0,1,0,1,0)
  p.aim(1,at);p.set(1,{trigger:1});p.frame(4)
  p.set(1,{yaw:p.hands[1].yaw+.12});p.frame(30)
  p.set(1,{trigger:0})
  const heard=[]
  redraws(p,40,()=>heard.push(...sounds(p)))
  assert.notEqual(now().x,v.x)
  assert.equal(heard.filter(id=>id===73||id===abi.SND_DROP).length,1)
  assert.ok(!heard.includes(83)&&!heard.includes(84))
})
test('a piece can be caught again while it falls',async()=>{
  const p=await load(),{at,now,v}=pick(p)
  p.aim(1,at);p.set(1,{trigger:1});p.frame(4)
  p.set(1,{yaw:p.hands[1].yaw+.12});p.frame(30)
  p.set(1,{trigger:0});p.frame(3)
  assert.ok(p.where(ITEM.ghost).shown,'still in the air')
  p.set(1,{trigger:1});p.frame(3)
  assert.ok(p.out[26]&32,'the hand has it again')
  p.set(1,{trigger:0});p.frame(40)
  assert.notEqual(now().x,v.x)
})
test('a piece that cannot stand somewhere glides home',async()=>{
  const p=await load(),{at,now,v}=pick(p),plan=p.g.read(),r=plan.rooms[0]
  const other=plan.pieces.filter(o=>o.room===0&&o.id!==v.id&&o.y<.05&&o.h>.35&&o.w>1.2).sort((a,b)=>Math.hypot(a.x-v.x,a.z-v.z)-Math.hypot(b.x-v.x,b.z-v.z))[0]
  p.aim(1,at);p.set(1,{trigger:1});p.frame(4)
  p.aim(1,[r.x+other.x,at[1],r.z+other.z]);p.frame(20)
  assert.ok(p.g.status().preview>1,'the spot is taken')
  p.set(1,{trigger:0});p.frame(60)
  assert.deepEqual([now().x,now().z,now().angle],[v.x,v.z,v.angle])
  assert.ok(!p.where(ITEM.ghost).shown)
})
test('changing the view while something is in the air leaves nothing behind',async()=>{
  const p=await load(),{at,now,v}=pick(p)
  p.aim(1,at);p.set(1,{trigger:1});p.frame(4)
  p.set(1,{yaw:p.hands[1].yaw+.1});p.frame(20)
  p.g.command('xr',4);p.frame(3)
  assert.equal(p.out[26]&15,3)
  assert.ok(!p.where(ITEM.ghost).shown)
  p.set(1,{trigger:0});p.frame(100)
  assert.deepEqual([now().x,now().z],[v.x,v.z])
  // The model has arrived, and the player's frame is where it belongs.
  assert.ok(Math.abs(p.head()[1]-p.height)<1e-4)
})

test('a loaded roller recolors the furniture it is pressed on',async()=>{
  const p=await load(true),{at,now}=pick(p),before=now()
  p.grab(1,ITEM.roller)
  assert.equal(p.out[26]>>8&15,1)
  p.set(1,{x:.32,y:1.5,z:-.3});p.aim(1,at);p.aim(1,at);p.press(1)
  assert.notEqual(now().color,before.color)
  assert.deepEqual([now().x,now().z,now().w],[before.x,before.z,before.w])
})

test('no tool, used on anything, ever ends a visit',async()=>{
  for(const view of [0,3])for(const tool of ['hammer','roller','tape',0,1,2,3,4,6]){
    const p=await load(true)
    if(view)p.g.command('xr',4),p.frame(40)
    const plan=p.g.read(),r=plan.rooms[0]
    const spots=plan.pieces.filter(v=>v.room===0).map(v=>[r.x+v.x,v.y+v.h*.6,r.z+v.z]).filter((_,i)=>i%3===0).slice(0,9)
    spots.push([r.x,0,r.z],[r.x,r.h,r.z],[r.x,1.5,r.z-r.d/2],[r.x-r.w/2,1.5,r.z],p.where(ITEM.sun).at,p.where(ITEM.bell).at,p.where(ITEM.tape).at)
    // Picked up from the tray, or chosen on the tablet.
    if(typeof tool==='string'){p.grab(1,ITEM[tool]);assert.equal(p.out[26]>>8&15,{hammer:7,roller:1,tape:2}[tool])}
    else{
      p.g.command('select',plan.pieces[0].id)
      p.g.command('comfort',12,30,0,0,0.05,1,tool,0x123456,0,1,1)
      if(tool===4)p.g.command('xr',16)
    }
    for(const at of spots)for(const side of [1,0]){
      p.rest(side);p.set(side,{x:side?.32:-.32,y:1.5,z:-.3});p.aim(side,at);p.press(side);p.press(side,'squeeze')
      assert.ok(Number.isFinite(p.out[0]),tool+' at '+at)
    }
  }
})

test('a pass of the roller that runs onto the ceiling keeps the wall that was begun',async()=>{
  const p=await load(true)
  p.g.command('begin',1,0,0,0,0,99);p.g.command('xr',1);p.frame(80)
  const r=p.g.read().rooms[0],wall=(x,y)=>[r.x+x,y,r.z-r.d/2],done=()=>{p.g.command('xr',22);return p.g.args[2]}
  p.grab(1,ITEM.roller);p.point(1,ITEM.wells+2);p.press(1)
  p.set(1,{x:.32,y:1.5,z:-.3});p.aim(1,wall(-1,1.3))
  p.set(1,{trigger:1})
  for(const y of [1.5,1.8,2.1])p.aim(1,wall(-1,y))
  const begun=done()
  assert.ok(begun>.02,'some of the wall is wet: '+begun)
  // Up over the edge, then around the corner, and back.
  p.aim(1,[r.x-.6,r.h,r.z-r.d/2+.8]);p.aim(1,[r.x-r.w/2,1.6,r.z])
  assert.ok(done()>=begun,'the wall was forgotten')
  p.aim(1,wall(-.2,1.8));assert.ok(done()>begun)
  // Letting go and pressing elsewhere begins there.
  const before=done()
  p.set(1,{trigger:0});p.frame(4);p.aim(1,[r.x-r.w/2,2.1,r.z-.7]);p.set(1,{trigger:1});p.frame(4)
  assert.ok(done()<before,'still '+done()+' of '+before)
})

test('the bell is a bell again however much of the greeting was heard',async()=>{
  for(const heard of [0,1,2,3]){
    const p=await load(true),{g}=p
    for(let i=0;i<3;i++)g.command('xr',28,i,0,2,2,0)
    assert.equal(g.command('xr',27,1,3,2,0),0)
    // The scene and line come with each message, and the greeting ends by itself after the last.
    const reached=()=>p.events.filter(e=>e.kind===22).at(-1)
    for(let i=0;i<4000&&!(heard<3?reached()?.u===1&&reached().v===heard:reached()?.u===2);i++)p.frame()
    if(heard<3){assert.deepEqual([reached().u,reached().v],[1,heard]);p.grab(1,ITEM.hammer);p.frame(60)}
    assert.equal(reached().u,2,'work begins after '+heard)
    if(heard<3)p.set(1,{trigger:0})
    p.events.length=0
    p.grab(0,ITEM.bell);p.frame(4)
    const rings=p.events.filter(e=>e.kind===23)
    assert.deepEqual(rings.map(e=>e.u),[0],'after '+heard+' lines')
  }
})
