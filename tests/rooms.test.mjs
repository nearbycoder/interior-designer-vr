import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ITEM,Player} from './player.mjs'
import {properties} from '../content/world.mjs'
import {Workspace} from '../web/src/workspace.js'
import {Visits} from '../web/src/visit.js'

const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
async function room(t,site=1){
  const p=await Player.load(module)
  t.after(()=>p.g.free())
  assert.equal(p.g.command('begin',1,site,0,0,2,99),0)
  return p
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' vs '+b)

test('sampling floors and ceilings with a different wall trim never bills for an invisible change',async t=>{
  const {g}=await room(t)
  for(const side of [4,5]){
    const plan=g.read(),report=g.read(3),s=plan.rooms[0].sides[side]
    const brush=[side,s.color,s.finish,(s.trim+1)%4]
    assert.equal(g.command('quote',...brush),0)
    assert.equal(g.args[2],0)
    assert.equal(g.args[0],0)
    assert.equal(g.command('paint',...brush),11)
    assert.deepEqual(g.read(),plan)
    assert.deepEqual(g.read(3),report)
    assert.equal(g.command('paint',side,0x779966,4,3),0)
    assert.equal(g.read().rooms[0].sides[side].trim,s.trim)
  }
})

test('both finishes return with a rebuilt partition after save, undo and reload, including legacy costs',async t=>{
  const {g}=await room(t)
  const pair=()=>g.read().rooms.map((r,i)=>r.sides[i?3:1])
  assert.equal(g.command('extend',1,2,4),0)
  assert.equal(g.command('paint',3,0x647c77,7,2),0)
  assert.equal(g.command('room',0),0)
  assert.equal(g.command('paint',1,0xe2cc80,6,1),0)
  const original=pair(),base=g.read(3).cost
  // A pre-existing project has paid surfaces without the new flag.
  const legacy={plan:g.read(),start:g.read(1)}
  for(const p of [legacy.plan,legacy.start])for(const r of p.rooms)for(const s of r.sides)delete s.refinished
  assert.equal(g.write(legacy,5),0)
  assert.equal(g.command('opening',1,3),0)
  assert.deepEqual(pair().map(s=>s.cost),[0,0])
  assert.equal(g.read(3).surfaces,0)
  const save={plan:g.read(),start:g.read(1)},open=g.read(3).cost
  assert.equal(g.command('undo'),0)
  assert.equal(g.read(3).cost,base)
  assert.equal(g.write(save,5),0)
  assert.equal(g.command('frame',1,1),0)
  assert.equal(g.args[0],base+500-open)
  assert.equal(g.command('opening',1,1),0)
  assert.deepEqual(pair(),original)
  assert.equal(g.read(3).surfaces,2)
  assert.equal(g.read(3).cost,base+500)
  assert.equal(g.command('undo'),0)
  assert.deepEqual(g.read(),save.plan)
  assert.equal(g.command('redo'),0)
  assert.deepEqual(pair(),original)
})

test('Atelier 6 keeps a clear grid placement when a distant chair would pull it into the doorway',async t=>{
  const {g}=await room(t)
  assert.equal(g.command('opening',0,1,1,.3,0,2.26),0)
  assert.equal(g.command('buy',64,1.22,.3),0)
  assert.equal(g.command('buy',64,0,-.6),0)
  assert.equal(g.command('preview',1.26,-2.16,0,.05,1,0,0,0,-1),0)
  near(g.args[0],1.25)
  assert.equal(g.command('drop'),0)
  const before=g.read()
  assert.equal(g.command('preview',1.26,-2,45,.05,1,0,0,0,-1),3)
  assert.equal(g.command('drop'),3)
  assert.deepEqual(g.read(),before)
  assert.equal(g.command('preview',1.44,-1.9,45,.05,1,0,0,0,-1),0)
  assert.equal(g.command('drop'),0)
  assert.equal(g.read().pieces.at(-1).angle,45)
})

