import test from 'node:test'
import assert from 'node:assert/strict'
import {Collage,template,extractPalette,pickCard,position,newCard,boardSamples,swatchSet,measure,pointInCard,sheet,maxCards} from '../web/src/mood.js'
import {properties} from '../content/world.mjs'
import {styles} from '../content/catalog.mjs'

const record=p=>({name:p.name,plan:{property:p.id,style:p.style,budget:15000,client:p.id,rooms:[{use_id:p.room}]}})
test('every property starts with a coherent palette, a picture, furniture and a client note',()=>{
  for(const p of properties){
    const board=template(record(p))
    assert.equal(board.cards.length,9)
    assert.equal(board.title,p.name)
    assert.deepEqual(boardSamples(board).map(s=>s.color),styles[p.style].palette)
    for(const c of board.cards){
      const {w,h}=measure(c)
      assert.ok(c.y-h/2>sheet.top&&c.y+h/2<sheet.bottom)
      assert.ok(c.x-w/2>0&&c.x+w/2<sheet.w)
      if(c.kind==='note')assert.ok(c.body.length>10)
    }
    assert.equal(template(record(p),1).cards.length,7)
    assert.equal(template(record(p),2).cards.length,0)
  }
})
test('picking a rotated card, moving it and changing layers respect independent mood board history',()=>{
  const pristine=template(record(properties[0]))
  const updates=[]
  const s=new Collage(pristine,c=>updates.push(structuredClone(c)))
  const newChip=newCard(swatchSet(12)[2],329,420,183,-35)
  assert.ok(s.add([newChip]))
  assert.equal(s.index,pickCard(s.board,329,420))
  const {w,h}=measure(s.card)
  const [u,v]=pointInCard(s.card,329,420)
  assert.equal(u,w/2)
  assert.equal(v,h/2)
  assert.notEqual(pickCard(s.board,330,50),s.index)
  assert.ok(s.reorder(-1))
  assert.equal(s.index,8)
  assert.equal(s.card.color,newChip.color)
  assert.ok(s.remove())
  assert.equal(s.index,-1)
  assert.ok(s.step(false))
  assert.equal(s.index,8)
  assert.ok(s.step(true))
  assert.deepEqual(s.board,pristine)
  assert.equal(updates.length,5)
  assert.ok(s.step(false))
  s.change(c=>c.x=521)
  assert.equal(s.step(true),false)
  assert.equal(updates[0].cards.at(-1).x,329)
})
test('card alignment matches edges or centers without exceeding limits',()=>{
  const c=newCard({kind:'room',key:0},305,469,278)
  const b={cards:[newCard({kind:'room',key:1},300,470,300),c]}
  const guides=position(c,b,1)
  assert.equal(guides.length,2)
  assert.equal(c.x,300)
  c.x=-812;c.y=5700
  position(c,b,1,0)
  assert.ok(c.x>0&&c.y<sheet.bottom)
  const s=new Collage(template(record(properties[0]),2))
  assert.ok(s.add(Array.from({length:maxCards},()=>newCard(swatchSet(2)[0]))))
  assert.equal(s.add([newCard(swatchSet(2)[1])]),false)
  assert.equal(boardSamples(s.board).length,1)
})
test('the palette extractor is deterministic and returns real pixels, even with transparency and a solid background',()=>{
  const colors=[[162,174,145],[81,64,37],[255,192,88],[60,121,230],[230,237,241]]
  const pixels=Uint8ClampedArray.from(colors.flatMap(c=>Array.from({length:140},()=>[...c,255]).flat()).concat([0,0,0,0]))
  const expected=colors.map(([r,g,b])=>(r<<16)+(g<<8)+b)
  const got=extractPalette(pixels,5)
  assert.deepEqual(got,extractPalette(pixels))
  assert.deepEqual(new Set(got),new Set(expected))
  assert.deepEqual(extractPalette([0,0,0,0]),[])
  assert.deepEqual(extractPalette([78,120,66,230]),[0x4e7842])
  assert.equal(extractPalette(pixels,2).length,2)
})
