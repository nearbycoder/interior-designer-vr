import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {IDBFactory} from 'fake-indexeddb'
import {Vault} from '../web/src/storage.js'
import {Studio} from '../web/src/studio.js'

const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
function newDatabase(){
  const memory=new Map()
  Object.defineProperty(globalThis,'indexedDB',{value:new IDBFactory(),configurable:true})
  Object.defineProperty(globalThis,'sessionStorage',{value:{
    getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)
  },configurable:true})
  return memory
}
async function project(id='A'){
  const g=await Studio.load(module)
  g.command('begin',0,0,7,3,0,99)
  g.command('clear')
  const record={id,name:'Oak Street',time:15,room:0,plan:g.read(),start:g.read(1)}
  const firm=g.read(2)
  g.free()
  return {record,firm}
}

test('interrupted edits restore the whole batch with the matching balance',async()=>{
  const memory=newDatabase()
  const a=await Vault.load()
  const {record,firm}=await project()
  const first=a.save(record,firm)
  const second=a.save({...record,id:'B',name:'Parkside'},{...firm,cash:12890})
  const [[key,pending]]=memory.entries()
  assert.equal(JSON.parse(pending).changes.length,2)
  assert.ok(a.saving)
  assert.ok((await Promise.all([first,second])).every(Boolean))
  assert.equal(memory.size,0)
  a.db.close()
  const fresh=newDatabase()
  fresh.set(key,pending)
  const b=await Vault.load()
  assert.equal(b.active,'B')
  assert.equal(b.projects.size,2)
  // JSON canonicalizes the sign of zero, including centered X and Z coordinates.
  assert.equal(JSON.stringify(b.projects.get('A').plan),JSON.stringify(record.plan))
  assert.equal(b.firm.cash,12890)
  assert.equal(fresh.size,0)
  b.db.close()
})

test('a stale tab cannot spend a second fee, erase a design or write over a later save',async()=>{
  newDatabase()
  const a=await Vault.load()
  const {record,firm}=await project()
  assert.ok(await a.save(record,firm))
  const b=await Vault.load()
  const old=b.projects.get('A')
  record.name='Finished'
  record.plan.complete=true
  record.settlement={score:92}
  assert.ok(await a.save(record,{...firm,cash:22000,projects:1}))
  await b.save(old,b.firm,null,false)
  assert.equal(b.conflicted,false)
  const errors=[]
  b.failed=e=>errors.push(e)
  old.name='Other work'
  assert.equal(await b.save(old,{...firm,cash:80000}),false)
  assert.equal(await b.save(null,null,'A'),false)
  assert.equal(errors.length,1)
  assert.equal(errors[0].name,'SaveConflict')
  assert.equal(b.conflicted,true)
  const c=await Vault.load()
  assert.equal(c.active,'A')
  assert.equal(c.firm.cash,22000)
  assert.equal(c.projects.get('A').name,'Finished')
  assert.equal(c.projects.get('A').settlement.score,92)
  const recovered=c.list().find(item=>item.id!=='A')
  assert.equal(recovered.name,'Other work · Recovered')
  assert.equal(recovered.plan.complete,false)
  assert.equal(recovered.plan.mode,1)
  assert.equal(recovered.plan.acquisition,0)
  assert.equal(recovered.start.mode,1)
  const g=await Studio.load(module)
  assert.equal(g.write({plan:recovered.plan,start:recovered.start},5),0)
  assert.equal(g.read().mode,1)
  g.free()
  for(const vault of [a,b,c])vault.db.close()
})

test('camera saves do not conflict with an open tab and storage denial is recoverable',async()=>{
  newDatabase()
  const a=await Vault.load()
  const {record,firm}=await project()
  assert.ok(await a.save(record,firm))
  const b=await Vault.load()
  assert.ok(await b.save({...record,time:19},firm,null,false))
  sessionStorage.setItem=()=>{throw Error('denied')}
  record.time=13
  assert.ok(await a.save(record,firm))
  const c=await Vault.load()
  assert.equal(c.projects.get('A').time,13)
  assert.equal(c.projects.size,1)
  for(const vault of [a,b,c])vault.db.close()
  const ephemeral=new Vault(null)
  assert.equal(await ephemeral.save(record,firm),false)
  assert.equal(ephemeral.label,'In memory')
  assert.equal(ephemeral.list().length,1)
})

test('invalid or unrelated originals leave the live project and its history intact',async()=>{
  const g=await Studio.load(module)
  g.command('begin',1,1,0,1,2,0)
  g.command('buy',0,0,0)
  const plan=g.read(),status=g.status()
  const {record}=await project()
  assert.equal(g.write({plan:record.plan,start:g.read(1)},5),8)
  assert.equal(g.write({plan:record.plan,start:{...record.start,rooms:[]}},5),8)
  assert.deepEqual(g.read(),plan)
  assert.deepEqual(g.status(),status)
  assert.equal(g.command('undo'),0)
  assert.equal(g.read().pieces.length,0)
  assert.equal(g.write({plan:record.plan,start:record.start},5),0)
  assert.equal(JSON.stringify(g.read(1)),JSON.stringify(record.start))
  assert.equal(JSON.stringify(g.read()),JSON.stringify(record.plan))
  g.free()
})
