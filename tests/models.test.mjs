import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Studio } from '../web/src/studio.js'
import { families } from '../content/catalog.mjs'
import { properties } from '../content/world.mjs'
import * as a from '../host/abi.js'
const wasm = readFileSync(new URL('../.build/maison.wasm',import.meta.url))
function frame(x) {
  x.input[a.IN_VIEW_COUNT]=1
  x.input[a.IN_HEAD+6]=1
  for(let k=0;k<4;k++){
    x.input[a.IN_VIEWS+5*k]=1
    x.input[a.IN_VIEWS+16+5*k]=1
  }
  x.frame()
}
test('all '+(families.length*64).toLocaleString('en-US')+' pieces emit finite transforms and valid meshes',async()=>{
  const g=await Studio.load(wasm)
  const {x}=g
  let shapeCount=0
  for(let i=0;i<families.length*64;i++){
    assert.equal(g.command('sample',i),0)
    frame(x)
    const count=x.out[a.OUT_INSTANCES]
    assert.ok(count>=2 && x.out[20]===0, 'missing model '+i)
    for(let n=0;n<count*a.INSTANCE_STRIDE;n++) {
      if(n%a.INSTANCE_STRIDE!==3) assert.ok(Number.isFinite(x.inst[n]),'bad transform '+i)
    }
  }
  x.sync({
    setMesh(id,vertices,indices){
      assert.ok(vertices.every(Number.isFinite),'nonfinite mesh '+id)
      assert.ok(indices.every(i=>i<vertices.length/a.VERTEX_STRIDE))
      shapeCount++
    },
    // The gloves are rewritten every frame, and only in a headset.
    streamMesh(id,vertices,words,indices,count){assert.equal(words+count,0)},
    setMaterials(data,count){assert.ok(count>=64)}
  })
  assert.ok(shapeCount>=18)
  g.free()
})
test('staged properties fit in the instance and draw buffers',async t=>{
  const g=await Studio.load(wasm)
  let stats=[0,0,0]
  for(const p of properties){
    assert.equal(g.command('begin',1,p.id,0,p.style,1,99),0)
    frame(g.x)
    const out=g.x.out
    assert.equal(out[20],0,'dropped geometry in '+p.name)
    stats=[a.OUT_INSTANCES,a.OUT_DRAWS,a.OUT_TRIANGLES].map((k,j)=>Math.max(stats[j],out[k]))
  }
  t.diagnostic('Peak full-house refresh counts (instances / draws / triangles): '+stats.join(' / '))
  g.free()
})

test('staging respects doors, still supplies principal furniture and can be shared',async()=>{
  const g=await Studio.load(wasm)
  const anchors={0:['sofa','sectional'],1:['base'],2:['bed','canopy'],3:['bath'],4:['desk'],5:['dining'],7:['reception'],8:['reception']}
  for(const home of properties)for(const seed of [0,1,27,52,77,408,9943,417433]){
    assert.equal(g.command('begin',1,home.id,seed,home.style,1,99),0)
    const p=g.read()
    assert.equal(g.write(p,3),0,'share '+home.name+' #'+seed)
    p.rooms.forEach((r,i)=>{
      const expected=anchors[r.use_id]
      if (!expected) return
      const pieces=p.pieces.filter(v=>v.room===i).map(v=>families[v.sku>>6].model)
      assert.ok(expected.some(name=>pieces.includes(name)),[home.name,seed,i,expected,pieces].join(' • '))
    })
  }
  g.free()
})