test('every walkable opening accepts or rejects the same rotated footprint in preview and at drop',async t=>{
  const {g}=await room(t)
  let accepted=0,blocked=0
  for(const {id} of properties){
    assert.equal(g.command('begin',1,id,0,0,2,99),0)
    for(const [i,r] of g.read().rooms.entries()){
      assert.equal(g.command('room',i),0)
      assert.equal(g.command('buy',64,0,0),0)
      for(let side=0;side<4;side++)if([1,4].includes(r.sides[side].opening)){
        g.command('aperture',side)
        const [,span,offset]=g.args
        for(const angle of [0,35,90,135])for(const gap of [0,span*.5+.72]){
          const along=offset+gap,deep=(side%2?r.w:r.d)*.5-.68
          const [x,z]=[[along,-deep],[deep,along],[-along,deep],[-deep,-along]][side]
          const preview=g.command('preview',x,z,angle,.05,1,0,0,0,-1)
          const pose=g.args.slice(0,4)
          assert.equal(g.command('drop'),preview)
          if(preview){if(preview===3)blocked++;continue}
          const v=g.read().pieces.at(-1)
          near(v.x,pose[0]);near(v.z,pose[1]);near(v.angle,pose[3])
          accepted++
        }
      }
    }
  }
  assert.ok(accepted>100&&blocked>100)
})

test('a return to the exact pose keeps redo, and history follows the selected piece between rooms',async t=>{
  const {g}=await room(t,3)
  assert.equal(g.command('buy',64,0,0),0)
  const start=g.read()
  assert.equal(g.command('move',0,0,90,.05,0,0,0,0,-1,3),0)
  assert.equal(g.status().room,2)
  assert.equal(g.command('undo'),0)
  assert.equal(g.status().room,0)
  assert.equal(g.command('preview',0,0,0,.05,1,0,0,0,-1),0)
  assert.equal(g.command('drop'),0)
  assert.equal(g.command('move',0,0,360,0,0,0,0,0,-1),0)
  assert.deepEqual(g.read(),start)
  assert.equal(g.status().redo,1)
  assert.equal(g.command('redo'),0)
  assert.equal(g.status().room,2)
  assert.equal(g.read().pieces[0].room,2)
})

for(const k of [0,1])test('hand '+k+' carries a chair through the arch, with a live warning at the solid partition',async t=>{
  const p=await room(t,0),{g}=p
  assert.equal(g.command('buy',64,-1.8,0),0)
  g.command('xr',25,0)
  p.frame(70)
  const before=g.read()
  p.reach(k,[-1.8,.38,0]);p.set(k,{squeeze:1});p.frame(8)
  assert.equal(p.out[26]&32,32)
  p.reach(k,[-4.32,.38,1.5]);p.frame(8)
  assert.equal(p.out[28],17)
  assert.deepEqual(g.read(),before)
  p.set(k,{squeeze:0});p.frame(40)
  assert.equal(p.events.at(-1).code,17)
  assert.deepEqual(g.read(),before)
  p.reach(k,[-1.8,.38,0]);p.set(k,{squeeze:1});p.frame(8)
  for(let x=-1.8;x>=-4.3;x-=.1)p.reach(k,[x,.38,-.6])
  p.reach(k,[-4.32,.38,-.6]);p.frame(10)
  assert.equal(p.out[28],0)
  p.set(k,{squeeze:0});p.frame(30)
  const end=g.read()
  assert.equal(end.pieces[0].room,1)
  near(end.pieces[0].x,1.2)
  near(end.pieces[0].z,-.6)
  assert.equal(g.command('undo'),0)
  assert.deepEqual(g.read(),before)
  assert.equal(g.command('redo'),0)
  assert.deepEqual(g.read(),end)
})

test('tablet edits update the bell immediately and distinguish the personal request from the shopping list',async t=>{
  const {g}=await room(t,0)
  assert.equal(g.command('begin',0,0,227,0,0,99),0)
  const said=[]
  const a=Object.assign(Object.create(Workspace.prototype),{g,sound:{play(){},progress(){}},save(){},draw(){},xr:{}})
  a.read()
  const v=a.xr.visits=new Visits({a,notice:s=>said.push(s)})
  v.open(false)
  assert.ok(a.op('clear'))
  assert.ok(a.op('buy',64,-1.8,0))
  assert.ok(a.op('buy',128,1.8,0))
  const table=a.selected.id
  assert.ok(a.op('buy',320,0,1.5))
  assert.equal(a.report.requirements,100)
  assert.equal(a.report.personal,0)
  v.answer(0)
  assert.match(said.at(-1),/1.55 m/)
  assert.ok(a.op('select',table))
  assert.ok(a.op('move',-.4,0,0,0,0,0,0,0,-1))
  assert.equal(v.asked,0)
  assert.equal(a.report.personal,100)
  v.answer(0)
  assert.match(said.at(-1),/Ready.*Lena/)
  assert.ok(a.op('undo'))
  v.answer(0)
  assert.match(said.at(-1),/1.55 m/)
  assert.ok(a.op('undo'))
  v.answer(0)
  assert.match(said.at(-1),/Plants/)
})

