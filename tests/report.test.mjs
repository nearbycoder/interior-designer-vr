import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {properties} from '../content/world.mjs'
import {schedule,orders,scheduleCSV} from '../web/src/report-data.js'
import {floorPreview} from '../web/src/plan.js'
import {reportHTML} from '../web/src/report-paper.js'

const module=await WebAssembly.compile(readFileSync('.build/maison.wasm'))
const near=(x,y,error=.001)=>assert.ok(Math.abs(x-y)<error,x+' vs '+y)
const overview=g=>schedule(g.read(),g.read(1),g.read(3),g.read(6))
test('measured areas and every opening reconcile with the actual blueprint of each property',async()=>{
  const g=await Studio.load(module)
  for(const p of properties){
    assert.equal(g.command('begin',1,p.id,0,p.style,1,99),0)
    const before=g.status()
    const {rooms,q,plan,report}=overview(g)
    assert.equal(rooms.length,p.count)
    assert.equal(q.subtotal,report.cost)
    near(q.floor,plan.rooms.reduce((n,r)=>n+r.w*r.d,0))
    near(q.volume,plan.rooms.reduce((n,r)=>n+r.w*r.d*r.h,0),.003)
    assert.equal(rooms.reduce((sum,r)=>sum+r.frames.length,0),q.openings)
    assert.equal(rooms.reduce((sum,r)=>sum+r.items.length,0),plan.pieces.length)
    let edges=0
    for(const {room:r,surfaces,index} of rooms){
      for(const s of surfaces){
        const f=s.measure
        if(s.face>=4){near(f.net,r.w*r.d);continue}
        const full=(s.face%2?r.d:r.w)*r.h
        const hole=f.span*(f.head-f.sill)-(s.opening===4?f.span*f.span*.25*(2-Math.PI/2):0)
        near(f.net,full-hole)
        if(!s.opening)continue
        if(f.link){
          const back=rooms[f.link-1].surfaces[(s.face+2)%4]
          assert.equal(back.measure.link,index+1)
          near(back.measure.span,f.span)
          near(back.measure.offset,-f.offset)
          edges+=.5
        }else edges+=1
      }
    }
    assert.equal(q.openings,edges)
    const svg=floorPreview(plan,p.name,{units:'m'})
    const doors=rooms.reduce((sum,b)=>sum+b.frames.filter(s=>s.opening===1).length,0)
    assert.equal((svg.match(/data-swing/g)||[]).length,doors)
    assert.deepEqual(g.status(),before)
  }
  g.free()
})
test('architectural work, surface orders, restoration and the contractor discount agree with the active ledger',async()=>{
  const g=await Studio.load(module)
  g.command('begin',0,0,11,0,0,99)
  assert.equal(g.write({...g.read(2),team:3,studio:2},2),0)
  const first=g.read().pieces[0]
  assert.equal(g.command('select',first.id),0)
  assert.equal(g.command('finish',123456,44,117,1,2650,45),0)
  assert.equal(g.command('paint',6,0xc76131,28,2),0)
  assert.equal(g.command('paint',4,0x452516,13,0),0)
  const original=overview(g)
  // The existing clock needs a backing. A failed order must leave the quote untouched.
  assert.equal(g.command('opening',0,5),14)
  assert.deepEqual(overview(g),original)
  assert.equal(g.command('opening',2,5),0)
  const d=overview(g),{plan,report,q,rooms,discount}=d
  assert.equal(q.pieces+q.finishes+plan.works,q.subtotal)
  assert.equal(q.subtotal-discount,report.cost)
  assert.equal(Math.floor(q.subtotal*.9),report.cost)
  assert.equal(rooms.reduce((total,s)=>total+s.dimensions.amount,0)+plan.works,q.subtotal)
  assert.equal(rooms[0].items.find(v=>v.id===first.id).action,'Updated')
  const order=orders(rooms,15)
  assert.equal(order.length,2)
  assert.equal(order.reduce((total,v)=>total+v.cost,0),q.finishes)
  for(const row of order)near(row.order,row.net*1.15,.0101)
  const full=JSON.stringify(d)
  assert.equal(g.command('undo'),0)
  assert.notEqual(JSON.stringify(overview(g)),full)
  assert.equal(g.command('redo'),0)
  assert.equal(JSON.stringify(overview(g)),full)
  const previous=report.cost
  assert.equal(g.command('present'),0)
  assert.equal(overview(g).report.cost,previous)
  g.free()
})
test('spreadsheet-safe CSV names, HTML escaping, private data and quiet-mode reporting',async()=>{
  const g=await Studio.load(module)
  g.command('begin',9,5,0,3,1,99)
  const original=overview(g)
  const name=' =cmd,"</title><script>bad()</script>"'
  const csv=scheduleCSV(original,name)
  assert.ok(csv.startsWith('\uFEFF"Project"'))
  assert.ok(csv.includes('"\' =cmd,""'))
  assert.ok(!csv.includes('"USD"')&&!csv.includes('"Hours"'))
  const html=reportHTML({...original,prefs:{units:'ft'},reserve:15,name,photo:''})
  assert.match(html,/ft²/)
  assert.ok(html.includes('&lt;script&gt;bad()'))
  assert.doesNotMatch(html,/<script>|<iframe|Project spend|Project costs|Budget & time|@import|\$[\d]/)
  assert.ok(!html.includes('data:image'))
  assert.equal(g.command('begin',1,5,0,3,1,99),0)
  assert.equal(g.command('clear'),0)
  const d=overview(g)
  assert.ok(d.removed.length>0)
  const rows=scheduleCSV(d,'Lake house').trim().split('\r\n')
  const fields=rows[0].split(',').length
  for(const row of rows)assert.equal(row.split(',').length,fields,row)
  assert.equal(rows.filter(line=>line.includes('"Removal"')).length,d.removed.length)
  assert.ok(rows.at(-1).includes('"Total"'))
  g.free()
})
