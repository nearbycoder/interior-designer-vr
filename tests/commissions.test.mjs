import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {families,roles,styles,sku} from '../content/catalog.mjs'
import {properties,clients} from '../content/world.mjs'
import {challenges} from '../content/commissions.mjs'
import {challenge,suggestion,response} from '../web/src/advice.js'

const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))

test('all fictional clients and themes are reachable, previewing a contract is read-only',async()=>{
  const g=await Studio.load(module)
  const before=g.read(),firm=g.read(2)
  const reached=new Set(),themes=new Set()
  for(const role of roles.keys()){
    for(const home of [properties[0],properties[9]]){
      for(let seed=0;seed<128;seed++){
        const b=g.offer({mode:4,property:home.id,seed,style:home.style,use:role})
        const c=clients[b.client]
        assert.ok(c.rooms.includes(role),c.name+' in '+roles[role])
        assert.deepEqual(b.needs.map(n=>[n.tag,n.count]),c.requests)
        assert.equal(b.needs.length,4)
        assert.ok(b.days>0&&b.budget>0)
        reached.add(c.id)
        themes.add(b.theme)
      }
    }
  }
  assert.equal(reached.size,clients.length)
  assert.equal(themes.size,challenges.length)
  assert.deepEqual(g.read(),before)
  assert.deepEqual(g.read(2),firm)
  g.free()
})

test('proposals, deposits, short briefs and actual portfolios agree across modes',async()=>{
  const g=await Studio.load(module)
  for(const mode of [0,2,3,4,6,7,8]){
    const property=mode===3?5:mode===7?11:mode===2?14:0
    const before=g.read(2)
    const b=g.offer({mode,property,seed:793,style:6})
    assert.deepEqual(before,g.read(2))
    assert.equal(g.command('begin',mode,property,793,6,0,99),0)
    const {client,budget,days,acquisition,needs}=g.read()
    assert.deepEqual({...b,theme:undefined},{client,budget,days,acquisition,needs,theme:undefined})
    assert.equal(g.read(2).cash,before.cash-Math.floor(acquisition/8))
    assert.ok(suggestion(g.read(),g.read(3)).length>10)
    if(mode===2)assert.equal(g.command('withdraw'),0)
  }
  g.free()
})

test('a client rewards the position, warmth and working state of a bedside lamp',async()=>{
  const g=await Studio.load(module)
  let seed=0
  while(seed<100&&g.offer({mode:4,property:6,seed,style:3}).client!==17)seed++
  assert.ok(seed<100)
  assert.equal(g.command('begin',4,6,seed,3,0,99),0)
  g.command('clear')
  assert.equal(g.command('buy',sku(12,3),0,0),0)
  assert.equal(g.command('buy',sku(3,3),1.48,0),0)
  const light=g.read().pieces.at(-1)
  const turn=(kelvin,power)=>g.command('finish',light.color,light.accent,light.metal,light.finish,kelvin,power)
  turn(5000,85)
  const cold=g.read(3)
  assert.equal(cold.personal,0)
  turn(2700,0)
  assert.equal(g.read(3).personal,0)
  turn(2700,80)
  const warm=g.read(3)
  assert.equal(warm.personal,100)
  assert.ok(warm.score>cold.score)
  assert.equal(response(g.read(),{...warm,score:94}),clients[17].thanks)
  assert.equal(g.command('move',2.48,0,0,0,0,0,0,0,-1),0)
  assert.equal(g.read(3).personal,0)
  g.command('undo')
  assert.equal(g.read(3).personal,100)
  g.free()
})

test('every challenge constraint has a working solution that survives undo and restore',async()=>{
  const g=await Studio.load(module)
  for(const theme of challenges){
    let seed=0
    while(seed<512&&g.offer({mode:4,property:0,seed,style:2}).theme!==theme.id)seed++
    assert.ok(seed<512)
    assert.equal(g.command('begin',4,0,seed,2,0,99),0)
    const buy=(model,x,z,style=2)=>assert.equal(g.command('buy',sku(families.find(f=>f.model===model).id,style),x,z),0)
    const wall=(k,f,ink=0xe0dac3)=>assert.equal(g.command('paint',k,ink,f,1),0)
    assert.equal(challenge(g.read(),g.read(3)).done,false)
    switch(theme.metric){
      case 'reuse':{
        for(const v of g.read().pieces.slice(0,2)){
          g.command('select',v.id)
          assert.equal(g.command('finish',0xa59981,v.accent,v.metal,v.finish,2800,90),0)
        }
        break
      }
      case 'contrast':wall(0,0);wall(2,17);break
      case 'warm':
        for(const x of [-1.14,1.09]){
          buy('sconce',x,0)
          const v=g.read().pieces.at(-1)
          g.command('finish',v.color,v.accent,v.metal,v.finish,2700,88)
        }
        break
      case 'styles':for(const id of [1,4,10])buy('books',0,1,id);break
      case 'materials':wall(0,0);wall(2,17);wall(4,12);break
      case 'speed':for(const wallId of [0,1,2,3])wall(wallId,28);break
      case 'green':for(const x of [-1,0,1])buy('fern',x,1.1);break
      case 'reserve':{
        for(const n of g.read().needs){
          const f=families.filter(f=>f.tag===n.tag).sort((a,b)=>a.price-b.price)[0]
          for(let i=0;i<n.count;i++)buy(f.model,0,1.18)
        }
        break
      }
      default:assert.fail('add tests for '+theme.metric)
    }
    const plan=g.read(),report=g.read(3)
    assert.equal(challenge(plan,report).done,true,theme.title)
    assert.equal(report.condition,100,theme.title)
    assert.equal(g.command('undo'),0)
    assert.equal(g.command('redo'),0)
    assert.deepEqual(g.read(3),report)
    assert.equal(g.write(plan),0)
    assert.deepEqual(g.read(3),report)
  }
  g.free()
})

test('all request combinations are affordable even without restoration discounts',async()=>{
  const g=await Studio.load(module)
  for(const style of styles.keys()){
    for(const site of properties){
      for(let seed=1;seed<=20;seed++){
        const b=g.offer({mode:8,property:site.id,style,seed})
        const least=b.needs.reduce((sum,n)=>{
          const ids=families.filter(f=>f.tag===n.tag&&!f.tier)
          return sum+Math.min(...ids.map(f=>g.info(sku(f.id,style)).price))*n.count
        },0)
        assert.ok(least<=b.budget*0.85,clients[b.client].name+' in '+site.name+' at '+least)
      }
    }
  }
  g.free()
})
