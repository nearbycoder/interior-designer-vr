import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Player, ITEM } from './player.mjs'
import { steps } from '../web/src/lesson-text.js'
import * as abi from '../host/abi.js'
const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))

test('a newcomer finishes the whole first day with one controller',async()=>{
  const p=await Player.load(module),{g}=p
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
  p.aim(1,room(piece(chair).x,0.4,piece(chair).z));p.press()
  assert.equal(p.out[27],0);at(0)

  p.grab(1,ITEM.key);at(1)
  // One notch taller, a longer reach, then the bell.
  p.frame(5);p.grab(1,ITEM.arrows+1);p.grab(1,ITEM.arrows+3)
  assert.ok(Math.abs(p.fit().eye-1.6)<1e-5);assert.equal(p.fit().arm,1.25)
  p.grab(1,ITEM.arrows+2);assert.equal(p.fit().arm,1)
  p.grab(1,ITEM.bell);at(2);p.frame(40)
  assert.ok(Math.abs(p.head()[1]-1.6)<1e-3)
  p.rest();p.aim(1,room(piece(chair).x,0.4,piece(chair).z))
  p.set(1,{trigger:1});p.frame(3)
  p.aim(1,room(-0.95,0.4,-0.7));p.set(1,{trigger:0});p.frame(3)
  at(3)
  p.rest();p.aim(1,room(piece(chair).x,0.4,piece(chair).z))
  p.set(1,{squeeze:1});p.frame(3)
  const yaw=p.hands[1].yaw
  for(let i=0;i<12;i++){p.set(1,{yaw:yaw+i*0.05});p.frame()}
  p.set(1,{squeeze:0});p.frame(3)
  at(4)
  p.rest();p.aim(1,room(1.1,0,-1.02));p.press();p.frame(40)
  at(5)
  p.grab(1,ITEM.hammer)
  assert.equal(p.out[26]>>8&15,7)
  p.rest();p.aim(1,room(piece(junk).x,0.5,piece(junk).z))
  for(let i=0;i<4&&p.lesson().step===5;i++){p.press();p.frame(30)}
  assert.equal(piece(junk),undefined);at(6)
  p.frame(40)
  p.grab(1,ITEM.roller)
  assert.equal(p.lesson().phase,1)
  p.point(1,ITEM.wells+2);p.press();at(7)
  p.rest()
  p.set(1,{trigger:1})
  for(let row=0;row<6&&p.lesson().step===7;row++)for(let i=0;i<=8;i++)p.aim(1,room((row%2?1:-1)*(i-4)*0.62,0.25+row*0.46,-2.3))
  p.set(1,{trigger:0});p.frame(150)
  at(8)
  assert.notEqual(g.read().rooms[0].sides[0].color,g.read(1).rooms[0].sides[0].color)
  p.grab(1,ITEM.book);p.frame(20)
  assert.ok(p.where(ITEM.minis).shown)
  p.rest();p.point(1,ITEM.minis+1);p.set(1,{trigger:1});p.frame(40)
  assert.equal(p.lesson().phase,2)
  p.aim(1,room(2.1,0,-1.8));p.frame(3)
  assert.ok(p.where(ITEM.ghost).shown)
  p.set(1,{trigger:0});p.frame(3)
  at(9)
  assert.equal(g.read().pieces.length,3)
  p.rest();p.point(1,ITEM.sun);p.set(1,{trigger:1});p.frame(2)
  const arc=p.where(ITEM.arc).at
  p.aim(1,[arc[0]+0.165,arc[1]+0.02,arc[2]]);p.set(1,{trigger:0});p.frame(3)
  assert.ok(g.status().time>=18.75);at(10)
  p.rest();p.aim(1,room(piece(lamp).x,1.5,piece(lamp).z));p.press()
  assert.equal(piece(lamp).power,80);at(11)
  p.grab(1,ITEM.house);assert.equal(p.out[26]&15,3);at(12)
  p.frame(20);p.grab(1,ITEM.house);at(13)
  p.frame(20);p.grab(1,ITEM.bell)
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
