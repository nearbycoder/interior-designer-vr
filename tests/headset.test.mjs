import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Studio } from '../web/src/studio.js'
import * as abi from '../host/abi.js'
import { rig } from './rig.mjs'
const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
async function ready(){
  const g=await Studio.load(module)
  g.command('begin',1,1,0,2,2,99)
  g.command('comfort',12,30,1.6,0.19,0.05,1,0,0x123456,0,1,1)
  return g
}
test('a seated controller hits the middle of the panel and a single trigger produces one action',async()=>{
  const g=await ready()
  const frame=rig(g)
  const hand={yaw:0.4224,pitch:-0.0675}
  for(let i=0;i<4;i++)frame([hand])
  const out=frame([{...hand,trigger:1}])
  assert.equal(out[21],1)
  assert.ok(Math.abs(out[22]-512)<5 && Math.abs(out[23]-360)<5)
  assert.equal(frame([{...hand,trigger:1}])[21],0)
  assert.equal(out[2],1)
  frame([hand])
  const toggle=frame([{...hand,extra:abi.BTN_SECONDARY}])
  assert.equal(toggle[21],5)
  assert.equal(toggle[26]&16,0)
  g.command('xr',4)
  const mini=frame([hand])
  assert.equal(mini[26]&15,3)
  assert.ok(g.x.env[92]<0.25)
  g.command('xr',3)
  assert.equal(frame([hand])[26]&15,0)
  assert.equal(g.x.env[92],1)
  g.free()
})
test('grab, drag and release move in model space. Undo restores the pose',async()=>{
  const g=await ready()
  assert.equal(g.command('buy',64,0,0),0)
  g.command('select',0)
  const frame=rig(g)
  g.command('xr',2,0)
  const a={pitch:-0.39}
  for(let i=0;i<5;i++)frame([a])
  const down=frame([{...a,trigger:1}])
  assert.equal(down[21],3)
  assert.equal(down[27],1)
  assert.equal(down[26]&32,32)
  const hold={...a,trigger:1,yaw:-0.208}
  for(let j=0;j<9;j++)frame([hold])
  assert.equal(g.status().preview,1)
  const up=frame([{...hold,trigger:0}])
  assert.equal(up[21],2)
  assert.equal(up[28],0)
  assert.ok(g.read().pieces[0].x>0.2)
  assert.equal(g.command('undo'),0)
  assert.equal(g.read().pieces[0].x,0)
  g.free()
})
test('an interrupted grip cancels the preview without changing the ledger',async()=>{
  const g=await ready()
  g.command('buy',64,0,0)
  const before=g.read()
  const frame=rig(g)
  g.command('xr',2,0)
  const a={pitch:-0.39}
  frame([a])
  frame([{...a,squeeze:1}])
  for(let i=0;i<10;i++)frame([{...a,squeeze:1,x:0.27}])
  assert.equal(g.status().preview,1)
  for(let i=0;i<48;i++)frame([])
  assert.equal(g.status().preview,0)
  assert.deepEqual(g.read(),before)
  g.free()
})
test('AR floor measurement and sample placement never enter the project file',async()=>{
  const g=await ready()
  const original=g.read()
  const frame=rig(g,abi.MODE_AR)
  const plane=[0,0,-0.4,0,0,0,1,2.1,2.6,1,17,0]
  g.command('xr',2,0)
  g.command('comfort',15,30,0,0,0.05,1,5,0x990000,0,0,1)
  const hand={pitch:-0.839}
  const initial=frame([hand],[plane])
  assert.equal(initial[26]&15,4)
  assert.equal(initial[31],1)
  assert.equal(g.command('xr',11),0)
  assert.ok(Math.abs(g.args[0]-4.2)<0.001 && Math.abs(g.args[1]-5.2)<0.001)
  const sample=frame([{...hand,trigger:1}],[plane])
  assert.equal(sample[21],8)
  assert.equal(sample[28],0)
  g.command('xr',11)
  assert.equal(g.args[3],1)
  assert.deepEqual(g.read(),original)
  g.command('xr',8)
  g.command('xr',11)
  assert.equal(g.args[3],0)
  g.free()
})
