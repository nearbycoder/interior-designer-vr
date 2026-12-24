import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {changeScheme,makeScheme,tryScheme,schemeArgs,schemeSamples,sources,closeScheme} from '../web/src/scheme.js'
import {properties} from '../content/world.mjs'
import {families,styles} from '../content/catalog.mjs'

const module=await WebAssembly.compile(readFileSync('.build/maison.wasm'))
async function setup(mode=1,id=5,variant=1){
  const g=await Studio.load(module)
  assert.equal(g.command('begin',mode,id,7,3,variant,99),0)
  const a={g,record:{},get plan(){return g.read()},get status(){return g.status()},library:{palettes:[],samples:[]},draw(){}}
  a.scheme=makeScheme(a,10)
  return a
}
const geometry=p=>p.pieces.map(({x,y,z,w,h,d,room,id,sku,group,angle,power,kelvin})=>({x,y,z,w,h,d,room,id,sku,group,angle,power,kelvin}))
test('room palette previews are reversible and protect all locked or excluded items',async()=>{
  const a=await setup(),g=a.g
  const v=a.plan.pieces.find(v=>v.room===0&&families[v.sku>>6].tag===1)
  assert.equal(g.command('select',v.id),0)
  assert.equal(g.command('lock'),0)
  const before=a.plan,status=g.status(),sample=tryScheme(a)
  assert.equal(sample.status,0)
  assert.equal(sample.surfaces,5)
  assert.equal(sample.locked,1)
  assert.equal(sample.rooms,1)
  assert.strictEqual(tryScheme(a),sample)
  const trial=g.read(5)
  assert.deepEqual(a.plan,before)
  assert.deepEqual(geometry(trial),geometry(before))
  assert.deepEqual(g.status(),status)
  assert.deepEqual(trial.rooms.slice(1),before.rooms.slice(1))
  for(const p of trial.pieces){
    const old=before.pieces.find(v=>v.id===p.id)
    if(old.locked||old.room!==0||[4,5,11,14].includes(families[old.sku>>6].tag))assert.deepEqual(p,old)
  }
  changeScheme(a,'show',false)
  assert.equal(tryScheme(a).shown,false)
  assert.deepEqual(g.read(5),before)
  changeScheme(a,'show',true)
  assert.equal(tryScheme(a).shown,true)
  assert.deepEqual(g.read(5),trial)
  closeScheme(a)
  assert.deepEqual(g.read(5),before)
  g.free()
})

test('full-property palette quotes match restoration charges, team discounts and committed work',async()=>{
  const a=await setup(0,0,0),{g}=a
  const firm=g.read(2)
  assert.equal(g.write({...firm,studio:2,team:3},2),0)
  const p=a.plan
  const q=a.scheme
  q.whole=true;q.feature=2
  const quote=tryScheme(a)
  assert.equal(quote.status,0)
  assert.ok(quote.hours>0&&quote.cost>0)
  assert.equal(quote.rooms,p.rooms.length)
  const before=g.read(3)
  const trial=g.read(5)
  assert.equal(g.command('restyle',...schemeArgs(q)),0)
  const report=g.read(3),after=a.plan
  assert.equal(report.cost-before.cost,quote.cost)
  assert.equal(report.hours-before.hours,quote.hours)
  assert.deepEqual(after.pieces,trial.pieces)
  assert.deepEqual(after.rooms,trial.rooms)
  assert.equal(after.changes,p.changes+1)
  for(const room of after.rooms){
    if(room.sides[1].cost)assert.equal(room.sides[1].color,styles[10].palette[1])
    assert.equal(room.sides[4].color,styles[10].palette[2])
    assert.equal(room.sides[5].cost,0)
  }
  assert.equal(g.command('restyle',...schemeArgs(q)),11)
  assert.equal(g.status().undo,1)
  assert.equal(g.command('undo'),0)
  assert.deepEqual(a.plan,p)
  assert.equal(g.command('redo'),0)
  assert.deepEqual(a.plan,after)
  g.free()
})

test('career schemes reject unaffordable finishes, locked marble, and invalid samples atomically',async()=>{
  const a=await setup(0,0,0),{g}=a
  assert.equal(g.write({plan:{...a.plan,budget:200},start:g.read(1)},5),0)
  const p=a.plan
  const funds=g.read(2)
  const q=a.scheme
  assert.equal(tryScheme(a).status,4)
  assert.notDeepEqual(g.read(5),p)
  assert.equal(g.command('restyle',...schemeArgs(q)),4)
  assert.deepEqual(a.plan,p)
  q.materials=true
  q.samples[5].finish=6
  assert.equal(tryScheme(a).status,6)
  assert.equal(g.command('restyle',...schemeArgs(q)),6)
  assert.deepEqual(g.read(5),p)
  for(const entry of [{color:Infinity},{color:0x1000000},{finish:48},{finish:-1}]){
    q.samples[5]={finish:0,color:112233,...entry}
    assert.equal(g.command('restyle',...schemeArgs(q)),8)
  }
  assert.deepEqual(g.read(2),funds)
  assert.deepEqual(a.plan,p)
  assert.equal(g.status().undo,0)
  assert.equal(g.command('before',1),0)
  assert.equal(g.command('palette',...schemeArgs(q)),10)
  g.free()
})

test('any project can combine mood board samples, saved palettes and a single category',async()=>{
  const a=await setup(),g=a.g
  a.record.mood={cards:[{kind:'note'},{kind:'sample',finish:28,color:0}]}
  a.library.palettes.push({name:'Calm',value:{samples:[{color:0xffffff,finish:30},{color:0,finish:28}]}})
  assert.equal(sources(a).length,18)
  a.scheme=makeScheme(a)
  assert.equal(a.scheme.samples[0].color,0)
  assert.equal(a.scheme.samples[5].color,styles[a.plan.style].palette[5])
  changeScheme(a,'source',16)
  assert.equal(a.scheme.samples[0].color,0xffffff)
  assert.equal(schemeSamples(a).filter(s=>s.color===0).length,1)
  for(const p of properties){
    assert.equal(g.command('begin',1,p.id,0,p.style,1,99),0)
    const old=a.plan
    a.scheme=makeScheme(a,(old.style+3)%16)
    a.scheme.mask=2
    a.scheme.whole=true
    const quote=tryScheme(a)
    assert.ok([0,11].includes(quote.status))
    assert.deepEqual(g.read(5).pieces,old.pieces)
    assert.deepEqual(a.plan,old)
    if(!quote.status){
      assert.equal(g.command('restyle',...schemeArgs(a.scheme)),0)
      assert.equal(g.write(a.plan,3),0)
    }
  }
  g.free()
})
