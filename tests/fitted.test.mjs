import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Studio } from '../web/src/studio.js'
import { fittingArguments, prepareRun, newRun, openRun, closeRun, updateRun, runs } from '../web/src/fitted.js'
import { properties } from '../content/world.mjs'
import { families } from '../content/catalog.mjs'
import { rig } from './rig.mjs'
import { OUT_INSTANCES } from '../host/abi.js'

const mod=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const close=(a,b)=>assert.ok(Math.abs(a-b)<0.002,a+' vs '+b)
async function studio(mode=1,property=1,style=4){
  const g=await Studio.load(mod)
  assert.equal(g.command('begin',mode,property,0,style,2,99),0)
  if(mode!==1)g.command('clear')
  const plan=g.read()
  return {g,plan,status:g.status(),r:plan.rooms[0],xr:{},wall:0}
}

test('all six fitted systems work along all four walls with independent finishes',async()=>{
  const a=await studio(),{g}=a
  for(let side=0;side<4;side++){
    if(g.read().rooms[0].sides[side].opening)assert.equal(g.command('opening',side,0),0)
    const before=g.read(),balance=g.read(2),spent=g.read(3).cost
    for(const kind of runs.keys()){
      const r=a.run=newRun(a,side,kind)
      r.offset=0.25
      r.paint=0x19141e;r.mineral=0xe5e3d1;r.stone=27
      r.slots=[0,3,1,2,4,0,0,0,0,0,0,0]
      a.status=g.status()
      const q=prepareRun(a)
      assert.equal(q.status,0,runs[kind]+' '+side)
      assert.ok(q.cost>0&&q.hours>0&&q.pieces>0)
      close(q.cell*r.count,r.width)
      close(q.left-q.right,0.5)
      assert.deepEqual(g.read(),before)
      assert.deepEqual(g.read(2),balance)
      assert.equal(g.command('install',...fittingArguments(r)),0)
      const after=g.read()
      assert.equal(after.pieces.length,q.pieces)
      assert.equal(after.hours,before.hours+q.hours)
      assert.equal(after.changes,before.changes+1)
      assert.equal(g.read(3).cost,spent+q.cost)
      assert.equal(g.status().undo,a.status.undo+1)
      assert.ok(after.pieces.every(v=>v.angle===[0,-90,180,90][side]&&v.group===after.pieces[0].id))
      if(kind===0){
        assert.equal(q.pieces,13)
        const pick=model=>after.pieces.find(p=>families[Math.floor(p.sku/64)].model===model)
        for(const model of ['base','sink','range','dishwasher','hood','fridge','upper','splash'])assert.ok(pick(model),model)
        assert.equal(pick('base').worktop,27)
        assert.equal(pick('sink').accent,r.mineral)
        assert.equal(pick('upper').color,r.paint)
      }
      assert.equal(g.command('undo'),0)
      assert.deepEqual(g.read(),before)
      assert.equal(g.command('redo'),0)
      assert.deepEqual(g.read(),after)
      assert.equal(g.command('undo'),0)
    }
  }
  g.free()
})

test('a physical draft is visible to the headset without appearing in a save',async()=>{
  const a=await studio(),{g}=a,f=rig(g)
  // The tray settles in front of the player over the first few frames.
  for(let i=0;i<30;i++)f()
  const start=f()[OUT_INSTANCES]
  a.run=newRun(a)
  assert.equal(prepareRun(a).status,0)
  assert.ok(f()[OUT_INSTANCES]>start)
  assert.deepEqual(g.read(),a.plan)
  closeRun(a)
  // The frame of a redraw submits everything for the cached shadows, even what is out of view.
  f();assert.equal(f()[OUT_INSTANCES],start)
  assert.equal(g.status().undo,0)
  g.free()
})

test('blocked doors, windows, prices and unsupported spans never leave partial furniture',async()=>{
  const a=await studio(),{g}=a
  const r=newRun(a)
  const reject=(code,change)=>{
    const before=g.read(),history=g.status().undo
    const args=fittingArguments({...r,...change})
    assert.equal(g.command('fitted',...args),code)
    assert.equal(g.command('install',...args),code)
    assert.deepEqual(g.read(),before)
    assert.equal(g.status().undo,history)
  }
  reject(14,{side:1})
  reject(15,{count:12})
  reject(1,{offset:3})
  reject(8,{slots:[0,0,0,9,0]})
  g.command('opening',0,1)
  reject(3,{})
  g.command('opening',0,0)
  g.command('buy',0,0,-1.98)
  reject(2,{})
  g.command('clear')
  const plan=g.read()
  plan.mode=0;plan.budget=250
  assert.equal(g.write(plan),0)
  reject(6,{})
  reject(4,{stone:5})
  assert.equal(g.write({...plan,budget:20000}),0)
  const args=fittingArguments({...r,stone:5})
  assert.equal(g.command('invest',1),0)
  const prior=g.read(3).cost
  assert.equal(g.command('fitted',...args),0)
  const [price,hours]=g.args
  assert.equal(g.command('install',...args),0)
  const sum=g.read().pieces.reduce((n,p)=>n+p.price,0)
  assert.equal(price,Math.floor(sum*0.90))
  assert.equal(g.read(3).cost,prior+price)
  assert.equal(g.read(3).hours,plan.hours+hours)
  g.free()
})

test('a preview looks for useable wall space without modifying doors or glazing',async()=>{
  const counts={kitchen:0,storage:0}
  for(const site of properties){
    const a=await studio(1,site.id,site.style)
    for(const kind of [0,1]){
      openRun(a,0,kind)
      if(!a.runPreview.status){
        counts[kind?'storage':'kitchen']++
        if(site.id===5)assert.ok(a.run.width>3&&Math.abs(a.run.offset)>1)
        updateRun(a,'index',0)
        updateRun(a,'slot',1)
        assert.equal(a.run.slots[0],1)
        closeRun(a)
        assert.deepEqual(a.g.read(),a.plan)
      }
    }
    a.g.free()
  }
  assert.ok(counts.kitchen>=17,JSON.stringify(counts))
  assert.ok(counts.storage>=17,JSON.stringify(counts))
})

test('old projects retain their stone and new worktops can be changed or reused',async()=>{
  const {g}=await studio()
  assert.equal(g.command('buy',20*64,0,0),0)
  const earlier=g.read()
  for(const p of earlier.pieces)delete p.worktop
  assert.equal(g.write(earlier),0)
  assert.equal(g.read().pieces[0].worktop,0)
  const v=earlier.pieces[0]
  g.command('select',v.id)
  assert.equal(g.command('finish',v.color,0xab875a,v.metal,v.finish,3000,80,5),0)
  const refit=g.read()
  assert.equal(refit.pieces[0].worktop,5)
  assert.equal(g.write(refit,3),0)
  refit.pieces[0].worktop=49
  assert.equal(g.write(refit,3),8)
  g.free()
})
