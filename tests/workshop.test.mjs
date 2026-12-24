import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {templates,blankPart} from '../content/workshop.mjs'
import {Studio} from '../web/src/studio.js'
import {Camera} from '../web/src/camera.js'
import {OUT_INSTANCES,INSTANCE_STRIDE} from '../host/abi.js'
import {templateDesign,customDocument,duplicatePart,packLayout,payload} from '../web/src/models.js'
import {ImmersiveWorkshop} from '../web/src/xr-workshop.js'
import {parseDesign,decodeDesign,encodeDesign,documentFor} from '../web/src/storage.js'
import {pieceName} from '../web/src/ui.js'
import {rig} from './rig.mjs'
const wasm=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
async function empty(mode=1) {
  const g=await Studio.load(wasm)
  assert.equal(g.command('begin',mode,mode===0?0:1,0,2,2,99),0)
  return g
}
const add=(g,d)=>g.write({...payload(d),find:true},4)
const close=(a,b)=>assert.ok(Math.abs(a-b)<0.001,a+' vs '+b)
const render=(g,d)=>{
  assert.equal(g.write(payload(d),6),0)
  new Camera().product(d.piece).write(g.x.input,0,1/60)
  g.x.frame()
  assert.equal(g.x.out[OUT_INSTANCES],d.parts.length+1)
}
test('workshop templates render, price, save and reload through the real scene',async()=>{
  const g=await empty()
  for(const i of templates.keys()){
    g.command('begin',1,1,0,2,2,99)
    const d=templateDesign(g,i)
    assert.ok(d.piece.h>0.05&&d.piece.w>0.1)
    assert.deepEqual(parseDesign(JSON.stringify(customDocument(d))),customDocument(d))
    assert.deepEqual(decodeDesign(encodeDesign(customDocument(d))),customDocument(d))
    const before=g.read()
    render(g,d)
    assert.deepEqual(g.read(),before)
    if(!i){
      g.command('hit',0,0.35,2,0,0,-1)
      assert.equal(g.args[0],1,'picked the seat cushion')
    }
    g.command('sample',99999)
    const info=g.info(d.piece.sku)
    d.piece.price=1
    assert.equal(add(g,d),0)
    const plan=g.read(),v=plan.pieces[0]
    assert.equal(v.price,info.price)
    assert.equal(v.model,1)
    assert.equal(pieceName(plan,v),d.name)
    assert.equal(plan.models[0].parts.length,d.parts.length)
    assert.equal(g.command('undo'),0)
    assert.deepEqual(g.read(),before)
    assert.equal(g.command('redo'),0)
    assert.deepEqual(g.read(),plan)
    assert.equal(g.write(plan,3),0)
    assert.equal(g.read().models[0].name,d.name)
  }
  g.free()
})

test('rotated parts stay inside a nonuniformly resized collision volume',async()=>{
  const g=await empty()
  const d=templateDesign(g,8)
  d.parts=[{...blankPart(),x:-.6,y:.1,z:.2,w:1.3,h:.14,d:.23,yaw:44,roll:7,pitch:23},
    {...blankPart(),x:.1,y:1,z:-.4,w:.77,h:.82,d:.5,pitch:22,roll:66,yaw:105}]
  d.parts.push(duplicatePart(d.parts[0],true))
  assert.equal(d.parts[2].roll,-7)
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
  for(const [w,h,depth] of [[1,.4,1.2],[.7,2.6,.2],[4,.3,.8],[1.4,.1,5]]){
    d.piece={...d.piece,w,h,d:depth}
    render(g,d)
    let boxes=0
    for(let n=0;n<g.x.out[OUT_INSTANCES];n++){
      const [x,y,z,,i,j,k,s,dx,dy,dz,radius]=g.x.inst.slice(n*INSTANCE_STRIDE,(n+1)*INSTANCE_STRIDE)
      if(!radius)continue // Exclude the contact shadow.
      boxes++
      for(let mask=0;mask<8;mask++){
        const a=[dx,dy,dz].map((v,bit)=>v*(mask&(1<<bit)?0.5:-0.5))
        const t=cross([i,j,k],a),u=cross([i,j,k],t)
        const [px,py,pz]=[x,y,z].map((v,l)=>v+a[l]+2*(s*t[l]+u[l]))
        assert.ok(Math.abs(px)<=w/2+.0002&&py>=-.0002&&py<=h+.0002&&Math.abs(pz)<=depth/2+.0002)
      }
    }
    assert.equal(boxes,3)
  }
  g.free()
})

