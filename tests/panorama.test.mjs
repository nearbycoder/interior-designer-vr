import test from 'node:test'
import assert from 'node:assert/strict'
import {unwrap,sphereJPEG,sphericalPhoto} from '../web/src/sphere-capture.js'
import {tourHTML} from '../web/src/panorama-view.js'

// Encode a world-space unit vector as RGB, independently of the projection.
// Any transposed face, pole reversal or one-pixel seam exceeds the tolerance.
function face(side,size=68){
  const data=new Uint8ClampedArray(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=(i*2+1-size)/(size-4),v=(j*2+1-size)/(size-4)
    const ray=[[u,-v,-1],[1,-v,u],[-u,-v,1],[-1,-v,-u],[u,1,-v],[u,-1,v]][side]
    const len=Math.hypot(...ray)
    const n=(j*size+i)*4
    for(let i=0;i<3;i++)data[n+i]=127.5+127.5*ray[i]/len
    data[n+3]=255
  }
  return data
}
test('panoramas preserve handedness and angular continuity across all cube edges and poles',()=>{
  const maps=Array.from({length:6},(_,i)=>face(i))
  const w=514,h=w/2
  const result=unwrap(maps,w)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const lat=(.5-(j+.5)/h)*Math.PI
    const a=((i+.5)/w-.5)*2*Math.PI
    const ray=[Math.sin(a)*Math.cos(lat),Math.sin(lat),-Math.cos(a)*Math.cos(lat)]
    const n=(j*w+i)*4
    for(let k=0;k<3;k++){
      const expected=(ray[k]+1)*127.5
      if(Math.abs(result[n+k]-expected)>1.1)assert.fail('Direction error at '+i+', '+j+' channel '+k)
    }
    assert.equal(result[n+3],255)
  }
  for(let start=0;start<h;start+=64){
    const rows=Math.min(64,h-start)
    assert.deepEqual(unwrap(maps,w,start,rows),result.slice(start*w*4,(start+rows)*w*4))
  }
})
test('panorama metadata is a length-prefixed XMP APP1 segment with no extra personal data',async()=>{
  const old=Uint8Array.of(255,216,255,224,0,4,0,0,255,217)
  const result=sphereJPEG(new Blob([old]),3072)
  const bytes=Buffer.from(await result.arrayBuffer())
  assert.equal(result.type,'image/jpeg')
  assert.equal(bytes.readUInt32BE(0),0xffd8ffe1)
  const end=4+bytes.readUInt16BE(4)
  const xmp=bytes.toString('utf8',6,end)
  assert.ok(xmp.startsWith('http://ns.adobe.com/xap/1.0/\x00'))
  assert.ok(xmp.includes('FullPanoWidthPixels="3072"')&&xmp.includes('CroppedAreaImageHeightPixels="1536"'))
  assert.doesNotMatch(xmp,/GPS|Artist|CameraModel/)
  assert.deepEqual([...bytes.subarray(end)],[...old.slice(2)])
})
test('cancelling and rejecting oversized images happen before any graphics operation',async()=>{
  const signal=AbortSignal.abort()
  await assert.rejects(sphericalPhoto(null,null,{signal,size:2048}),{name:'AbortError'})
  for(const size of [17,3001,8192,0,Infinity,NaN])await assert.rejects(sphericalPhoto(null,null,{size}),/resolution/)
})
test('tour titles, details and room names never break the inline script boundary',()=>{
  const attack='</script><img src=x onerror="alert(1)">&'
  const html=tourHTML({title:attack,rooms:[{name:attack,detail:attack,sources:['data:image/jpeg;base64,abc']}],variants:['View']})
  assert.equal(html.split('</script>').length,2)
  assert.ok(!html.includes(attack)&&!html.includes('<img src=x'))
  assert.equal(html.split('\\u003c/script\\u003e').length,4)
  assert.doesNotMatch(html,/<script [^>]*src|<link [^>]*href/)
})

test('every staged property supports an unobstructed tripod, with no side effects on the ledger',async()=>{
  const {readFileSync}=await import('node:fs')
  const {Studio}=await import('../web/src/studio.js')
  const {Camera}=await import('../web/src/camera.js')
  const {properties}=await import('../content/world.mjs')
  const g=await Studio.load(await WebAssembly.compile(readFileSync('.build/maison.wasm')))
  for(const p of properties){
    assert.equal(g.command('begin',1,p.id,0,p.style,1,99),0)
    const pristine=g.read()
    for(const [i,r] of pristine.rooms.entries()){
      g.command('room',i)
      const c=new Camera()
      c.aspect=1
      c.room(r)
      const status=g.status()
      const before=g.read(1)
      const code=g.command('tripod',c.pos[0],c.pos[2],2)
      assert.equal(code,0,p.name+' room '+i)
      const [x,z]=g.args
      assert.equal(g.command('tripod',x,z,2),0)
      assert.equal(g.args[3],0)
      assert.deepEqual(g.status(),status)
      assert.deepEqual(g.read(1),before)
    }
    assert.deepEqual(g.read(),pristine)
  }
  g.free()
})
