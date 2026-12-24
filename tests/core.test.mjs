import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {families,styles,sku} from '../content/catalog.mjs'
import {properties, modes} from '../content/world.mjs'
const wasm = readFileSync(new URL('../.build/maison.wasm',import.meta.url))

test('all game modes cross the Blood host boundary',async()=>{
  const game=await Studio.load(wasm)
  const data=game.read(2)
  for (const {id} of modes) {
    const property=id===3?5:id===7?9:id===2?14:0
    assert.equal(game.command('begin',id,property,14,1,0,99),0)
    const p=game.read()
    assert.equal(p.mode,id)
    assert.equal(p.rooms[0].sides.length,6)
    assert.equal(p.pieces.length,game.read(1).pieces.length)
    assert.equal(game.write(p),0)
    assert.equal(game.read(3).score,0)
  }
  assert.equal(game.write(data,2),0)
  game.free()
})
test('the catalog and native descriptors agree for each range',async()=>{
  const game=await Studio.load(wasm)
  for (const f of families) {
    for (let i=0;i<styles.length;i++) {
      const v=game.info(sku(f.id,i,0))
      assert.ok(Math.abs(v.w-f.w)<1e-5)
      assert.equal(v.color,styles[i].palette[f.channel])
      assert.equal(v.price,Math.round(f.price*styles[i].percent/100))
    }
  }
  game.free()
})
test('project sharing is isolated from cash, rejects corrupt and out-of-bounds plans',async()=>{
  const game=await Studio.load(wasm)
  for (const h of properties) {
    assert.equal(game.command('begin',1,h.id,0,h.style,1,99),0)
    const plan=game.read()
    assert.equal(game.write(plan,3),0,h.name)
    assert.equal(game.write({...plan,rooms:[]},3),8)
    assert.equal(game.write({...plan,rooms:[{...plan.rooms[0],sides:[]}]},3),8)
    plan.pieces[0].x=12000
    assert.equal(game.write(plan,3),8)
    assert.equal(game.read(2).cash,18000)
  }
  game.free()
})
