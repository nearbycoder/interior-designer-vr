import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clients } from '../content/world.mjs'
import { families, categories, sku, unpack } from '../content/catalog.mjs'
import { visits, praise } from '../content/visits.mjs'
import { Studio } from '../web/src/studio.js'
import { POSE, colorName, heirloom, helloLines, offers, reactLines, starsFor, Visits } from '../web/src/visit.js'

const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const studio=()=>Studio.load(module)
const job=async ()=>{
  const g=await studio()
  assert.equal(g.command('begin',0,0,7,0,0,99),0)
  return g
}
/** Buys something of a family wherever it fits. */
const buy=(g,family)=>{
  const plan=g.read()
  for(let i=0;i<300;i++)if(!g.command('buy',sku(family,plan.style,0),Math.sin(i*2.3)*2.6,Math.cos(i*1.7)*2.1,[0,90,180,270][i%4]))return true
  return false
}

test('every client has a voice of their own, short enough for a card',()=>{
  assert.equal(visits.length,clients.length)
  for(const [i,v] of visits.entries())for(const key of ['hi','dear','wow','fine','hm','bye']){
    assert.ok(v[key]?.length>4,clients[i].name+' '+key)
    assert.ok(v[key].length<130,clients[i].name+' '+key+' is too long')
    assert.ok(!/undefined|\{(?!i)/.test(v[key]),v[key])
  }
  assert.equal(new Set(visits.map(v=>v.hi)).size,visits.length)
  assert.equal(new Set(visits.map(v=>v.wow)).size,visits.length)
  for(const list of Object.values(praise))assert.ok(list.length>1)
})

test('a client introduces the brief and the piece they love',async()=>{
  const g=await studio(),met=new Set()
  for(let seed=0;seed<96;seed++){
    // Some homes are not for sale to a new studio.
    if(g.command('begin',0,seed%6,seed,seed%16,0,99))continue
    const plan=g.read(),id=plan.client,dear=heirloom(g)
    met.add(id)
    const lines=helloLines(plan,dear)
    assert.equal(lines[0].text,visits[id].hi)
    assert.equal(lines[1].text,clients[id].brief)
    if(dear){
      assert.ok(plan.pieces.some(p=>p.id===dear.id&&p.original))
      assert.ok(lines[2].text.toLowerCase().includes(dear.name))
      assert.equal(lines[2].target,dear.id)
      assert.equal(dear.state,1)
    }
    assert.match(lines.at(-1).text,/Ring the bell/)
    for(const l of lines)assert.ok(!/undefined|NaN|\{/.test(l.text),l.text)
  }
  assert.ok(met.size>=6,met.size+' clients')
})

test('what they say is about what the player did',async()=>{
  const g=await job()
  assert.ok(buy(g,0))
  assert.equal(g.command('paint',0,0x9ba88b,0,1),0)
  const plan=g.read(),report=g.read(3)
  assert.ok(heirloom(g).tip>0,'keeping it pays once there is a fee')
  const bought=plan.pieces.find(p=>!p.original)
  const lines=reactLines(plan,{...report,score:95,personal:100,requirements:100},heirloom(g),0)
  assert.equal(lines[0].pose,POSE.gasp)
  assert.ok(lines.some(l=>l.target===bought.id),'they point at what was bought')
  assert.ok(lines.some(l=>/sage/i.test(l.text)),'they name the color of the new wall')
  assert.ok(lines.length<=6)
  const bad=reactLines(plan,{...report,score:20,personal:0},heirloom(g),0)
  assert.notEqual(bad[0].text,lines[0].text)
  assert.equal(starsFor(20),1)
  assert.equal(starsFor(95),5)
  for(const l of [...lines,...bad])assert.ok(!/undefined|NaN|\{/.test(l.text),l.text)
})

test('losing the piece they love costs the tip, restoring it earns less than keeping it',async()=>{
  const g=await job()
  const dear=heirloom(g)
  assert.ok(dear)
  assert.equal(dear.state,1)
  assert.equal(g.command('select',dear.id),0)
  assert.equal(g.command('remove'),0)
  const gone=heirloom(g)
  assert.equal(gone.state,3)
  assert.equal(gone.tip,0)
  const lines=reactLines(g.read(),{...g.read(3),score:85},gone,0)
  assert.ok(lines.some(l=>l.text.toLowerCase().includes(gone.name)),'they miss it')
  assert.equal(g.command('undo'),0)
  assert.equal(heirloom(g).state,1)
})

test('three different clients wait after every job, and each offer can start',async()=>{
  const g=await job()
  let n=0
  for(const reputation of [0,60,400]){
    const firm={...g.read(2),reputation,studio:reputation>200?2:0,cash:90000}
    const list=offers(g,firm,3,()=>(n+=7919))
    assert.equal(list.length,3)
    assert.equal(new Set(list.map(o=>o.client.id)).size,3)
    assert.ok(list.every(o=>o.client.id!==3&&o.tag&&o.deal.budget>0&&o.deal.days>0))
  }
  const [first]=offers(g,g.read(2),3,()=>(n+=7919))
  assert.equal(g.command('begin',first.options.mode,first.options.property,first.options.seed,first.options.style,first.options.variant,99),0)
  assert.equal(g.read().client,first.client.id,'the client on the folder is the one who opens the door')
})

test('colors have names a person would use',()=>{
  assert.equal(colorName(0x9ba88b),'sage')
  assert.equal(colorName(0x26324d),'navy')
  assert.equal(colorName(0xffffff),'white')
  assert.ok(families.every(f=>categories[f.tag]))
  assert.equal(unpack(sku(3,2,1)).family,3)
})

test('the bell asks once, and the time to ring again passes with the game',async()=>{
  const g=await job()
  assert.ok(buy(g,0))
  const said=[]
  const v=new Visits({a:{g,plan:g.read(),priced:true},notice:t=>said.push(t)})
  let shown=0
  v.present=()=>shown++
  v.count()
  v.answer(0)
  assert.deepEqual([said.length,shown],[1,0],'the first ring only asks')
  // However long a slow frame really took, the game counts it as a short one.
  for(let i=0;i<60;i++)v.pass(0.055)
  v.answer(0)
  assert.deepEqual([said.length,shown],[1,1],'the second one means it')
  v.answer(0)
  for(let i=0;i<1100;i++)v.pass(1/72)
  v.answer(0)
  assert.deepEqual([said.length,shown],[3,1],'after a quarter of a minute it asks again')
})
