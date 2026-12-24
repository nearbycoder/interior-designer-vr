import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {Camera,roomFrame} from '../web/src/camera.js'
import {properties} from '../content/world.mjs'
import {families} from '../content/catalog.mjs'

const wasm=await WebAssembly.compile(readFileSync('.build/maison.wasm'))
const label=(p,i)=>p.name+' #'+i

test('authored wings preserve their surfaces and function as furnished rooms',async()=>{
  const g=await Studio.load(wasm)
  const seen=new Set()
  let rooms=0
  for(const p of properties){
    assert.equal(g.command('begin',1,p.id,0,p.style,1,99),0)
    const plan=g.read()
    assert.ok(plan.pieces.length<180,p.name)
    for(const [i,r] of plan.rooms.entries()){
      for(const [index,side,opening] of p.blueprint?.windows||[]){
        if(index===i)assert.equal(r.sides[side].opening,opening,label(p,i))
      }
      const expected=new Map()
      for(const [side,f,c,t=1] of p.blueprint?.roomFinishes?.[i]??[]){
        for(const k of side==='*'?[0,1,2,3]:[side])expected.set(k,[f,c,t])
      }
      for(const [k,v] of expected){
        const s=r.sides[k]
        assert.deepEqual([s.finish,s.color,s.trim],v,label(p,i))
      }
      const names=plan.pieces.filter(v=>v.room===i).map(v=>families[v.sku>>6].model)
      for(const name of names)seen.add(name)
      const has=key=>names.includes(key)
      if(r.use_id===1){
        assert.ok(['sink','dishwasher','range','hood','fridge','island','upper','base'].every(has),label(p,i))
        assert.equal(names.filter(v=>v==='upper').length,6)
      }
      if(r.use_id===2)assert.ok(has('bed')||has('canopy'),label(p,i))
      if(r.use_id===3)assert.ok((has('vanity')||has('basinstand'))&&has('bath')&&has('wc')&&has('mirror'),label(p,i))
      if(r.use_id===6){
        const q=(g.read(6).rooms||[])[i]
        const edges=q?.faces?.slice(0,4).filter((s,k)=>r.sides[k].opening===3&&!s.link)
        assert.equal(names.filter(v=>v==='balustrade').length,edges.length,label(p,i))
      }
      rooms++
    }
  }
  for(const f of families.slice(100,120))assert.ok(seen.has(f.model),f.model)
  assert.ok(rooms>=60)
  g.free()
})

test('walkthrough cameras and headset entry points begin in clear space in every room',async()=>{
  const g=await Studio.load(wasm)
  const c=new Camera()
  const directions=new Set()
  for(const p of properties){
    for(const variant of [0,1]){
      assert.equal(g.command('begin',1,p.id,0,p.style,variant,99),0)
      const plan=g.read()
      for(const [i,r] of plan.rooms.entries()){
        assert.equal(g.command('room',i),0)
        const frame=roomFrame(r)
        directions.add(frame.side)
        assert.equal(g.command('arrival'),0)
        assert.equal(g.args[2],i+1,label(p,i))
        for(const aspect of [.52,1.7]){
          c.aspect=aspect
          c.room(r,g)
          assert.ok(c.pos.every(Number.isFinite))
          assert.equal(g.command('tripod',c.pos[0],c.pos[2],0,.18),0)
          assert.equal(g.args[3],0,label(p,i))
          assert.equal(g.command('teleport',c.pos[0],c.pos[2]),0,label(p,i))
          assert.equal(g.status().room,i)
        }
      }
    }
  }
  assert.ok(directions.size>=3)
  g.free()
})
