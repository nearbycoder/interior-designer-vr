import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
async function room(){
  const g=await Studio.load(module)
  assert.equal(g.command('begin',1,1,0,0,2,99),0)
  return g
}
test('a linked pair rotates around its selected piece, then separates and undoes',async()=>{
  const g=await room()
  assert.equal(g.command('buy',64,-0.7,0),0)
  assert.equal(g.command('buy',64,0.7,0),0)
  assert.equal(g.command('link',1),0)
  assert.equal(g.command('move',0,0,90,0,0,0,0,0,-1),0)
  assert.ok(Math.abs(g.read().pieces[0].z-1.4)<0.01)
  assert.equal(g.command('unlink'),0)
  assert.ok(g.read().pieces.every(v=>v.group===0))
  assert.equal(g.command('undo'),0)
  assert.ok(g.read().pieces.every(v=>v.group===2))
  g.free()
})
test('arrangements are transactional and rebilled with fresh IDs',async()=>{
  const g=await room()
  g.command('buy',0,0,-1)
  g.command('buy',128,0,0.4)
  g.command('buy',43*64,0,0.4)
  const pieces=g.read().pieces.map(p=>({...p,price:0,original:true,locked:true}))
  g.command('clear')
  const empty=g.read()
  assert.equal(g.write({version:1,pieces,x:6},4),1)
  assert.deepEqual(g.read(),empty)
  assert.equal(g.write({version:1,pieces,link:true},4),0)
  assert.ok(g.read().pieces.every(v=>!v.locked&&!v.original&&v.price>0&&v.id>=4))
  assert.ok(g.read().pieces[2].y>0.3)
  g.command('undo')
  assert.deepEqual(g.read(),empty)
  g.free()
})
test('a new table and its objects stay together when resized',async()=>{
  const g=await room()
  g.command('buy',128,0,0)
  g.command('buy',43*64,0.31,0)
  g.command('select',1)
  assert.equal(g.command('move',0.6,0.3,90,0,0,0.8,0.6,0.7,-1),0)
  const [,v]=g.read().pieces
  assert.ok(Math.abs(v.y-0.602)<0.005)
  assert.ok(Math.abs(v.z-0.1092)<0.005)
  g.free()
})
