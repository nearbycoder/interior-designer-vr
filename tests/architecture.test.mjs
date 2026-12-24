import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {properties} from '../content/world.mjs'
import {finishes} from '../content/catalog.mjs'
import {probePosition} from '../host/gl/reflections.js'
import {ENV_ROOMS, INSTANCE_STRIDE} from '../host/abi.js'

const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))

test('every authored plan builds its exact links and remains editable as a community layout',async()=>{
  const game=await Studio.load(module)
  for(const home of properties){
    const b=home.blueprint
    if(!b)continue
    for(const variant of [0,1,2]){
      assert.equal(game.command('begin',1,home.id,0,home.style,variant,99),0)
      const plan=game.read()
      assert.equal(plan.rooms.length,b.rooms.length+1,home.name)
      for(const [j,[from,wall,role,depth,opening=1]] of b.rooms.entries()){
        const r=plan.rooms[j+1],a=plan.rooms[from]
        const axis=wall%2?'x':'z',extent=wall%2?'w':'d'
        const sign=wall===0||wall===3?-1:1
        assert.equal(r.use_id,role,home.name)
        assert.ok(Math.abs(r[extent]-depth)<0.001,home.name)
        assert.ok(Math.abs((r[axis]-a[axis])*sign-(a[extent]+depth)/2-0.12)<0.001,home.name)
        assert.equal(a.sides[wall].opening,opening,home.name)
        assert.equal(r.sides[(wall+2)%4].opening,opening,home.name)
      }
      assert.equal(game.write(plan,3),0,home.name)
    }
  }
  game.free()
})

test('mirrors choose the largest face in this room across instance batches and rounded slots',()=>{
  const env=new Float32Array(100)
  env.set([1,1.5,0,0,4,1.5,5],ENV_ROOMS)
  const inst=new Float32Array(4*INSTANCE_STRIDE)
  const place=(i,center,scale)=>{
    inst.set(center,i*INSTANCE_STRIDE)
    inst.set(scale,i*INSTANCE_STRIDE+8)
  }
  place(0,[1,1.5,0],[5,3,4])
  place(1,[0,1.6,-4.94],[0.77,0.93,0.02])
  place(2,[18,1,0],[2.8,0.02,2.8])
  place(3,[1,1.8,-4.81],[1.68,0.02,1.68])
  const draws=new Uint32Array([0,0,0,1, 0,24,1,1, 2,24+finishes.length,2,2])
  const origin=probePosition({env,inst,draws,out:[3]})
  assert.equal(origin[0],1)
  assert.ok(Math.abs(origin[2]+4.81*0.955)<1e-6)
  assert.deepEqual(probePosition({env,inst,draws,out:[1]}),[1,1.5,0])
})

test('every finish passes through a saved plan, selected object and painted surface',async()=>{
  const game=await Studio.load(module)
  game.command('begin',1,1,0,2,2,99)
  game.command('buy',64,0,0)
  for(const finish of finishes.keys()){
    assert.equal(game.command('paint',0,0x928c71,finish,1),0)
    assert.equal(game.command('finish',0xa89d5e,0xfdfcc1,0xddeeff,finish,3200,80),0)
    const plan=game.read()
    assert.equal(plan.rooms[0].sides[0].finish,finish)
    assert.equal(plan.pieces[0].finish,finish)
  }
  assert.equal(game.write(game.read(),3),0)
  game.free()
})

test('a quote accounts for openings, contractor discount and the replaced material',async()=>{
  const g=await Studio.load(module)
  assert.equal(g.command('invest',1),0)
  assert.equal(g.command('begin',0,0,0,0,0,99),0)
  const before=g.read()
  const brush=[6,0x344937,16,1]
  assert.equal(g.command('quote',...brush),0)
  const [quote,net]=g.args
  const r=before.rooms[0]
  assert.ok(net<2*(r.w+r.d)*r.h)
  assert.equal(g.read(3).cost,0)
  assert.deepEqual(before,g.read())
  assert.equal(g.command('paint',...brush),0)
  assert.equal(g.read(3).cost,quote)
  const gross=g.read().rooms[0].sides.reduce((s,f)=>s+f.cost,0)
  assert.equal(quote,Math.floor(gross*0.9))
  assert.equal(g.command('quote',...brush),0)
  assert.equal(g.args[0],0)
  brush[2]=0
  assert.equal(g.command('quote',...brush),0)
  const delta=g.args[0]
  assert.ok(delta<0)
  g.command('paint',...brush)
  assert.equal(g.read(3).cost,quote+delta)
  const floor=[4,0x784c40,12,0]
  assert.equal(g.command('paint',...floor),0)
  const cost=g.read().rooms[0].sides[4].cost
  assert.equal(g.command('resize',r.w+1,r.d+1,r.h),0)
  assert.ok(g.read().rooms[0].sides[4].cost>cost)
  g.command('undo')
  assert.equal(g.read().rooms[0].sides[4].cost,cost)
  g.free()
})

test('layouts with overlapping rooms or unmatched openings are rejected without side effects',async()=>{
  const g=await Studio.load(module)
  g.command('begin',1,5,0,4,2,99)
  const initial=g.read()
  const overlap=g.read()
  overlap.rooms[1].x=0
  overlap.rooms[1].z=0
  assert.equal(g.write(overlap,3),8)
  const mismatch=g.read()
  mismatch.rooms[0].sides[3].opening=0
  assert.equal(g.write(mismatch,3),8)
  assert.deepEqual(g.read(),initial)
  g.free()
})

test('organizing an existing room does not create a billable renovation',async()=>{
  const g=await Studio.load(module)
  g.command('begin',0,0,0,0,0,99)
  const [one,two]=g.read().pieces
  assert.equal(g.command('select',one.id),0)
  assert.equal(g.command('link',two.id),0)
  assert.equal(g.command('lock'),0)
  assert.equal(g.command('present'),11)
  assert.equal(g.read(3).score,0)
  g.free()
})
