import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Player,ITEM} from './player.mjs'

const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
async function room(t,side){
  const p=await Player.load(module)
  t.after(()=>p.g.free())
  assert.equal(p.g.command('begin',1,0,0,0,2,99),0)
  const step=p.step
  if(side!==undefined)p.step=(hands,...rest)=>step(hands.filter(h=>h.side===side),...rest)
  p.frame(70)
  return p
}
function tool(p){
  p.g.command('xr',22)
  const [collection,dipped,wet,hits,hot,id,held,refused]=p.g.args
  return {collection,dipped,wet,hits,hot,id,held,refused}
}
for(const side of [0,1]){
  const name=side?'right':'left'
  test('the '+name+' roller picks the closest well once, and the palette hand stays free of the furniture',async t=>{
    const p=await room(t),other=1-side
    assert.equal(p.g.command('buy',64,0,0),0)
    p.grab(side,ITEM.roller)
    for(let i=0;i<8;i++){
      const [x,y,z]=p.local(p.where(ITEM.wells+i).at)
      p.set(side,{x,y,z:z+.196,pitch:0,yaw:0})
      p.frame(12)
      assert.equal(tool(p).dipped,i,'contact at well '+i)
      p.events.length=0
      p.frame(8)
      assert.equal(p.events.filter(e=>e.kind===20).length,0,'a steady roller should stay quiet')
    }
    p.rest(side)
    p.set(other,{x:other?.32:-.32,y:1.5,z:-.3})
    p.aim(other,[0,.44,0])
    p.set(other,{squeeze:1});p.frame(6)
    assert.equal(p.out[26]&32,0)
    p.set(other,{squeeze:0});p.frame(3)
    p.rest(other);p.set(other,{pitch:.5});p.frame(12);p.press(other)
    assert.equal(tool(p).collection,1,'the hand beneath the palette cannot dip its own ray')
    assert.equal(tool(p).dipped,8)
  })

  test('one '+name+' controller can choose every paint and switch collections without a second hand',async t=>{
    const p=await room(t,side)
    p.grab(side,ITEM.roller)
    for(let i=0;i<8;i++){
      p.grab(side,ITEM.wells+i)
      assert.equal(tool(p).dipped,i,'point at well '+i)
    }
    p.grab(side,ITEM.labels+22)
    assert.equal(tool(p).collection,1)
    assert.equal(tool(p).dipped,8)
  })

  test('the '+name+' trigger has one job per press and a repeated finish takes a single undo',async t=>{
    const p=await room(t),{g}=p
    assert.equal(g.command('buy',64,0,0),0)
    const original=g.read()
    p.grab(side,ITEM.roller)
    p.point(side,ITEM.wells+4);p.set(side,{trigger:1});p.frame(4)
    p.aim(side,[0,1.3,-2.55])
    assert.equal(tool(p).wet,0,'holding a dip over a wall')
    p.set(side,{trigger:0,x:side?.32:-.32,y:1.5,z:-.3})
    p.aim(side,[0,.44,0]);p.set(side,{trigger:1});p.frame(4)
    const painted=g.read()
    assert.notEqual(painted.pieces[0].color,original.pieces[0].color)
    p.aim(side,[.25,2,-2.55])
    assert.equal(tool(p).wet,0,'following through past the chair')
    p.set(side,{trigger:0});p.aim(side,[0,.44,0]);p.press(side)
    assert.deepEqual(g.read(),painted)
    assert.equal(g.status().undo,2)
    p.grab(1-side,ITEM.undo)
    assert.deepEqual(g.read(),original)
    p.grab(side,ITEM.redo)
    assert.deepEqual(g.read(),painted)
  })
}

test('undo and redo clear and restore wet paint before touching a finished edit',async t=>{
  const p=await room(t),{g}=p
  assert.equal(g.command('paint',2,0x875321,0,1),0)
  const plan=g.read()
  p.grab(1,ITEM.roller);p.rest()
  p.aim(1,[0,1.45,-2.55]);p.press()
  const share=tool(p).wet
  assert.ok(share>.02)
  p.grab(0,ITEM.undo)
  assert.deepEqual(g.read(),plan)
  assert.equal(tool(p).wet,0)
  p.grab(0,ITEM.redo)
  assert.equal(tool(p).wet,share)
  p.grab(0,ITEM.undo);p.grab(0,ITEM.undo)
  assert.equal(g.status().undo,0)
  p.grab(0,ITEM.redo)
  assert.deepEqual(g.read(),plan)
  assert.equal(tool(p).wet,0)
})

test('a hand beyond a partition cannot grab, paint or break things behind it, an open arch admits the ray',async t=>{
  const p=await room(t),{g}=p
  g.command('room',1)
  assert.equal(g.command('buy',64,1.79,1.39),0)
  g.command('room',0);g.command('xr',25,0);p.frame(6)
  const plan=g.read()
  p.reach(1,[-3.73,.43,1.39]);p.frame(10)
  p.set(1,{squeeze:1});p.frame(5)
  assert.equal(p.out[26]&32,0)
  assert.equal(p.out[27],0)
  p.set(1,{squeeze:0});p.frame(5)
  p.reach(1,[-3.5,1.3,1.39]);p.aim(1,[-7.82,1.3,2.12]);p.frame(10)
  const use=id=>g.command('comfort',12,30,0,0,.05,1,id,0xff0912,0,1,1,1)
  use(1);p.frame(6);p.press();p.frame(150)
  assert.deepEqual(g.read(),plan)
  use(7);p.frame(10);p.aim(1,[-3.73,.43,1.39]);p.frame(30)
  for(let i=0;i<4;i++){p.press();p.frame(30)}
  assert.deepEqual(g.read(),plan)
  use(1);p.reach(1,[-3.5,1.3,-.3]);p.aim(1,[-7.82,1.3,-2.12]);p.frame(20)
  p.press();p.frame(150)
  assert.equal(g.read().rooms[1].sides[3].color,0xff0912)
})

