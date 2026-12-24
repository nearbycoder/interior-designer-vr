import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Studio } from '../web/src/studio.js'
import { properties } from '../content/world.mjs'
import { SURFACE, typeOf } from '../web/src/workspace.js'
import { labelOrigin } from '../web/src/plan.js'
import { symbol } from '../web/src/drafting.js'
import { elevationSheet, faceCoordinates, elevationItems, wallIndex } from '../web/src/elevations.js'

const mod=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0002,a+' ≠ '+b)
const selected=g=>g.read().pieces.find(v=>v.id===g.status().selected)

async function room(){
  const g=await Studio.load(mod)
  assert.equal(g.command('begin',1,1,0,4,2,99),0)
  for(let side=0;side<4;side++)g.command('opening',side,0)
  return g
}

test('all authored pieces, fixtures and walls have finite, independently surveyable parts',async()=>{
  const g=await Studio.load(mod)
  for(const p of properties){
    assert.equal(g.command('begin',1,p.id,0,p.style,1,99),0)
    const scope=g.read(),before=g.status()
    const parts=g.survey()
    for(const v of scope.pieces){
      assert.ok(parts.has(v.id),'missing '+typeOf(v).name)
      for(const row of parts.get(v.id)){
        assert.equal(row.length,14)
        assert.ok(row.every(Number.isFinite))
        assert.ok(row[0]>=0&&row[0]<20)
        assert.ok(row[6]>0&&row[7]>0&&row[8]>0)
        close(Math.hypot(...row.subarray(9,13)),1)
      }
    }
    for(const [index,r] of scope.rooms.entries()){
      const single=g.survey(0,index)
      for(let face=0;face<4;face++){
        const id=SURFACE+index*8+face
        assert.equal(parts.has(id),r.sides[face].opening!==3)
        assert.deepEqual(single.get(id),parts.get(id))
        for(const {v,near} of elevationItems(scope,index,face,1)){
          assert.ok(near<=1.001)
          assert.ok(single.has(v.id))
          if(typeOf(v).mount===2)assert.equal(wallIndex(v),face)
        }
      }
    }
    assert.deepEqual(g.status(),before)
    assert.deepEqual(g.read(),scope)
  }
  g.free()
})

test('interior views reverse east and south coordinates correctly and edit without changing depth',async()=>{
  const g=await room()
  assert.equal(g.command('buy',16*64,0,0),0)
  assert.equal(g.command('move',.15,.13,33),0)
  const scope=g.read(),r=scope.rooms[0],v=selected(g)
  for(let face=0;face<4;face++){
    const start=faceCoordinates(r,v,face)
    close(start.u,[v.x,v.z,-v.x,-v.z][face])
    const width=[r.w,r.d,r.w,r.d][face]
    close(start.right-start.left,start.width)
    close(start.left+width/2+start.width+width/2-start.right,width)
    const side=(v.angle+face*90)*Math.PI/180
    close(start.width,v.w*Math.abs(Math.cos(side))+v.d*Math.abs(Math.sin(side)))
    const target=start.u-.169
    assert.equal(g.command('slide',face,target,1.5,0,0),0)
    const [x,z,y]=g.args
    const next=faceCoordinates(r,{...v,x,z,y},face)
    close(next.u,target)
    close(start.distance,next.distance)
    close(y,0)
    assert.deepEqual(g.read(),scope)
    const survey=g.survey()
    assert.ok(survey.has(v.id))
    assert.equal(g.command('drop'),0)
    const item=selected(g)
    close(item.x,x);close(item.z,z)
    assert.equal(g.command('undo'),0)
    assert.deepEqual(g.read(),scope)
    g.command('select',v.id)
  }
  g.free()
})

test('frames keep their backing, align to the grid, remain locked when required and respect openings',async()=>{
  const g=await room()
  assert.equal(g.command('buy',6*64,0,0),0)
  for(let face=0;face<4;face++){
    const [x,z]=[[0,-10],[10,0],[0,10],[-10,0]][face]
    assert.equal(g.command('move',x,z,0),0)
    assert.equal(g.command('slide',face,.266,1.127,.05,0),0)
    assert.equal(g.command('drop'),0)
    const v=selected(g)
    assert.equal(wallIndex(v),face)
    close(faceCoordinates(g.read().rooms[0],v,face).u,.25)
    close(v.y,1.15)
    assert.equal(g.command('slide',(face+1)%4,1,0,0,0),14)
    assert.equal(g.command('drop'),8)
  }
  const v=selected(g)
  assert.equal(g.command('lock'),0)
  assert.equal(g.command('slide',3,1,0),6)
  assert.equal(g.command('lock'),0)
  assert.equal(g.command('opening',0,1),0)
  assert.equal(g.command('move',1.48,-10,0),0)
  const old=g.read()
  assert.ok([3,14].includes(g.command('slide',0,0,1,0,0)))
  assert.notEqual(g.command('drop'),0)
  assert.deepEqual(g.read(),old)
  assert.equal(g.command('before',1),0)
  assert.equal(g.command('slide',0,0,1),10)
  assert.ok(!g.survey(1).has(v.id))
  g.free()
})

test('a hanging lamp moves vertically, and wall and ceiling symbols remain separate',async()=>{
  const g=await room()
  assert.equal(g.command('buy',7*64,0,0),0)
  const r=g.read().rooms[0],v=selected(g)
  assert.equal(g.command('slide',0,.21,r.h-v.h-.23),0)
  assert.equal(g.command('drop'),0)
  close(selected(g).y,r.h-v.h-.23)
  close(selected(g).z,v.z)
  assert.equal(elevationItems(g.read(),0,0,0).length,0)
  assert.equal(elevationItems(g.read(),0,0,-1).length,1)
  g.free()
})

test('SVG elevations carry real assembly details while escaping names and isolating draft work',async()=>{
  const g=await room()
  assert.equal(g.command('buy',6*64,0,0),0)
  const v=selected(g),scope=g.read(),parts=g.survey()
  const first=parts.get(v.id)
  assert.ok(first.length>1)
  assert.notEqual(symbol(first,90),symbol(first,0,true))
  const html=elevationSheet({name:'</title><script>',scope,index:0,face:0,prefs:{units:'ft'},parts,selected:v.id})
  assert.doesNotMatch(html,/<script>|undefined|NaN|Infinity/)
  assert.match(html,/&lt;script&gt;/)
  assert.match(html,/class="selected-bounds"/)
  assert.match(html,/′/)
  const west=SURFACE+3
  assert.equal(g.command('frame',3,1,1.13,.3,0,2.17),0)
  assert.notDeepEqual(g.survey(5).get(west),parts.get(west))
  assert.deepEqual(g.survey(0),parts)
  assert.deepEqual(g.read(),scope)
  g.free()
})

test('room labels prefer clear floor',()=>{
  const r={w:8,d:6}
  assert.deepEqual(labelOrigin(r,[],.21),[0,0])
  const [x,z]=labelOrigin(r,[{x:0,z:0,w:2,d:1,sku:0,angle:0}],.21)
  assert.ok(Math.abs(x)>2||Math.abs(z)>.8)
})

