import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {Camera} from '../web/src/camera.js'
import {aperture,readOpening,prepareOpening,updateOpening,openingArgs,closeOpening} from '../web/src/openings.js'
import {wallGaps,newRun,prepareRun} from '../web/src/fitted.js'
import {floorPreview} from '../web/src/plan.js'

const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const near=(x,y,eps=.0002)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y)
async function setup(){
  const g=await Studio.load(module)
  assert.equal(g.command('begin',1,1,0,2,2,99),0)
  return {g,xr:{},get status(){return g.status()},get plan(){return g.read()},get r(){return this.plan.rooms[this.status.room]}}
}
const along=(side,u,depth)=>[[u,-depth],[depth,u],[-u,depth],[-depth,-u]][side]

test('adjusting any shared wall moves the walkable passage and mirrors the opposite frame',async()=>{
  const a=await setup(),{g}=a
  for(let side=0;side<4;side++){
    g.command('begin',1,1,0,2,2,99)
    const depth=(side%2?a.r.w:a.r.d)*.5
    assert.equal(g.command('extend',side,2,4),0)
    g.command('room',0)
    const before=a.plan
    assert.equal(g.command('opening',side,1,1.22,1.1,0,2.21),0)
    const plan=a.plan
    const q=plan.rooms[0].sides[side],back=plan.rooms[1].sides[(side+2)%4]
    near(q.offset,1.1)
    near(back.offset,-1.1)
    near(back.span,1.22)
    near(back.head,2.21)
    assert.equal(plan.works-before.works,250)
    assert.equal(plan.hours-before.hours,4)
    assert.equal(g.command('teleport',...along(side,0,depth)),2)
    assert.equal(g.command('teleport',...along(side,1.1,depth)),0)
    assert.equal(g.command('walk',...along(side,1.1,depth-.45),...along(side,0,1)),0)
    assert.equal(g.status().room,1)
    assert.equal(g.command('walk',...along(side,1.1,depth+.6),...along(side,0,-1)),0)
    assert.equal(g.status().room,0)
    assert.equal(g.command('undo'),0)
    assert.deepEqual(a.plan,before)
    assert.equal(g.command('redo'),0)
    assert.deepEqual(a.plan,plan)
    assert.equal(g.write(plan,3),0)
    const wrong=structuredClone(plan)
    wrong.rooms[1].sides[(side+2)%4].offset=1.1
    assert.notEqual(g.write(wrong,3),0)
    assert.deepEqual(a.plan,plan)
  }
  g.free()
})

test('opening trials are reversible and reprice both finishes using the curved soffit',async()=>{
  const a=await setup(),{g}=a
  assert.equal(g.command('extend',2,4,3.4),0)
  assert.equal(g.command('paint',0,0xffddcc,6,0),0)
  g.command('room',0)
  assert.equal(g.command('paint',2,0xf0e0d0,7,2),0)
  const current=a.plan,firm=g.read(2),revenue=g.read(3).cost,history=g.status().undo
  a.frame=readOpening(a,2)
  assert.equal(a.frame.shared,true)
  updateOpening(a,'profile',4)
  updateOpening(a,'span',1.92)
  updateOpening(a,'head',2.53)
  updateOpening(a,'offset',.74)
  const q=prepareOpening(a)
  assert.equal(q.status,0)
  assert.equal(q.hours,4)
  const net=a.r.w*a.r.h-(1.92*2.53-.96**2*(2-Math.PI/2))
  near(q.area,net)
  assert.deepEqual(g.read(),current)
  assert.deepEqual(g.read(2),firm)
  assert.equal(g.status().undo,history)
  const trial=g.read(5)
  near(trial.rooms[1].sides[0].offset,-.74)
  closeOpening(a)
  assert.deepEqual(g.read(5),current)
  assert.equal(g.command('opening',...openingArgs(a.frame)),0)
  const plan=a.plan
  assert.equal(g.read(3).cost-revenue,q.cost)
  assert.equal(plan.rooms[0].sides[2].cost,Math.ceil(net)*42+54)
  assert.equal(plan.rooms[1].sides[0].cost,Math.ceil(net)*78)
  assert.equal(g.command('undo'),0)
  assert.deepEqual(a.plan,current)
  g.free()
})

