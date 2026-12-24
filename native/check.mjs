// Native portability check, derived from Blood XR's native/check.mjs (engine/LICENSE).
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, env, buildWasm } from '../tools/blood.mjs'
import { Studio } from '../web/src/studio.js'
import { Camera } from '../web/src/camera.js'
import * as a from '../host/abi.js'

process.chdir(root)
const out=join(root,'.build/native')
mkdirSync(out,{recursive:true})
const run=(program,args,vars={})=>execFileSync(program,args,{stdio:'inherit',env:{...env,...vars}})
const script=Array.from({length:270},(_,i)=>{
  const c=new Camera().face([0,1.32,0],[0,1.32,-1],89)
  c.yaw=Math.sin(i/43)*0.27
  c.pitch= -0.07+Math.sin(i/49)*0.12
  c.aspect=0.94
  const input=new Float32Array(a.IN_WORDS)
  c.write(input,i/90,1/90)
  input[a.IN_VIEW_COUNT]=2
  input.copyWithin(a.IN_VIEWS+a.VIEW_STRIDE,a.IN_VIEWS,a.IN_VIEWS+a.VIEW_STRIDE)
  input[a.IN_VIEWS+12]-=0.032
  input[a.IN_VIEWS+a.VIEW_STRIDE+12]+=0.032
  input[a.IN_MODE]=a.MODE_VR
  input[a.IN_DEVICE]=a.DEVICE_QUEST
  input[a.IN_REFRESH_HZ]=90
  for(let side=0;side<2;side++){
    const at=a.IN_HANDS+side*a.HAND_STRIDE
    input.set([a.HAND_CONTROLLER,a.TRACKED_AIM|a.TRACKED_GRIP,0,0,0,0,0,0],at)
    const hand=[side?0.23:-0.23,1.1+Math.sin(i/45)*0.085,-0.29,0,0,0,1]
    input.set(hand,at+a.HAND_GRIP)
    input.set(hand,at+a.HAND_AIM)
  }
  return input
})
const abi=readFileSync('engine/abi/abi.blood','utf8')
const defines=Array.from(abi.matchAll(/^pub const (\w+): (u32|u64|f32) = (-?[\d.]+)$/gm),([,key,type,v])=>
  '#define '+key+' '+v+(type==='f32'?'f':v.startsWith('-')?'':'u'))
writeFileSync(join(out,'abi.h'),'#pragma once\n'+defines.join('\n')+'\n')
const file=join(out,'input.bin')
writeFileSync(file,Buffer.concat(script.map(f=>Buffer.from(f.buffer))))
const warnings=['-std=c11','-O2','-Wall','-Wextra','-Werror','-I'+out,'native/replay.c']
const wasm=join(root,'.build/maison.wasm')
const library=join(out,process.platform==='darwin'?'libmaison.dylib':'libmaison.so')
const host=join(out,'replay')
buildWasm(wasm)
run('blood',['build','game','--emit','cdylib','-o',library])
run('cc',[...warnings,'-o',host,...process.platform==='linux'?['-ldl']:[]])
const native=JSON.parse(execFileSync(host,[library,file],{encoding:'utf8'}))
const g=await Studio.load(readFileSync(wasm))
const {x}=g
assert.equal(g.command('begin',1,5,0,4,1,99),0)
function mix(h,words){
  for(const word of words)h=Math.imul(h^word,16777619)
  return h>>>0
}
const hex=h=>(h>>>0).toString(16).padStart(8,'0')
const words=f=>new Uint32Array(f.buffer,f.byteOffset,f.length)
let hash=2166136261,shapes=2166136261
for(const [i,input] of script.entries()){
  if(i===45||i===125)assert.equal(g.command('xr',i===45?4:3),0)
  if(i===180)assert.equal(g.command('paint',5,0xfff8ef,28,0),0)
  x.input.set(input)
  x.frame()
  hash=mix(hash,x.out)
  hash=mix(hash,words(x.inst.subarray(0,x.out[a.OUT_INSTANCES]*a.INSTANCE_STRIDE)))
  hash=mix(hash,x.draws.subarray(0,x.out[a.OUT_DRAWS]*a.DRAW_STRIDE))
  hash=mix(hash,words(x.env))
  hash=mix(hash,words(x.input.subarray(a.IN_HEAD,a.IN_HEAD+7)))
  hash=mix(hash,words(x.input.subarray(a.IN_VIEWS,a.IN_VIEWS+2*a.VIEW_STRIDE)))
}
// The host hands over still meshes before the ones that move. The native replay reads them by number.
const meshes=[]
x.sync({
  setMesh(id,vertices,indices){meshes[id]=[words(vertices).slice(),indices.slice()]},
  // The gloves, bent to the last frame's hands.
  streamMesh(id,vertices,length,indices,count){meshes[id]=[words(vertices.subarray(0,length)).slice(),indices.slice(0,count)]},
  setMaterials(table,count){for(const parts of meshes)for(const part of parts||[])shapes=mix(shapes,part)
    shapes=mix(shapes,words(table.subarray(0,count*a.MATERIAL_STRIDE)))}
})
const result={frames:script.length,instances:x.out[a.OUT_INSTANCES],draws:x.out[a.OUT_DRAWS],
  triangles:x.out[a.OUT_TRIANGLES],meshes:x.out[a.OUT_MESH_COUNT],hash:hex(hash),shapes:hex(shapes)}
console.log('Wasm',result,'Native',native)
g.free()
if(process.argv.includes('--android')){
  const ndk=process.env.ANDROID_NDK_HOME
  if(!ndk)throw Error('Set ANDROID_NDK_HOME to the installed Android NDK.')
  const toolchains=join(ndk,'toolchains/llvm/prebuilt')
  const target=readdirSync(toolchains).find(d=>d.includes('linux')||d.includes('darwin'))
  const bin=join(toolchains,target,'bin'),clang=join(bin,'clang')
  const so=join(out,'libmaison.android.so')
  run('blood',['build','game','--emit','cdylib','--target','android-arm64','-o',so],
    {BLOOD_CC:join(root,'native/cc-android.sh'),BXR_NDK_CLANG:clang})
  run(clang,[...warnings,'--target=aarch64-linux-android29','-Wl,-z,max-page-size=16384','-ldl','-o',join(out,'replay.android')])
  const elf=execFileSync(join(bin,'llvm-readelf'),['-h','--dyn-syms','--wide','-l',so],{encoding:'utf8'})
  assert.match(elf,/Machine:\s+AArch64/)
  for(const entry of ['bxr_boot','bxr_frame','bxr_studio','bxr_read','bxr_write','bxr_free'])assert.ok(elf.includes(' '+entry+'\n'),entry)
  for(const line of elf.split('\n').filter(s=>/^\s*LOAD\s/.test(s)))assert.ok(Number(line.trim().split(/\s+/).at(-1))>=16384,line)
  console.log('Android AArch64 shared library and replay executable built. The ELF exports and page alignment passed static checks.')
}
assert.deepEqual(native,result,'Native and WebAssembly renderer inputs diverged.')
console.log('All frame, mesh and material checksums match.')