test('a lost tool hand gives the remaining controller a usable roller after tracking settles',async t=>{
  const p=await room(t)
  p.grab(1,ITEM.roller)
  const step=p.step
  p.step=(hands,...rest)=>step(hands.slice(0,1),...rest)
  p.frame(60)
  p.grab(0,ITEM.wells+3)
  assert.equal(tool(p).dipped,3)
  p.press(0,'squeeze')
  assert.equal(tool(p).held,0)
})

test('a blind release of a catalogue sample never buys the last preview',async t=>{
  const p=await room(t),{g}=p
  const before=g.read(),bill=g.read(3)
  p.grab(1,ITEM.book);p.frame(20)
  p.point(1,ITEM.minis+1);p.set(1,{trigger:1});p.frame(30)
  p.aim(1,[0,0,-.5]);p.frame(10)
  assert.ok(p.where(ITEM.ghost).shown)
  assert.equal(p.out[28],0)
  p.set(1,{tracked:0,trigger:0});p.frame(8)
  p.set(1,{tracked:3});p.frame(8)
  assert.ok(!p.where(ITEM.ghost).shown)
  assert.deepEqual(g.read(),before)
  assert.deepEqual(g.read(3),bill)
  assert.equal(g.status().undo,0)
})

test('a hidden controller cannot fire the roller on its last target or on return',async t=>{
  const p=await room(t),{g}=p
  g.command('xr',25,0)
  g.command('comfort',12,30,0,0,.05,1,1,0x990022,0,1,1,1)
  p.frame(6);p.aim(1,[0,1.4,-2.55])
  const before=g.read()
  p.set(1,{tracked:0,trigger:1});p.frame(9)
  p.set(1,{tracked:3});p.frame(145)
  assert.equal(tool(p).wet,0)
  assert.deepEqual(g.read(),before)
  p.set(1,{trigger:0});p.frame(3);p.press();p.frame(145)
  assert.equal(g.read().rooms[0].sides[0].color,0x990022)
})

test('quick paint needs plaster under the pointer and another press for a second face',async t=>{
  const p=await room(t),{g}=p
  g.command('xr',25,0)
  g.command('comfort',12,30,0,0,.05,1,1,0x990022,0,1,1,1)
  p.frame(6)
  p.aim(1,[3.1,1.65,.6]);p.press();p.frame(150)
  assert.equal(g.status().undo,0,'aiming into glass does not buy the entire wall')
  p.aim(1,[0,1.3,-2.55]);p.set(1,{trigger:1});p.frame(140)
  p.aim(1,[-3.1,1.6,-1.8]);p.frame(145)
  const plan=g.read(),bill=g.read(3)
  assert.deepEqual(plan.rooms[0].sides.map(s=>s.cost>0),[true,false,false,false,false,false])
  p.set(1,{trigger:0});p.frame(5)
  assert.equal(g.status().undo,1)
  g.command('xr',25,1);p.frame(15)
  p.grab(0,ITEM.undo)
  assert.equal(g.read(3).cost,0)
  p.grab(0,ITEM.redo)
  assert.deepEqual(g.read(),plan)
  assert.deepEqual(g.read(3),bill)
})

test('history catches a falling chair before restoring its original spot',async t=>{
  const p=await room(t),{g}=p
  g.command('buy',64,0,0);g.command('xr',25,0);p.frame(5)
  const before=g.read()
  p.aim(1,[0,.4,0]);p.set(1,{trigger:1});p.frame(4)
  p.aim(1,[.6,.4,-.3])
  p.set(1,{trigger:0});p.frame(1)
  assert.ok(p.where(ITEM.ghost).shown)
  const moved=g.read()
  assert.notEqual(moved.pieces[0].x,before.pieces[0].x)
  assert.equal(g.command('undo'),0);p.frame()
  assert.ok(!p.where(ITEM.ghost).shown)
  assert.deepEqual(g.read(),before)
  assert.equal(g.command('redo'),0);p.frame(30)
  assert.deepEqual(g.read(),moved)
})

test('a custom finish from the tablet releases the old well so it can load the roller again',async t=>{
  const p=await room(t),{g}=p
  p.grab(1,ITEM.roller);p.grab(1,ITEM.wells+4)
  const paint=p.events.at(-1)
  assert.equal(paint.kind,20)
  p.grab(1,ITEM.tablet)
  g.command('xr',2,0)
  g.command('comfort',12,30,0,0,.05,1,1,0xff0912,0,1,1,1)
  p.frame(24)
  assert.equal(tool(p).dipped,8)
  p.grab(1,ITEM.wells+4);p.rest()
  p.aim(1,[1,1,-2.55]);p.press();p.frame(140)
  const wall=g.read().rooms[0].sides[0]
  assert.deepEqual([wall.color,wall.finish,wall.trim],[paint.u,paint.v&255,paint.v>>>8])
})
