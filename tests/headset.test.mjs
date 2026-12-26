import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Studio } from '../web/src/studio.js'
import * as abi from '../host/abi.js'
import { rig } from './rig.mjs'
const module=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
async function ready(){
  const g=await Studio.load(module)
  g.command('begin',1,1,0,2,2,99)
  g.command('comfort',12,30,1.6,0,0.05,1,0,0x123456,0,1,1)
  return g
}
test('the tablet stays away until it is asked for, then answers to a ray and to a finger',async()=>{
  const g=await ready()
  const frame=rig(g)
  // Straight at the middle of the glass from the position of the head.
  const hand={yaw:Math.atan2(0.17,0.545),pitch:-Math.atan2(0.145,Math.hypot(0.17,0.545))}
  for(let i=0;i<4;i++)frame([hand])
  assert.equal(frame([hand])[26]&16,0)
  g.command('xr',2,1)
  for(let i=0;i<3;i++)frame([hand])
  const out=frame([{...hand,trigger:1}])
  assert.equal(out[21],1)
  assert.ok(Math.abs(out[22]-512)<5 && Math.abs(out[23]-360)<5)
  assert.equal(frame([{...hand,trigger:1}])[21],0)
  frame([hand])
  // The same spot, touched. No button is pressed. One touch is one action.
  const near=d=>({x:-0.17+Math.sin(17*Math.PI/180)*Math.cos(15*Math.PI/180)*d,y:1.33-0.145+Math.sin(15*Math.PI/180)*d,z:-0.545+Math.cos(17*Math.PI/180)*Math.cos(15*Math.PI/180)*d})
  // Aim is steadied, so give each position a few frames.
  const settle=d=>Array.from({length:9},()=>frame([near(d)])).filter(out=>out[21])
  assert.equal(settle(0.04).length,0)
  const touch=settle(-0.003)
  assert.deepEqual(touch.map(out=>out[21]),[1])
  assert.ok(Math.abs(touch[0][22]-512)<20&&Math.abs(touch[0][23]-360)<20)
  assert.equal(settle(-0.008).length,0)
  assert.equal(settle(0.012).length,0)
  settle(0.03)
  assert.equal(settle(0).length,1)
  frame([hand])
  const toggle=frame([{...hand,extra:abi.BTN_SECONDARY}])
  assert.equal(toggle[21],5)
  assert.equal(toggle[26]&16,0)
  g.command('xr',4)
  const mini=frame([hand])
  assert.equal(mini[26]&15,3)
  assert.ok(g.x.env[92]<0.25)
  g.command('xr',3)
  assert.equal(frame([hand])[26]&15,0)
  assert.equal(g.x.env[92],1)
  g.free()
})
test('grab, drag and release move in model space. Undo restores the pose',async()=>{
  const g=await ready()
  assert.equal(g.command('buy',64,0,0),0)
  g.command('select',0)
  const frame=rig(g)
  g.command('xr',2,0)
  const a={pitch:-0.39}
  for(let i=0;i<5;i++)frame([a])
  const down=frame([{...a,trigger:1}])
  assert.equal(down[21],3)
  assert.equal(down[27],1)
  assert.equal(down[26]&32,32)
  const hold={...a,trigger:1,yaw:-0.208}
  for(let j=0;j<9;j++)frame([hold])
  assert.equal(g.status().preview,1)
  const up=frame([{...hold,trigger:0}])
  assert.equal(up[21],2)
  assert.equal(up[28],0)
  assert.ok(g.read().pieces[0].x>0.2)
  assert.equal(g.command('undo'),0)
  assert.equal(g.read().pieces[0].x,0)
  g.free()
})
test('an interrupted grip cancels the preview without changing the ledger',async()=>{
  const g=await ready()
  g.command('buy',64,0,0)
  const before=g.read()
  const frame=rig(g)
  g.command('xr',2,0)
  const a={pitch:-0.39}
  frame([a])
  frame([{...a,squeeze:1}])
  for(let i=0;i<10;i++)frame([{...a,squeeze:1,x:0.27}])
  assert.equal(g.status().preview,1)
  for(let i=0;i<48;i++)frame([])
  assert.equal(g.status().preview,0)
  assert.deepEqual(g.read(),before)
  g.free()
})
test('a connected controller without a pose cannot press, grab, undo or switch views',async t=>{
  const g=await ready(),frame=rig(g)
  t.after(()=>g.free())
  assert.equal(g.command('buy',64,0,0),0)
  g.command('select',0)
  const aim={pitch:-0.39}
  for(let i=0;i<8;i++)frame([aim])
  const plan=g.read(),before=g.status()
  const blind={...aim,trigger:1,squeeze:1,extra:abi.BTN_SECONDARY,tracked:0}
  for(let i=0;i<45;i++)assert.equal(frame([blind])[21],0)
  for(const side of [0,1]){
    const h={side,tracked:0,extra:abi.BTN_PRIMARY}
    assert.equal(frame([h])[26]&15,0)
    assert.equal(frame([{...h,tracked:abi.TRACKED_AIM}])[26]&15,0)
    frame([{side}])
  }
  assert.deepEqual(g.read(),plan)
  assert.deepEqual(g.status(),before)
  for(let i=0;i<8;i++)frame([aim])
  frame([{...aim,trigger:1,tracked:0}])
  for(let i=0;i<5;i++)assert.equal(frame([{...aim,trigger:1}])[26]&32,0,'wait for a fresh press')
  frame([aim])
  assert.equal(frame([{...aim,trigger:1,tracked:abi.TRACKED_AIM}])[26]&32,32)
})
test('losing both poses stops a walking or turning controller until either pose returns',async t=>{
  const g=await ready(),frame=rig(g)
  t.after(()=>g.free())
  g.command('comfort',12,0,1.6,0,0.05,1,0,0x123456,0,1,1)
  const hands=[{side:0},{side:1}]
  const step=n=>{
    for(let i=0;i<n;i++)frame(hands)
    return [...g.x.input.slice(abi.IN_HEAD,abi.IN_HEAD+7)]
  }
  const start=step(5)
  hands[0]={side:0,tracked:0,stick:[0,-1]}
  hands[1]={side:1,tracked:0,stick:[1,0]}
  assert.deepEqual(step(50),start)
  hands[0].tracked=abi.TRACKED_GRIP
  hands[1].tracked=abi.TRACKED_AIM
  const moving=step(15)
  assert.ok(moving[2]<start[2]-.08&&Math.abs(moving[4]-start[4])>.03)
  hands[0].tracked=hands[1].tracked=0
  const stopped=step(1)
  assert.deepEqual(step(50),stopped)
  hands[0].tracked=abi.TRACKED_AIM
  hands[1].tracked=abi.TRACKED_GRIP
  const resumed=step(15)
  assert.ok(resumed[2]<stopped[2]-.08&&Math.abs(resumed[4]-stopped[4])>.03)
})
test('hiding a connected controller cannot re-arm a snap turn or swap stick roles',async t=>{
  const g=await ready(),frame=rig(g)
  t.after(()=>g.free())
  const left={side:0},right={side:1,stick:[1,0]}
  const step=n=>{
    for(let i=0;i<n;i++)frame([left,right])
    return [...g.x.input.slice(abi.IN_HEAD,abi.IN_HEAD+7)]
  }
  const turned=step(5)
  assert.ok(Math.abs(turned[4])>.2)
  right.tracked=0
  assert.deepEqual(step(50),turned)
  right.tracked=abi.TRACKED_AIM
  assert.deepEqual(step(8),turned)
  right.stick=[0,-1]
  left.tracked=0
  assert.deepEqual(step(50),turned)
  left.tracked=abi.TRACKED_GRIP
  right.stick=[1,0]
  assert.notEqual(step(5)[4],turned[4])
})
for(const button of ['trigger','squeeze'])test('a pose gap preserves a '+button+' hold but cannot confirm a move',async t=>{
  const g=await ready(),frame=rig(g)
  t.after(()=>g.free())
  g.command('buy',64,0,0)
  const before=g.read(),bill=g.read(3)
  const aim={pitch:-0.39},move={...aim,[button]:1,x:.37}
  function hold(){
    for(let i=0;i<12;i++)frame([aim])
    assert.equal(frame([{...aim,[button]:1}])[26]&32,32)
    for(let i=0;i<12;i++)frame([move])
    assert.equal(g.status().preview,1)
  }
  hold()
  for(let i=0;i<10;i++)assert.equal(frame([{...move,tracked:0}])[26]&32,32)
  assert.equal(frame([move])[26]&32,32)
  assert.equal(frame([{...move,[button]:0}])[21],2)
  assert.ok(g.read().pieces[0].x>.2)
  assert.equal(g.command('undo'),0)
  for(const n of [8,40]){
    hold()
    for(let i=0;i<n;i++)frame([{...move,tracked:0,[button]:0}])
    assert.deepEqual(g.read(),before)
    frame([aim])
    assert.equal(g.status().preview,0)
    assert.deepEqual(g.read(),before)
    assert.deepEqual(g.read(3),bill)
    assert.equal(g.status().redo,1)
  }
  hold()
  for(let i=0;i<45;i++)frame([{...move,tracked:0}])
  assert.equal(g.status().preview,0)
  assert.equal(frame([move])[26]&32,0)
  assert.deepEqual(g.read(),before)
})
test('AR floor measurement and sample placement never enter the project file',async()=>{
  const g=await ready()
  const original=g.read()
  const frame=rig(g,abi.MODE_AR)
  const plane=[0,0,-0.4,0,0,0,1,2.1,2.6,1,17,0]
  g.command('xr',2,0)
  g.command('comfort',15,30,0,0,0.05,1,5,0x990000,0,0,1)
  const hand={pitch:-0.839}
  const initial=frame([hand],[plane])
  assert.equal(initial[26]&15,4)
  assert.equal(initial[31],1)
  assert.equal(g.command('xr',11),0)
  assert.ok(Math.abs(g.args[0]-4.2)<0.001 && Math.abs(g.args[1]-5.2)<0.001)
  const sample=frame([{...hand,trigger:1}],[plane])
  assert.equal(sample[21],11)
  assert.equal(sample[28],0)
  g.command('xr',11)
  assert.equal(g.args[3],1)
  assert.deepEqual(g.read(),original)
  g.command('xr',8)
  g.command('xr',11)
  assert.equal(g.args[3],0)
  g.free()
})