test('model references are deduplicated, remapped and collected independently of history',async()=>{
  const g=await empty()
  const a=templateDesign(g,0),b=templateDesign(g,8)
  assert.equal(add(g,a),0)
  assert.equal(add(g,b),0)
  assert.equal(g.command('copy'),0)
  const plan=g.read()
  assert.deepEqual(plan.pieces.map(v=>v.model),[1,2,2])
  const layout=packLayout(plan,plan.pieces.slice(1))
  assert.deepEqual(layout.pieces.map(v=>v.model),[1,1])
  assert.equal(layout.models.length,1)
  assert.equal(layout.models[0].name,b.name)
  assert.equal(g.command('select',1),0)
  assert.equal(g.command('remove'),0)
  assert.deepEqual(g.read().models,layout.models)
  assert.deepEqual(g.read().pieces.map(v=>v.model),[1,1])
  assert.equal(g.command('undo'),0)
  assert.deepEqual(g.read(),plan)
  assert.equal(g.write({version:1,...layout,replace:true,link:true},4),0)
  const installed=g.read()
  assert.deepEqual(installed.models,layout.models)
  assert.ok(installed.pieces.every(v=>v.group===installed.pieces[0].id))
  assert.equal(g.command('clear'),0)
  assert.deepEqual(g.read().models,[])
  g.free()
})

test('an installed edit changes one instance, moves supported objects and is reversible',async()=>{
  const g=await empty()
  const table=templateDesign(g,5)
  assert.equal(add(g,table),0)
  assert.equal(g.command('copy'),0)
  assert.equal(add(g,templateDesign(g,2)),0)
  assert.equal(g.command('select',1),0)
  const original=g.read()
  close(original.pieces[2].y,original.pieces[0].h+.002)
  table.piece.h+=.2
  table.piece.metal=0xffffff
  table.name='Raised dining table'
  assert.equal(g.write(payload(table),10),0)
  assert.deepEqual(g.read(),original)
  assert.equal(g.write(payload(table),8),0)
  const saved=g.read()
  assert.deepEqual(saved.pieces[1],original.pieces[1])
  assert.notEqual(saved.pieces[0].model,saved.pieces[1].model)
  assert.equal(saved.pieces[0].metal,0xffffff)
  close(saved.pieces[2].y,original.pieces[2].y+.2)
  assert.equal(g.command('undo'),0)
  assert.deepEqual(g.read(),original)
  g.command('select',1)
  table.piece.w=16
  assert.notEqual(g.write(payload(table),8),0)
  assert.deepEqual(g.read(),original)
  g.command('lock')
  assert.equal(g.write(payload(table),8),6)
  g.free()
})

test('part limits, bad numbers and dangling model handles cannot mutate an open project',async()=>{
  const g=await empty(),d=templateDesign(g,0),original=g.read(),firm=g.read(2)
  for(const change of [
    (m,v)=>v.model=5,m=>m.parts=[],m=>m.name='ø'.repeat(49),m=>m.parts=Array(49).fill(blankPart()),
    m=>m.parts[0].finish=98,m=>m.parts[0].w=0,m=>m.parts[0].h='12',m=>m.parts[0].channel=5,
    m=>m.parts[0].shape=12,m=>m.parts[0].yaw=361,m=>m.parts[0].color=0x1000000
  ]){
    const doc=customDocument(d)
    change(doc.value.models[0],doc.value.pieces[0])
    assert.throws(()=>parseDesign(JSON.stringify(doc)))
    const command={version:1,...doc.value}
    for(const kind of [4,6,7,8,9,10])assert.notEqual(g.write(command,kind),0)
    assert.deepEqual(g.read(),original)
    assert.deepEqual(g.read(2),firm)
  }
  const p={...original,pieces:[{...d.piece,id:1}],next:2}
  assert.notEqual(g.write(p,3),0)
  assert.deepEqual(g.read(),original)
  const old=structuredClone(original)
  delete old.models
  assert.equal(g.write(old,3),0)
  assert.deepEqual(g.read().models,[])
  g.free()
})

