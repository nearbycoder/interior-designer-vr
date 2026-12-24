import { createGLRenderer } from '../../host/gl/renderer.js'
import { Camera } from './camera.js'
import { properties } from '../../content/world.mjs'

function contactShadow() {
  const bitmap=document.createElement('canvas')
  bitmap.width=bitmap.height=128
  const ctx=bitmap.getContext('2d')
  const v=ctx.createRadialGradient(64,64,0,64,64,64)
  v.addColorStop(0,'#000')
  v.addColorStop(0.48,'#000b')
  v.addColorStop(0.86,'#0002')
  v.addColorStop(1,'#0000')
  ctx.fillStyle=v
  ctx.fillRect(0,0,128,128)
  return bitmap
}

export class Scene {
  constructor(studio,canvas) {
    this.g=studio
    this.canvas=canvas
    this.camera=new Camera()
    this.grid=false
    this.guides=true
    this.time=15.5
    this.last=0
    this.viewKey=''
    this.exterior=''
  }
  async load() {
    this.renderer=await createGLRenderer(this.canvas)
    if(!this.renderer) throw Error('WebGL 2 is needed for the 3D studio. Enable graphics acceleration or try a different browser.')
    this.renderer.stock()
    this.renderer.setTexture(3,contactShadow())
    const x=this.g.x
    this.camera.write(x.input,0,1/60)
    x.frame()
    x.sync(this.renderer)
    this.renderer.prepare(x)
    this.renderer.begin(x)
    const loadArt=()=>this.renderer.light.gallery('assets/art/prints.webp')
    await Promise.all([this.renderer.ready(),loadArt()])
    this.canvas.addEventListener('webglcontextrestored',()=>{
      this.viewKey=''
      Promise.all([this.renderer.light.exterior(this.exterior),loadArt()]).then(()=>this.redraw?.())
      this.redraw?.()
    })
    return this
  }
  sky(property) {
    this.exterior='assets/art/'+properties[property].view+'.webp'
    return this.renderer.light.exterior(this.exterior)
  }
  size(w,h){
    w=Math.max(1,Math.round(w))
    h=Math.max(1,Math.round(h))
    if(this.canvas.width!==w || this.canvas.height!==h){
      this.canvas.width=w
      this.canvas.height=h
    }
    this.camera.aspect=w/h
  }
  view() {
    const {camera:c,time,grid,guides,g}=this
    const key=[time,c.mode,c.cut(),+grid,+guides].join()
    if(key===this.viewKey)return
    this.viewKey=key
    g.command('view',time,c.mode,c.cut(),+grid,+guides)
  }
  draw(now=performance.now()){
    if(!this.renderer||this.renderer.lost)return
    const {x}=this.g
    this.view()
    this.camera.write(x.input,now*0.001,Math.min(0.05,Math.max(0,(now-this.last)*0.001)))
    this.last=now
    x.frame()
    x.sync(this.renderer)
    this.renderer.begin(x)
    this.renderer.drawFlat(x)
  }
  hit(u,v) {
    const c=this.camera
    this.g.command('hit',...c.pos,...c.ray(u,v))
    const [id,x,y,z,distance]=this.g.args
    return id?{id,x,y,z,distance}:null
  }
}
