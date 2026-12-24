import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Studio} from '../web/src/studio.js'
import {spacing,allowed,spans,unitScale} from '../web/src/spacing.js'
import {OUT_INSTANCES} from '../host/abi.js'
import {rig} from './rig.mjs'

const mod=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const near=(x,y,eps=.0001)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y)
async function room(){
  const g=await Studio.load(mod)
  g.command('begin',1,1,8,2,2,99)
  for(let i=0;i<4;i++)g.command('opening',i,0)
  const add=(x,z,w,d,angle=0,family=16,h=0.6)=>{
    const v={...g.info(family*64),x,z,w,d,h,angle}
    assert.equal(g.write({version:1,pieces:[v]},4),0)
    return g.status().selected
  }
  return {g,add,prefs:{units:'m'},get plan(){return g.read()},get selected(){return this.plan.pieces.find(p=>p.id===g.status().selected)}}
}

test('wall gaps respect the oriented footprint and exact free placement at every rotation',async()=>{
  const a=await room(),{g}=a,r=a.plan.rooms[0]
  a.add(0,0,.82,.52)
  for(const angle of [-147,-90,0,17,27.5,45,72,90,137,180,263]){
    assert.equal(g.command('move',.12,-.18,angle),0)
    const q=spacing(a)
    const x=angle*Math.PI/180
    near(q.w,.82*Math.abs(Math.cos(x))+.52*Math.abs(Math.sin(x)))
    near(q.d,.82*Math.abs(Math.sin(x))+.52*Math.abs(Math.cos(x)))
    near(q.wall[1]+q.wall[3]+q.w,r.w)
    near(q.wall[0]+q.wall[2]+q.d,r.d)
    for(const i of [0,1,2,3]){
      const distance=(i+1)*.173
      assert.equal(g.command('align',i,0,distance),0)
      const m=spacing(a)
      near(m.wall[i],distance)
      const line=spans(a,m)[i]
      near(Math.hypot(line.x-line.u,line.z-line.v),distance)
    }
    assert.equal(g.command('align',6),0)
    near(a.selected.x,0)
    near(a.selected.z,0)
  }
  near(unitScale(a),100)
  a.prefs.units='ft';near(unitScale(a),39.3700787)
  g.free()
})

test('precise group centering accounts for supported objects, locks and undo',async()=>{
  const a=await room(),{g}=a
  const left=a.add(-1.35,.25,.64,.5)
  const lamp=a.add(-1.35,.25,.25,.25,0,36,.4)
  assert.ok(a.selected.y>0.6)
  const right=a.add(.8,.25,.84,.4)
  g.command('select',left)
  assert.equal(g.command('link',right),0)
  const before=g.read()
  assert.equal(spacing(a).count,3)
  assert.equal(g.command('align',6),0)
  near(spacing(a).x,0)
  near(spacing(a).z,0)
  near(a.plan.pieces[1].x,a.plan.pieces[0].x)
  near(a.plan.pieces[2].x-a.plan.pieces[0].x,2.15)
  assert.equal(g.command('undo'),0)
  assert.deepEqual(a.plan,before)
  g.command('select',lamp);g.command('lock');g.command('select',left)
  const locked=a.plan
  assert.equal(g.command('align',4),6)
  assert.deepEqual(locked,a.plan)
  g.free()
})

test('align near a reference, match angle or balance between two neighbors',async()=>{
  const a=await room(),{g}=a
  const ref=a.add(0,0,1,.6,30)
  const v=a.add(-1.7,1.1,.55,.35)
  for(let i=0;i<4;i++){
    assert.equal(g.command('align',7+i,ref,.137),0)
    const q=spacing(a),facing=(i+2)%4
    near(q.gap[facing],.137)
    assert.equal(q.near[facing],ref)
    near(i%2?q.z:q.x,0)
  }
  assert.equal(g.command('align',11,ref),0)
  near(a.selected.angle,30)
  const okay=a.plan
  assert.equal(g.command('align',6,ref),2)
  assert.deepEqual(a.plan,okay)
  assert.equal(g.command('align',7,0),8)
  assert.equal(g.command('align',3,v),8)
  assert.equal(g.command('align',0,17000),5)
  assert.equal(g.command('move',-1.7,1.5,0),0)
  assert.equal(g.command('align',0,ref),0)
  near(spacing(a).edges[0],-0.509808)
  assert.equal(g.command('align',2,ref),0)
  near(spacing(a).edges[2],.509808)
  g.command('clear')
  const l=a.add(-2,0,.4,.4),r=a.add(1.6,0,.6,.4)
  a.add(0,0,.5,.5)
  assert.equal(g.command('align',12),0)
  const balanced=spacing(a)
  near(balanced.gap[1],balanced.gap[3])
  near(balanced.x,-.25)
  assert.equal(balanced.near[1],r)
  assert.equal(balanced.near[3],l)
  g.free()
})

test('aligned wall mounts remain on the wall and occupied doors reject a move',async()=>{
  const a=await room(),{g}=a
  assert.equal(g.command('opening',0,1),0)
  const chair=a.add(0,0,.8,.8)
  const old=a.plan
  assert.equal(g.command('align',0,0,.01),3)
  assert.deepEqual(a.plan,old)
  const picture=a.add(1.6,-2.4,.62,.04,0,6,.6)
  const q=spacing(a)
  assert.equal(q.axes,1)
  assert.equal(allowed(q,0),false)
  assert.equal(allowed(q,3),true)
  const z=a.selected.z
  assert.equal(g.command('align',3,0,.1),0)
  near(a.selected.z,z)
  assert.equal(a.selected.id,picture)
  assert.equal(g.command('align',0,0,.2),11)
  assert.equal(g.command('align',11,chair),8)
  const saved=a.plan
  assert.equal(g.command('align',1,0,15),1)
  assert.deepEqual(a.plan,saved)
  assert.equal(g.command('before',1),0)
  assert.equal(g.command('align',3),10)
  g.free()
})

test('preview distances track a drag without changing the original or consuming a history step',async()=>{
  const a=await room(),{g}=a
  a.add(0,0,.4,.4)
  const old=a.plan,steps=g.status().undo
  assert.equal(g.command('preview',.85,-.55,23),0)
  near(spacing(a,true).x,.85)
  near(spacing(a,true).z,-.55)
  near(spacing(a).x,0)
  assert.equal(g.command('cancel'),0)
  assert.deepEqual(a.plan,old)
  assert.equal(g.status().undo,steps)
  const f=rig(g)
  // The tray settles in front of the player over the first few frames.
  for(let i=0;i<30;i++)f()
  const count=f()[OUT_INSTANCES]
  g.command('guidelines',1)
  assert.ok(f()[OUT_INSTANCES]>count)
  g.command('guidelines',0)
  // The frame of a redraw submits everything for the cached shadows, even what is out of view.
  f();assert.equal(f()[OUT_INSTANCES],count)
  g.free()
})