test('a reviewed room uses only dimensions, rejects stale anchors, and supports manual AR placement',async()=>{
  const g=await ready()
  const original=g.read()
  const firm=g.read(2)
  const frame=rig(g,abi.MODE_AR)
  const wall=[0,1.7,-2.7,0.707107,0,0,0.707107,2.7,1.7,2,622376,0]
  const floor=[1.5443,0.1,-3.7225,0,0.707107,0,0.707107,2.312,1.746,1,622375,0]
  const other=[8.6,2.55,0,1,0,0,0,1.6,1.6,3,622377,0]
  const ceiling=[1.5443,2.84,-3.7225,1,0,0,0,2.312,1.746,3,622378,0]
  frame([],[wall,floor,other,ceiling])
  assert.equal(g.command('xr',11),0)
  const [w,d,n,,h,id]=g.args
  assert.equal(id,622375)
  assert.equal(n,4)
  assert.ok(Math.abs(h-2.74)<0.0001)
  assert.equal(g.command('xr',17,1.24,d,h,1,id),1)
  assert.equal(g.command('xr',17,w,d,7,1,id),1)
  frame([],[wall])
  assert.equal(g.command('xr',17,w,d,h,1,id),12)
  assert.deepEqual(g.read(),original)
  frame([],[floor,ceiling])
  assert.equal(g.command('xr',17,w,d,h,1,id),0)
  frame([],[floor,ceiling])
  const plan=g.read()
  assert.equal(plan.mode,1)
  assert.equal(plan.pieces.length,0)
  assert.equal(plan.rooms.length,1)
  assert.ok(Math.abs(plan.rooms[0].w-4.62)<0.0001)
  assert.ok(Math.abs(plan.rooms[0].d-3.49)<0.0001)
  assert.equal(plan.rooms[0].use_id,1)
  assert.deepEqual(plan,g.read(1))
  assert.deepEqual(firm,g.read(2))
  assert.equal(g.status().undo,0)
  assert.doesNotMatch(JSON.stringify(plan),/62237|1\.5443|3\.7225|0\.707|pose|surfaces|mapped|plane|anchor/)
  assert.equal(g.command('buy',64,0,0),0)
  const placed=g.read()
  assert.equal(g.command('xr',18,0.1,0.02,0,-90),0)
  frame([],[floor])
  assert.deepEqual(g.read(),placed)
  frame([],[])
  assert.equal(g.command('xr',17,3.2,2.6,2.35,4,0),0)
  assert.equal(g.read().rooms[0].use_id,4)
  assert.equal(g.write(g.read(),3),0)
  assert.equal(g.command('xr',0),0)
  assert.equal(g.command('xr',17,4,5,3,0,0),8)
  assert.equal(g.command('xr',11),8)
  g.free()
})


test('a seated two-grip gesture scales the dollhouse and releases without changing the plan',async()=>{
  const g=await ready()
  const original=g.read()
  const frame=rig(g)
  frame()
  g.command('xr',2,0)
  g.command('xr',4)
  const left={side:0,x:-0.17,y:1.04,z:-0.12,pitch:0.62}
  const right={side:1,x:0.17,y:1.04,z:-0.12,pitch:0.62}
  frame([left,right])
  const scale=g.x.env[92]
  frame([{...left,squeeze:1},right])
  frame([{...left,squeeze:1},{...right,squeeze:1}])
  for(let j=0;j<8;j++)frame([{...left,squeeze:1,tracked:0},{...right,squeeze:1}])
  assert.equal(g.x.env[92],scale)
  for(let j=0;j<10;j++)frame([{...left,x:-0.234,squeeze:1},{...right,x:0.234,z:-0.2,squeeze:1}])
  const bigger=g.x.env[92]
  assert.ok(bigger>scale*1.24)
  frame([left,right])
  frame([])
  assert.equal(g.x.env[92],bigger)
  assert.deepEqual(g.read(),original)
  assert.equal(g.command('xr',3),0)
  frame([])
  assert.equal(g.x.env[92],1)
  g.free()
})