test('workshop capacity counts part instances, releases space and enforces career tiers',async()=>{
  const g=await empty()
  const d=templateDesign(g,8)
  d.piece.w=d.piece.d=0.09
  d.parts=Array.from({length:48},(_,i)=>({...blankPart(),y:i*.001}))
  for(let i=0;i<25;i++)assert.equal(add(g,d),0)
  const original=g.read()
  assert.equal(original.models.length,1)
  assert.equal(g.command('copy'),9)
  assert.equal(add(g,d),9)
  assert.deepEqual(g.read(),original)
  assert.equal(g.command('remove'),0)
  assert.equal(add(g,d),0)
  const arr=packLayout(original,[...original.pieces,original.pieces[0]])
  assert.throws(()=>parseDesign(JSON.stringify(documentFor('arrangement','Too many',arr))))
  g.command('clear')
  for(let i=0;i<12;i++){d.name='Part '+i;assert.equal(add(g,d),0)}
  d.name='New'
  assert.equal(add(g,d),9)
  assert.equal(g.write(payload(d),8),0)
  assert.equal(g.read().models.length,12)
  assert.equal(g.command('begin',0,0,2,1,0,99),0)
  d.piece.sku=3
  assert.equal(add(g,d),6)
  g.free()
})

test('headset workshop trials, editing and cancellation do not affect billing or undo',async()=>{
  const g=await empty(),a={g,plan:g.read(),library:{signatures:[]},get selected(){return this.plan.pieces.find(v=>v.id===g.status().selected)},sync(){this.plan=g.read()},savePrefs(){},fail(code){assert.fail('Unexpected rejection '+code)}}
  const frame=rig(g)
  // The tray settles in front of the player over the first few frames.
  for(let i=0;i<30;i++)frame()
  const before=frame()[OUT_INSTANCES]
  const b=new ImmersiveWorkshop(a)
  assert.equal(b.code,0)
  assert.ok(frame()[OUT_INSTANCES]>before)
  b.select(1)
  b.edit(p=>p.y+=.05)
  const y=b.part.y
  b.history()
  close(b.part.y,y-.05)
  b.history(true)
  close(b.part.y,y)
  b.setTemplate(1)
  b.save()
  assert.equal(a.library.signatures.length,1)
  assert.equal(g.status().undo,0)
  assert.deepEqual(g.read(),a.plan)
  b.close()
  // The frame of a redraw submits everything for the cached shadows, even what is out of view.
  frame();assert.equal(frame()[OUT_INSTANCES],before)
  assert.equal(b.install(),true)
  assert.equal(g.status().undo,1)
  assert.equal(a.selected.model,1)
  const refit=new ImmersiveWorkshop(a,true)
  const h=a.selected.h
  refit.edit(p=>p.y+=.15)
  close(a.selected.h,h)
  assert.equal(refit.install(),true)
  close(a.selected.h,h+.15)
  assert.equal(g.status().undo,2)
  g.free()
})

test('the workshop guide and all portable example files import without conversion',async()=>{
  const g=await empty()
  const guide=readFileSync(new URL('../docs/WORKSHOP.md',import.meta.url),'utf8')
  const example=guide.split('```json')[1].split('```')[0]
  const tryIt=doc=>{
    g.command('clear')
    assert.equal(g.write({version:1,find:true,...doc.value},4),0)
    assert.equal(g.read().models[0].name,doc.name)
  }
  tryIt(parseDesign(example))
  for(const [index,t] of templates.entries()){
    if(t.title)continue
    const id=t.name.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replaceAll(' ','-')
    const doc=parseDesign(readFileSync(new URL('../examples/furniture/'+id+'.json',import.meta.url),'utf8'))
    assert.deepEqual(doc,customDocument(templateDesign(g,index)))
    tryIt(doc)
  }
  g.free()
})
