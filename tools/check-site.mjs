import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,statSync,readdirSync} from 'node:fs'
import {join,posix} from 'node:path'
import {families,styles,forms} from '../content/catalog.mjs'
import {properties,projects} from '../content/world.mjs'
import {tracks} from '../web/src/recordings.js'

const check=(name,min=0)=>assert.ok(statSync('dist/'+name).size>min,name+' is empty')
const html=readFileSync('dist/index.html','utf8')
const {files}=JSON.parse(readFileSync('dist/build.json','utf8'))
for(const [path,{size,sha256}] of Object.entries(files)){
  const bytes=readFileSync('dist/'+path)
  assert.equal(bytes.length,size,path)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,path)
}
for(const path of ['app.js','app.css'])assert.ok(html.includes(path+'?v='+files[path].sha256.slice(0,16)))
// esbuild can move the Wasm loader into a shared chunk. Walk every static
// and lazy import from the entry point, including the optional workshop.
const graph=new Map()
function visit(file){
  if(graph.has(file))return
  assert.ok(files[file],file+' missing from build inventory')
  const source=readFileSync('dist/'+file,'utf8')
  graph.set(file,source)
  for(const [,path] of source.matchAll(/(?:from|import\(?)[\s]*["'](\.\.?\/[^"']+\.js)["']/g)){
    visit(posix.join(posix.dirname(file),path))
  }
}
visit('app.js')
for(const file of Object.keys(files))if(file.startsWith('lib/')&&file.endsWith('.js'))assert.ok(graph.has(file),'Unused chunk '+file)
assert.ok([...graph.values()].some(script=>script.includes('maison.wasm?v='+files['maison.wasm'].sha256.slice(0,16))))
assert.ok(!html.includes('<!--symbols-->')&&html.includes('id="i-mark"'))
for(const name of ['app.js','app.css','maison.wasm'])check(name,500)
check('icon.svg',120)
for(const {src} of JSON.parse(readFileSync('dist/manifest.webmanifest','utf8')).icons)check(src,1000)
check('assets/icons/apple-touch-icon.png',1000)
for(const name of ['prints','clients','clients-2'])check('assets/art/'+name+'.webp',5000)
for(const p of properties){
  check('assets/rooms/'+p.id+'.webp',5000)
  check('assets/art/'+p.view+'.webp',5000)
}
for(const p of projects){
  check('assets/art/'+p.art+'.webp',5000)
  check('assets/rooms/before-'+p.property+'.webp',5000)
}
for(let i=0;i<properties[5].count;i++)for(const v of ['day','dusk','before']){
  const path='assets/tour/'+i+'-'+v+'.jpg'
  check(path,30000)
  const data=readFileSync('dist/'+path)
  assert.equal(data.readUInt32BE(0),0xffd8ffe1)
  assert.ok(data.subarray(0,1100).includes('GPano:ProjectionType="equirectangular"'))
}
const recordings=tracks.map(name=>name+'.mp3').sort()
assert.deepEqual(readdirSync('dist/assets/audio').sort(),recordings,'Only the game-ready recordings belong in the audio folder')
for(const file of recordings)check('assets/audio/'+file,1000)
const added=['window-seat','partner','finishing'].reduce((n,name)=>n+files['assets/audio/'+name+'.mp3'].size,0)
assert.ok(added<=1024*1024,'The score, speech and tool banks should fit in 1 MiB')
for(const size of ['','-mobile'])check('assets/film/rooms'+size+'.mp4',500000)
function webpSize(path){
  const bytes=readFileSync('dist/'+path)
  assert.equal(bytes.toString('ascii',8,12),'WEBP')
  const encoding=bytes.toString('ascii',12,16)
  return encoding==='VP8X'?[bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1]:
    encoding==='VP8 '?[bytes.readUInt16LE(26)&16383,bytes.readUInt16LE(28)&16383]:
    encoding==='VP8L'?[(bytes.readUInt32LE(21)&16383)+1,((bytes.readUInt32LE(21)>>>14)&16383)+1]:null
}
for(const name of ['meet','hammer','paint','sheets','gasp','stars','willow-before','willow-paint','willow-after','willow-reveal']){
  const path='assets/headset/'+name+'.webp'
  check(path,5000)
  assert.deepEqual(webpSize(path),[1600,900],path)
}
// A stale sheet can silently show another product after a new row is appended.
for(let i=0;i<styles.length;i++)for(let j=0;j<forms.length;j++){
  const path='assets/catalog/'+i+'-'+j+'.webp'
  check(path,2000)
  assert.deepEqual(webpSize(path),[2560,192*Math.ceil(families.length/10)],path+' needs a fresh catalog capture')
}
for(const name of ['instrument','italic','manrope','cormorant'])check('assets/fonts/'+name+'.woff2',1000)
const source=readFileSync('dist/maison.wasm')
const module=await WebAssembly.compile(source)
const exports=WebAssembly.Module.exports(module).map(e=>e.name)
for(const name of ['bxr_frame','bxr_studio','bxr_write','bxr_read'])assert.ok(exports.includes(name))
assert.deepEqual(WebAssembly.Module.imports(module),[])
const paths=readdirSync('dist',{recursive:true}).map(p=>join('dist',p))
assert.ok(!paths.some(p=>p.endsWith('.map')||p.includes('/.env')||p.endsWith('.so')))
console.log('Verified',paths.length,'paths,',source.length,'bytes of Blood WebAssembly,',families.length*forms.length*styles.length,'catalog entries.')