test('All walls charges only for faces that still need work, like a whole-room scheme',async t=>{
  const {g}=await room(t)
  for(const side of [0,1,2])assert.equal(g.command('paint',side,0x567940,4,3),0)
  const before=g.read(),cost=g.read(3).cost
  assert.equal(g.command('quote',6,0x567940,4,3),0)
  const delta=g.args[0]
  assert.equal(g.command('paint',6,0x567940,4,3),0)
  assert.equal(g.read(3).cost,cost+delta)
  assert.equal(g.read().hours,before.hours+2)
  assert.equal(g.command('undo'),0)
  assert.deepEqual(g.read(),before)
})

test('full-height pieces and their previews fit the destination ceiling in a split-height home',async t=>{
  const {g}=await room(t,0)
  assert.equal(g.command('room',1),0)
  const r=g.read().rooms[1]
  assert.equal(g.command('resize',r.w,r.d,2.5),0)
  g.command('room',0)
  for(const sku of [4928,6080,448]){
    assert.equal(g.command('buy',sku,0,0),0)
    const before=g.read()
    assert.equal(g.command('preview',.3,0,90,.05,1,0,0,0,-1,2),0)
    const y=g.args[2]
    assert.equal(g.command('drop'),0)
    const piece=g.read().pieces[0]
    near(piece.y,y)
    near(piece.y+piece.h,2.5)
    assert.equal(g.command('undo'),0)
    assert.deepEqual(g.read(),before)
    assert.equal(g.command('undo'),0)
  }
})

test('the quote includes actual additional work hours after a designer discount',async t=>{
  const {g}=await room(t)
  assert.equal(g.command('invest',0),0)
  assert.equal(g.command('begin',0,0,0,0,0,99),0)
  for(const side of [0,1,6,6,4]){
    const brush=[side,0x709997,16,1],before=g.read(3)
    assert.equal(g.command('quote',...brush),0)
    const [cost,,changed,hours]=g.args
    assert.equal(g.command('paint',...brush),changed?0:11)
    assert.equal(g.read(3).cost,before.cost+cost)
    assert.equal(g.read(3).hours,before.hours+hours)
  }
})

test('a chair picked through the arch cannot be parked out of sight behind its jamb',async t=>{
  const p=await room(t,0),{g}=p
  g.command('room',1)
  assert.equal(g.command('buy',64,1.32,-.9),0)
  g.command('room',0);g.command('xr',25,0)
  const before=g.read()
  p.frame(80);p.aim(1,[-4.2,.44,-.9]);p.set(1,{trigger:1});p.frame(6)
  assert.equal(p.out[26]&32,32)
  p.aim(1,[-4.7,.44,1.5]);p.frame(20)
  assert.equal(p.out[28],17)
  p.set(1,{trigger:0});p.frame(15)
  assert.equal(p.events.at(-1).code,17)
  assert.deepEqual(g.read(),before)
})

test('an over-budget sample shows the same rejection while held and on release',async t=>{
  const p=await room(t),{g}=p
  g.command('begin',0,0,7,0,0,99);g.command('clear')
  const plan=g.read(),start=g.read(1)
  plan.budget=50
  assert.equal(g.write({plan,start},5),0)
  const before=g.read()
  p.frame(70);p.grab(1,ITEM.book);p.frame(20)
  p.point(1,ITEM.minis+1);p.set(1,{trigger:1});p.frame(30)
  p.aim(1,[0,0,-.5]);p.frame(10)
  assert.ok(p.where(ITEM.ghost).shown)
  assert.equal(p.out[28],4)
  p.set(1,{trigger:0});p.frame(5)
  assert.equal(p.events.at(-1).code,4)
  assert.deepEqual(g.read(),before)
  assert.equal(g.status().undo,0)
})
