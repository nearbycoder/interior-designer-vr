import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Player } from './player.mjs'
import { Daylight, panes } from '../host/gl/daylight.js'
import { fillVolume } from '../host/gl/light-cache.js'

const wasm=await WebAssembly.compile(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const SIZE=[80,40,80]
/** A canvas that only remembers how often it was asked to take a new volume. */
function canvas(){
  const calls={upload:0}
  return [new Proxy({},{get:(_,name)=>()=>{if(name==='texSubImage3D')calls.upload++;return 1}}),calls]
}
async function room(){
  const p=await Player.load(wasm)
  p.g.command('begin',0,0,0,0)
  p.g.command('xr',1)
  p.frame(60)
  const field=new Uint8Array(SIZE[0]*SIZE[1]*SIZE[2])
  fillVolume(field,p.g.x)
  return {x:p.g.x,field}
}
const amount=(d,i,j,k)=>d.shown[((k*10+j)*20+i)*4+3]

test('daylight is strongest by the glass, fades across the room and stays finite',async()=>{
  const {x,field}=await room(),[gl,calls]=canvas(),d=new Daylight(gl)
  const found=panes(x)
  assert.ok(found.length>0,'the room has windows')
  d.start(x,field,SIZE,true)
  assert.equal(calls.upload,1)
  assert.ok(d.shown.every(Number.isFinite))
  const [side,along,up]=found[0],[hx,hy,hz]=d.half
  const at=(v,h,n)=>Math.max(0,Math.min(n-1,Math.floor((v/h+1)/2*n)))
  const j=at(up,hy,10),line=[1,18].map(near=>side<2?amount(d,side%2?19-near:near,j,at(along,hz,20)):amount(d,at(along,hx,20),j,side%2?19-near:near))
  assert.ok(line[0]>line[1]*1.5,`${line[0]} by the window, ${line[1]} across the room`)
  // Nowhere a player can stand is pitch black by day.
  let dark=0
  for(let i=3;i<d.shown.length;i+=4)if(d.shown[i]<0.02)dark++
  assert.ok(dark<d.shown.length/4*.12,dark+' dark places')
})

test('in a headset daylight is worked out a layer at a time and eases in',async()=>{
  const {x,field}=await room(),[gl,calls]=canvas(),d=new Daylight(gl)
  d.start(x,field,SIZE,false)
  let frames=0
  for(let i=0;i<19;i++){assert.ok(d.step());frames++;assert.equal(calls.upload,0,'nothing half finished is shown')}
  while(d.step()&&frames<200)frames++
  assert.ok(frames<60,frames+' frames')
  const slow=d.shown.slice()
  d.start(x,field,SIZE,true)
  assert.deepEqual(slow,d.shown)
  // Dragging the sun asks again and again, and the light keeps gliding.
  let shown=calls.upload
  for(let i=0;i<200;i++){d.start(x,field,SIZE,false);d.step()}
  assert.ok(calls.upload>shown+150)
})
