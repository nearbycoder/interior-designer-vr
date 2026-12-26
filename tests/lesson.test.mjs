import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Player, ITEM } from './player.mjs'
import { steps } from '../web/src/lesson-text.js'
import * as abi from '../host/abi.js'
const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))

for(const hand of [0,1])test('a newcomer finishes the whole first day with only the '+(hand?'right':'left')+' controller',async()=>{
  const p=await Player.load(module),{g}=p
  const step=p.step
  p.step=(hands,...args)=>step(hands.filter(h=>h.side===hand),...args)
  g.command('lesson',1)
  p.frame(30)
  const at=step=>assert.equal(p.lesson().step,step)
  const room=(x,y,z)=>[x,y,z]
  const piece=id=>g.read().pieces.find(v=>v.id===id)
  const {chair,junk,lamp}=p.lesson()
  at(0)
  assert.ok(p.where(ITEM.card).shown&&p.where(ITEM.key).shown&&p.where(ITEM.beacon).shown)
  assert.ok(!p.where(ITEM.hammer).shown,'tools stay out of the way until they are needed')
  // Nothing else works yet.
  p.aim(hand,room(piece(chair).x,0.4,piece(chair).z));p.press(hand)
  assert.equal(p.out[27],0);at(0)

  p.grab(hand,ITEM.key);at(1)
  // One notch taller, a longer reach, then the bell.
  p.frame(5);p.grab(hand,ITEM.arrows+1);p.grab(hand,ITEM.arrows+3)
  assert.ok(Math.abs(p.fit().eye-1.6)<1e-5);assert.equal(p.fit().arm,1.25)
  p.grab(hand,ITEM.arrows+2);assert.equal(p.fit().arm,1)
  p.grab(hand,ITEM.bell);at(2);p.frame(40)
  assert.ok(Math.abs(p.head()[1]-1.6)<1e-3)
  p.rest(hand);p.aim(hand,room(piece(chair).x,0.4,piece(chair).z))
  p.set(hand,{trigger:1});p.frame(3)
  p.aim(hand,room(-0.95,0.4,-0.7));p.set(hand,{trigger:0});p.frame(3)
  at(3)
  p.rest(hand);p.aim(hand,room(piece(chair).x,0.4,piece(chair).z))
  p.set(hand,{squeeze:1});p.frame(3)
  const yaw=p.hands[hand].yaw
  for(let i=0;i<12;i++){p.set(hand,{yaw:yaw+i*0.05});p.frame()}
  p.set(hand,{squeeze:0});p.frame(3)
  at(4)
  p.rest(hand);p.aim(hand,room(1.1,0,-1.02));p.press(hand);p.frame(40)
  at(5)
  p.grab(hand,ITEM.hammer)
  assert.equal(p.out[26]>>8&15,7)
  p.rest(hand);p.aim(hand,room(piece(junk).x,0.5,piece(junk).z))
  for(let i=0;i<4&&p.lesson().step===5;i++){p.press(hand);p.frame(30)}
  assert.equal(piece(junk),undefined);at(6)
  assert.ok(p.events.some(e=>e.kind===19&&e.hand===hand),'the studio hears that the chest broke')
  p.frame(40)
  p.grab(hand,ITEM.roller)
  assert.equal(p.lesson().phase,1)
  p.point(hand,ITEM.wells+2);p.press(hand);at(7)
  const before=g.read()
  p.rest(hand);p.aim(hand,room(piece(chair).x,0.4,piece(chair).z));p.press(hand)
  at(7)
  assert.deepEqual(g.read(),before,'a furniture tap is not a painted wall')
  p.rest(hand)
  p.set(hand,{trigger:1})
  for(let row=0;row<6&&p.lesson().step===7;row++)for(let i=0;i<=8;i++)p.aim(hand,room((row%2?1:-1)*(i-4)*0.62,0.25+row*0.46,-2.3))
  p.set(hand,{trigger:0});p.frame(150)
  at(8)
  assert.ok(p.events.some(e=>e.kind===8&&e.hand===hand),'the studio hears that the wall is painted')
  assert.notEqual(g.read().rooms[0].sides[0].color,g.read(1).rooms[0].sides[0].color)
  p.grab(hand,ITEM.book);p.frame(20)
  assert.ok(p.where(ITEM.minis).shown)
  p.rest(hand);p.point(hand,ITEM.minis+1);p.set(hand,{trigger:1});p.frame(40)
  assert.equal(p.lesson().phase,2)
  p.aim(hand,room(2.1,0,-1.8));p.frame(3)
  assert.ok(p.where(ITEM.ghost).shown)
  p.set(hand,{trigger:0});p.frame(3)
  at(9)
  assert.equal(g.read().pieces.length,3)
  p.rest(hand);p.point(hand,ITEM.sun);p.set(hand,{trigger:1});p.frame(2)
  const arc=p.where(ITEM.arc).at
  p.aim(hand,[arc[0]+0.165,arc[1]+0.02,arc[2]]);p.set(hand,{trigger:0});p.frame(3)
  assert.ok(g.status().time>=18.75);at(10)
  p.rest(hand);p.aim(hand,room(piece(lamp).x,1.5,piece(lamp).z));p.press(hand)
  assert.equal(piece(lamp).power,80);at(11)
  p.grab(hand,ITEM.house);assert.equal(p.out[26]&15,3);at(12)
  p.frame(20);p.grab(hand,ITEM.house);at(13)
  p.frame(20);p.grab(hand,ITEM.bell)
  assert.ok(g.status().before)
  p.frame(400)
  const end=p.lesson()
  assert.deepEqual([end.on,end.step],[false,14])
  assert.ok(!g.status().before)
  assert.ok(p.out[26]&16,'the tablet opens with what to do next')
  assert.ok(!p.where(ITEM.card).shown)
  g.free()
})

test('every card fits its three lines',()=>{
  for(const step of steps)for(const {title,c,h} of step)for(const text of [c,h])assert.ok(text.length<=102&&title.length<=26,text)
})

test('skipping takes two presses, and mixed reality leaves out the wall and floor steps',async()=>{
  const p=await Player.load(module)
  p.g.command('lesson',1);p.frame(20)
  p.grab(1,ITEM.skip);assert.ok(p.lesson().on)
  p.press();assert.deepEqual([p.lesson().on,p.lesson().step],[false,15])
  assert.ok(p.where(ITEM.hammer).shown)
  p.g.free()
  const q=await Player.load(module,abi.MODE_AR)
  q.frame(2)
  q.g.command('lesson',1);q.frame(20)
  assert.equal(q.out[26]&15,4)
  q.grab(1,ITEM.key);assert.equal(q.lesson().step,2)
  q.g.free()
})
