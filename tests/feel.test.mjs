import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Player, ITEM } from './player.mjs'
import * as abi from '../host/abi.js'
const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const load=async()=>{
  const p=await Player.load(module)
  p.g.command('begin',1,5,0,4,1,99);p.g.command('xr',1);p.frame(80)
  p.g.command('xr',25,0);p.frame(30)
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
  assert.ok(heard.some(id=>id===73||id===abi.SND_DROP||id===4),'it lands with a sound')
  assert.ok(!p.where(ITEM.ghost).shown)
  assert.ok(Math.hypot(now().x-v.x,now().z-v.z)>.1)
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
