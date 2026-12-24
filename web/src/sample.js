import { Camera } from './camera.js'
import { designOf, payload } from './models.js'

// Use the same renderer as the property for a product view. Avoid holding a second
// GPU context, texture atlas, environment map or Wasm instance on mobile.
export function onEasel(a){
  const s=a.scene
  const {camera,grid,guides}=s
  const {width,height}=s.canvas
  a.captureBusy=true
  s.viewKey=''
  s.camera=new Camera()
  s.grid=s.guides=false
  return ()=>{
    a.g.command('sample',99999)
    Object.assign(s,{camera,grid,guides,viewKey:''})
    s.size(width,height)
    a.captureBusy=false
    a.resize()
    if(a.active&&!a.xr&&a.view!=='plan')s.draw()
  }
}

const cache=new Map()
let pending
export function renderThumbnails(a,ui,shared=null) {
  if(!ui.querySelector('.handmade'))return
  cancelAnimationFrame(pending)
  const draw=()=>{
    if(!a.active||a.xr||a.xrBusy||a.captureBusy||a.controls.tour||!ui.isConnected)return
    if(a.controls.drag){pending=requestAnimationFrame(draw);return}
    let restore,more=false,remaining=4
    try{
      for(const node of ui.querySelectorAll('.handmade')){
        const i=Number(node.dataset.library)
        const stored=shared?shared(node):i===-1?null:(i>=0?a.library.signatures[i]:a.library.arrangements[-i-2])
        const v=stored?stored.value.pieces[shared?i:0]:a.plan.pieces.find(v=>v.id===Number(node.dataset.object))
        const model=(stored?.value||a.plan).models?.[v?.model-1]
        if(!model)continue
        const sample=payload(designOf(v,model))
        const key=JSON.stringify(sample)
        if(!cache.has(key)){
          if(remaining--<=0){more=true;break}
          restore??=onEasel(a)
          if(a.g.write(sample,6))continue
          a.scene.size(176,132)
          a.scene.camera.product(v)
          a.scene.draw()
          if(cache.size>=192)cache.delete(cache.keys().next().value)
          cache.set(key,a.scene.canvas.toDataURL('image/webp',0.86))
        }
        node.style.backgroundImage='url('+cache.get(key)+')'
        node.classList.add('ready')
      }
    }finally{restore?.()}
    if(more)pending=requestAnimationFrame(draw)
  }
  pending=requestAnimationFrame(draw)
}
