import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {SURFACE} from '../web/src/workspace.js'
import {rig} from './rig.mjs'

const module=await WebAssembly.compile(readFileSync('.build/maison.wasm'))
test('material sampling is independent of illumination, selection, undo and a room switch',async()=>{
  const g=await Studio.load(module)
  g.command('begin',1,5,19,4,1,99)
  const before=g.read()
  assert.equal(g.command('paint',2,0x120008,16,3),0)
  assert.equal(g.command('room',1),0)
  assert.equal(g.command('select',before.pieces.find(v=>v.room===1).id),0)
  const ref=g.read(),report=g.read(3)
  for(const time of [3,14,19.75]){
    g.command('view',time,0,0,0,1)
    const current=g.status()
    assert.equal(g.command('eyedropper',SURFACE+2,0),0)
    assert.deepEqual([...g.args.slice(0,3)],[0x120008,16,3])
    const piece=ref.pieces[0]
    assert.equal(g.command('eyedropper',piece.id,2),0)
    assert.deepEqual([...g.args.slice(0,3)],[piece.color,piece.finish,2])
    assert.equal(g.command('eyedropper',SURFACE+4,2),0)
    assert.deepEqual([...g.args.slice(0,3)],[ref.rooms[0].sides[4].color,ref.rooms[0].sides[4].finish,2])
    assert.deepEqual(g.status(),current)
  }
  for(const id of [0,-1,99999,SURFACE+6,SURFACE+96,NaN])assert.notEqual(g.command('eyedropper',id),0)
  assert.deepEqual(g.read(),ref)
  assert.deepEqual(g.read(3),report)
  assert.equal(g.command('before',1),0)
  assert.equal(g.command('eyedropper',SURFACE+2,0),0)
  assert.equal(g.args[0],before.rooms[0].sides[2].color)
  g.free()
})

test('the tracked eyedropper obtains the finish of the hit piece and returns to the menu without grabbing it',async()=>{
  const g=await Studio.load(module)
  assert.equal(g.command('begin',1,1,0,2,2,99),0)
  assert.equal(g.command('buy',64,0,0),0)
  assert.equal(g.command('finish',0xf80381,0,0,30,2850,90),0)
  g.command('select',0)
  const start=g.read(),history=g.status().undo
  const frame=rig(g),hand={pitch:-.39}
  g.command('xr',2,0)
  assert.equal(g.command('comfort',12,30,1.6,.19,.05,1,6,0x123456,0,2,1),0)
  for(let i=0;i<5;i++)frame([hand])
  const out=frame([{...hand,trigger:1}])
  assert.equal(out[21],12)
  assert.equal(out[22],0xf80381)
  assert.equal(out[23]&255,30)
  assert.equal(out[23]>>>8,2)
  assert.equal(out[26]&16,16)
  assert.equal(out[26]&32,0)
  assert.equal(out[27],0)
  assert.equal(g.status().undo,history)
  assert.deepEqual(g.read(),start)
  g.free()
})
