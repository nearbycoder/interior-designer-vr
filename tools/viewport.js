import {sphericalPhoto} from '../web/src/sphere-capture.js'
import {tourFrame} from '../web/src/tour.js'
// Build-time viewport. The catalog photographs are rendered from the actual game geometry.
import { Studio } from '../web/src/studio.js'
import { Scene } from '../web/src/scene.js'
import { properties } from '../content/world.mjs'
import { families,sku } from '../content/catalog.mjs'

const g=await Studio.load()
const scene=new Scene(g,document.createElement('canvas'))
scene.size(512,384)
await scene.load()
const camera=scene.camera
function image(canvas,quality=0.9,type='image/webp') {
  if(scene.renderer.gl.getError())throw Error('GL error during export')
  return canvas.toDataURL(type,quality).split(',')[1]
}

function catalog(style,form) {
  const atlas=document.createElement('canvas')
  const w=256,h=192
  atlas.width=w*10
  atlas.height=h*Math.ceil(families.length/10)
  const ctx=atlas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  scene.size(w*1.5,h*1.5)
  for(const family of families){
    const n=sku(family.id,style,form)
    const info=g.info(n)
    g.command('sample',n)
    const flat=family.mount===1 || info.h<0.145&&family.mount!==2
    const wall=family.mount===2
    camera.product(info,wall?-0.22:flat?-0.356:-0.524,wall?-0.103:flat?-0.688:family.mount===3?-0.078:info.h>1.6?-0.195:-0.326)
    scene.draw()
    ctx.drawImage(scene.canvas,family.id%10*w,Math.floor(family.id/10)*h,w,h)
  }
  return image(atlas,0.887)
}
async function prepare(property,variant=1,room=0,time=15.5,style=properties[property].style) {
  g.command('sample',99999)
  if(g.command('begin',1,property,0,style,variant,99))throw Error('Property unavailable')
  g.command('room',room)
  const plan=g.read()
  const r=plan.rooms[room]
  scene.time=time
  scene.viewKey=''
  await scene.sky(property)
  camera.room(r,g)
  return {plan,r}
}
async function home(property,variant=1,room=0,time=15.5,style) {
  scene.size(1280,800)
  await prepare(property,variant,room,time,style)
  scene.draw()
  return image(scene.canvas,0.897)
}

const poses=new Map()
async function panorama(property,room=0,time=15.5,size=2560,variant=1){
  const {plan}=await prepare(property,variant,room,time)
  const key=property+"-"+room
  const pose=poses.get(key)||{}
  const photo=await sphericalPhoto(g,scene,{room,layout:plan,pose,size,quality:.925})
  poses.set(key,pose)
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=()=>reject(reader.error)
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.readAsDataURL(photo)
  })
}
window.bake={panorama,tourFrame,catalog,home,scene,g,prepare,image}