test('door clearance, drawn jambs and wall ray hits move with a doorway',async()=>{
  const a=await setup(),{g}=a
  const r=a.r
  assert.equal(g.command('opening',0,1,1.05,1.3,0,2.21),0)
  g.command('view',14,0,0,0,1)
  const camera=new Camera().face([0,1.35,0],[0,1.35,-1],65)
  camera.write(g.x.input,1,1/90)
  g.x.frame()
  const hit=x=>{g.command('hit',x,1.4,0,0,0,-1);return g.args[0]}
  assert.equal(hit(0),16000000)
  assert.equal(hit(1.3),0)
  const table=x=>({version:1,pieces:[{...g.info(16*64),x,z:-r.d/2+.25,w:.4,d:.4}]})
  assert.equal(g.write(table(1.3),4),3)
  assert.equal(g.write(table(0),4),0)
  const saved=a.plan
  assert.equal(g.command('opening',0,1),3)
  assert.deepEqual(saved,a.plan)
  assert.equal(g.command('resize',2.1,r.d,r.h),16)
  assert.deepEqual(saved,a.plan)
  assert.equal(g.command('opening',0,1,.6,.3,0,2.1),16)
  assert.equal(g.command('opening',0,5,.5,0,1.8,1.6),16)
  assert.equal(g.command('opening',0,4,2.6,.3,0,2.11),16)
  assert.equal(g.command('opening',0,0,1,1.3,0,2),16)
  assert.deepEqual(saved,a.plan)
  g.free()
})

test('adjustable windows change available cabinetry runs, floor elevations and net area',async()=>{
  const a=await setup(),{g}=a
  assert.equal(g.command('opening',0,5,1.2,1.15,.8,2.5),0)
  const r=a.r
  const q=readOpening(a,0)
  assert.deepEqual(aperture(r,0),{profile:5,span:1.2,offset:1.15,sill:.8,head:2.5})
  near(q.offset,1.15)
  assert.equal(q.auto,false)
  assert.equal(g.command('quote',0,0x123456,0,1),0)
  near(g.args[1],r.w*r.h-1.2*1.7)
  const gaps=wallGaps(a,0)
  assert.equal(gaps.length,2)
  near(gaps[0].r,1.15-.6-.058)
  near(gaps[1].l,1.15+.6+.058)
  a.run=newRun(a,0,1,1.2)
  a.run.offset=1.2
  assert.equal(prepareRun(a).status,14)
  a.run.offset=-1.2
  assert.equal(prepareRun(a).status,0)
  const svg=floorPreview(a.plan,'West & north',{})
  assert.match(svg,/translate\(1\.15 0\)/)
  assert.doesNotMatch(svg,/NaN|undefined|Infinity/)
  assert.match(svg,/West &amp; north/)
  g.free()
})

test('older plans inherit all six standard profiles and no custom opening survives wall removal',async()=>{
  const a=await setup(),{g}=a
  for(let i=0;i<6;i++){
    g.command('opening',0,i)
    const q=readOpening(a,0)
    const plan=a.plan
    for(const s of plan.rooms[0].sides)for(const k of ['span','offset','sill','head'])delete s[k]
    const standard=aperture(plan.rooms[0],0)
    for(const key of ['span','offset','sill','head'])near(standard[key],q[key])
    assert.equal(g.write(plan,3),0)
  }
  g.command('extend',2,4,4)
  g.command('opening',0,5,1,.6,.85,2)
  assert.equal(g.command('demolish'),0)
  const s=a.r.sides[2]
  assert.deepEqual([s.opening,s.span,s.offset,s.sill,s.head],[0,0,0,0,0])
  g.free()
})

test('curtains may fall across glass, while art needs backing at its actual side, height and offset',async()=>{
  const {g,r}=await setup()
  const single=6*64+4*2
  assert.equal(g.command('buy',single),0)
  const top=g.read().pieces[0].y
  const east=r.w/2,west=-east
  const move=(x,z,y=top)=>g.command('move',x,z,0,0,0,0,0,0,y)
  assert.equal(move(east,0),14)
  assert.equal(move(west,0),0)
  const base=g.read()
  assert.equal(g.command('opening',3,5,1.1,0,.77,2.55),14)
  assert.deepEqual(g.read(),base)
  assert.equal(g.command('opening',3,5,1.1,1.53,.77,2.55),0)
  assert.equal(move(west,-1.53),14)
  assert.equal(move(west,1.53),0)
  assert.equal(g.command('buy',17*64),0)
  assert.equal(g.command('move',east,0,0,0,0,0,0,0,-1),0)
  assert.equal(g.command('opening',1,3),14)
  assert.equal(g.command('remove'),0)
  assert.equal(g.command('opening',1,3),0)
  assert.equal(g.command('select',1),0)
  assert.equal(move(east,0),14)
  assert.equal(g.command('undo'),0)
  assert.equal(g.command('redo'),0)
  g.free()
})
