import { modes, properties, clients } from '../../content/world.mjs'
import { roles, styles } from '../../content/catalog.mjs'
import { $, $$, icon, ib, escape, money, moneyDelta, modal, closeModal, confirmAction, download, color, options } from './ui.js'
import { dateLabel, localId, documentFor } from './storage.js'
import { Camera } from './camera.js'
import { awards } from './workspace.js'
import { downloadPlan } from './plan.js'
import { ratings } from './panels.js'
import { portrait } from './advice.js'
import { describeOffer, heirloom, offers, reactLines } from './visit.js'

const photoFormat='image/jpeg'
const aspect=[16/9,3/2,1,4/5,9/16]
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const asData=blob=>new Promise((resolve,reject)=>{
  const r=new FileReader()
  r.onload=()=>resolve(r.result)
  r.onerror=()=>reject(r.error)
  r.readAsDataURL(blob)
})
function showStill(a,mode){
  const c=a.camera
  if(mode==='room')c.model([a.viewRoom])
  else if(mode==='house')c.model(a.scope.rooms,true)
  else if(mode==='walk'||a.view==='plan')c.room(a.viewRoom)
}

/** Capture without UI and restore the active camera and selection in the same frame. */
export function capture(a,{mode='current',ratio=16/9,size=1920,before=a.status.before,type=photoFormat,quality=0.94}={}){
  const {g,scene}=a
  if(a.xr||a.captureBusy||scene.renderer.lost)throw Error('Return to the flat view to take this photograph.')
  a.captureBusy=true
  const previous={camera:scene.camera,guides:scene.guides,grid:scene.grid}
  const status=a.status
  const width=scene.canvas.width,height=scene.canvas.height
  try{
    scene.grid=false
    scene.guides=false
    scene.camera=Object.assign(new Camera(),previous.camera,{shift:0,shiftY:0,fitWidth:1,fitHeight:1})
    scene.size(Math.min(size,size*ratio),Math.min(size,size/ratio))
    if(before!==status.before)g.command('before',+before)
    showStill(a,mode)
    scene.viewKey=''
    scene.draw()
    return scene.canvas.toDataURL(type,quality)
  }finally{
    if(before!==status.before){
      g.command('before',+status.before)
      if(status.selected)g.command('select',status.selected)
    }
    Object.assign(scene,previous)
    scene.viewKey=''
    scene.size(width,height)
    a.captureBusy=false
    if(a.view!=='plan')scene.draw()
    a.controls.request()
  }
}

export function requestCover(a){
  if(a.coverTimeout)clearTimeout(a.coverTimeout)
  const id=a.record.id
  a.coverTimeout=setTimeout(()=>{
    if(!a.active||a.xr||a.xrBusy||a.runPreview||a.wallPreview||a.schemePreview||a.record.id!==id||a.controls.tour||a.controls.drag||a.captureBusy||a.status.before||a.controls.keys.size||document.hidden)return
    try {
      a.record.cover=capture(a,{mode:a.view==='plan'?'house':a.view==='walk'?'walk':a.view,size:512,ratio:1.65,quality:0.83})
      a.save(false)
    }catch{}
  },2100)
}
export async function savePicture(a,blob,kind='photo',name=a.name,record=a.record.id){
  const picture={id:localId(),project:record,name,kind,date:Date.now(),blob}
  await a.vault.photo(picture)
  return picture
}
export async function saveStill(a,url,kind='photo'){
  return savePicture(a,await (await fetch(url)).blob(),kind)
}
function filename(p){
  return p.name+' - '+p.kind+' '+new Date(p.date).toISOString().slice(0,10)+'.'+(p.blob.type.startsWith('video/')?p.blob.type.includes('mp4')?'mp4':'webm':p.blob.type.includes('png')?'png':'jpg')
}
async function gallery(a){
  const pictures=await a.vault.pictures()
  const urls=pictures.map(p=>URL.createObjectURL(p.blob))
  const cards=pictures.map((p,i)=>{
    const media=p.blob.type.startsWith('video/')?'<video controls playsinline preload="metadata" src="'+urls[i]+'"></video>':'<button data-zoom="'+i+'"><img loading="lazy" alt="'+escape(p.name)+'" src="'+urls[i]+'"></button>'
    return '<article data-pic="'+i+'">'+media+'<div><span>'+escape(p.name)+'<small>'+dateLabel(p.date)+' · '+p.kind+'</small></span>'+ib('download','get','Download')+ib('trash-2','delete','Delete')+'</div></article>'
  }).join('')
  const el=modal('<div class="kicker">On this device</div><h2 id="dialog-heading">Photo library</h2><div class="gallery-grid">'+(cards||'<p>Take a photograph to start your collection.</p>')+'</div><button class="btn secondary" data-studio>'+icon('camera')+'Photo studio</button>','library media-library',()=>urls.forEach(u=>URL.revokeObjectURL(u)))
  el.addEventListener('click',e=>{
    const t=e.target.closest('button')
    if(!t)return
    if(t.hasAttribute('data-studio'))return photos(a)
    const i=Number(t.closest('[data-pic]')?.dataset.pic),p=pictures[i]
    if(!p)return
    if(t.dataset.action==='get')download(p.blob,filename(p))
    if(t.dataset.action==='delete'){
      const refs=a.vault.list().filter(r=>r.mood?.cards.some(c=>c.kind==='photo'&&c.key===p.id))
      const warning=refs.length?' It will also disappear from the mood board for '+refs.map(r=>r.name).join(', ')+'.':''
      confirmAction({title:'Delete photo or film?',copy:'This removes the file from your photo library on this device.'+warning,yes:'Delete',danger:true,action:async()=>{await a.vault.forgetPhoto(p.id);gallery(a)}})
    }
    if(t.hasAttribute('data-zoom')){
      if(p.kind==='panorama')return import('./panorama.js').then(({openSphere})=>openSphere(p,()=>gallery(a)))
      const url=URL.createObjectURL(p.blob)
      const preview=modal('<img class="full-art" src="'+url+'" alt="'+escape(p.name)+'"><div class="photo-controls"><button class="btn secondary" data-gallery>'+icon('images')+'Library</button><button class="btn wine" data-get>'+icon('download')+'Download</button></div>','full-preview',()=>URL.revokeObjectURL(url))
      $('[data-gallery]',preview).onclick=()=>gallery(a)
      $('[data-get]',preview).onclick=()=>download(p.blob,filename(p))
    }
  },{signal:el.session.signal})
}

function record(a){
  closeModal()
  const canvas=a.scene.canvas
  if(!canvas.captureStream||!globalThis.MediaRecorder)return a.alert('Video recording is unavailable in this browser. Try the guided tour.')
  const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
  const chunks=[]
  let stream,recorder
  const name=a.name,project=a.record.id
  try{
    a.controls.tourStart(true)
    a.resize()
    stream=canvas.captureStream(30)
    recorder=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:10500000})
    recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)}
    recorder.onstop=async()=>{
      stream.getTracks().forEach(t=>t.stop())
      if(!chunks.length){a.alert('The recording was empty.','error');return}
      const blob=new Blob(chunks,{type:recorder.mimeType||mime||'video/webm'})
      await savePicture(a,blob,'tour',name,project)
      if(a.active&&a.record.id===project&&!$('#modal').open)gallery(a)
    }
    recorder.onerror=()=>a.controls.stopTour()
    a.controls.onEnd=()=>{if(recorder.state!=='inactive')recorder.stop()}
    recorder.start(1000)
  }catch{
    stream?.getTracks().forEach(track=>track.stop())
    a.controls.stopTour()
    a.alert('Recording could not start on this device.','error')
  }
}

export function photos(a) {
  const canRecord=!!(globalThis.MediaRecorder&&a.scene.canvas.captureStream)
  const el=modal('<div class="photo-layout"><div class="photo-stage"><img alt="Camera preview" id="camera-preview"></div>'+
    '<div class="photo-side"><div class="kicker">Photo studio</div><h2 id="dialog-heading">The perfect angle</h2>'+
    '<div class="columns"><label class="field"><span>Composition</span><select id="photo-mode">'+options([{id:'current',name:'As framed'},{id:'walk',name:'Room interior'},{id:'room',name:'Cutaway'},{id:'house',name:'Dollhouse'}],a.view==='plan'?'house':'current')+'</select></label>'+
    '<label class="field"><span>Format</span><select id="photo-format">'+options(['16 × 9','3 × 2','Square','4 × 5','9 × 16'],0)+'</select></label></div>'+
    '<label class="field"><span>Long edge</span><select id="photo-size">'+options([{id:1920,name:'1,920 px · JPEG'},{id:2560,name:'2,560 px · JPEG'},{id:3840,name:'3,840 px · PNG'}],1920)+'</select></label>'+
    '<div class="photo-save"><button class="btn wine" data-take>'+icon('camera')+'Capture</button>'+ib('download','direct','Save to device')+'</div>'+
    '<div class="menu-list"><button data-gallery>'+icon('images')+'Photo library</button><button data-compare>'+icon('columns-2')+'Before &amp; after</button>'+
    '<button data-sphere>'+icon('globe')+'360° photography &amp; offline tour</button>'+
    '<button data-tour>'+icon('circle-play')+'Guided tour</button><button data-record '+(canRecord?'':'disabled')+'>'+icon('video')+'Record 16 s tour</button>'+
    '<button data-report>'+icon('clipboard-list')+'Project report</button>'+
    '<button data-plan>'+icon('layout-dashboard')+'Download floor plan</button><button data-portfolio>'+icon('file-down')+'Export portfolio</button></div></div></div>','photo-modal')
  const opts=()=>({mode:$('#photo-mode',el).value,ratio:aspect[+$('#photo-format',el).value]})
  function preview(){
    $('#camera-preview',el).src=capture(a,{...opts(),size:900})
  }
  el.onchange=preview
  async function take(direct){
    const size=+$('#photo-size',el).value
    const data=capture(a,{...opts(),size,type:size>3000?'image/png':photoFormat,quality:0.968})
    a.sound.play('shutter')
    const picture=await saveStill(a,data)
    if(direct)download(picture.blob,filename(picture))
    a.alert('Saved to the photo library','ok')
  }
  $('[data-take]',el).onclick=()=>take(false)
  $('[data-action=direct]',el).onclick=()=>take(true)
  $('[data-gallery]',el).onclick=()=>gallery(a)
  $('[data-sphere]',el).onclick=async()=>{
    const {signal}=el.session
    const {panoramaStudio}=await import('./panorama.js')
    if(!signal.aborted)panoramaStudio(a,()=>photos(a),(blob,name)=>savePicture(a,blob,'panorama',name))
  }
  $('[data-compare]',el).onclick=()=>reveal(a)
  $('[data-tour]',el).onclick=()=>a.action('tour')
  $('[data-record]',el).onclick=()=>record(a)
  $('[data-plan]',el).onclick=()=>downloadPlan(a)
  $('[data-report]',el).onclick=()=>a.action('report')
  $('[data-portfolio]',el).onclick=()=>exportPortfolio(a)
  preview()
}

function comparePlot(before,after){
  return '<div class="compare-plot"><img src="'+after+'" alt="After"><div class="compare-before"><img src="'+before+'" alt="Before"></div><i>'+icon('chevrons-left-right')+'</i><span>Before</span><span>After</span><input type="range" min="0" max="1000" value="500" aria-label="Compare before and after"></div>'
}
async function saveComparison(a,before,after){
  const canvas=document.createElement('canvas')
  canvas.width=2160
  canvas.height=1215
  const ctx=canvas.getContext('2d')
  const images=await Promise.all([before,after].map(async url=>{const img=new Image();img.src=url;await img.decode();return img}))
  for(const [i,img] of images.entries()){
    const x=1080*i
    ctx.drawImage(img,img.width/4,0,img.width/2,img.height,x,0,1080,1215)
    ctx.fillStyle='#241910b0'
    ctx.fillRect(x+58,1102,202,66)
    ctx.fillStyle='#ffffff'
    ctx.font='600 26px Manrope,Arial'
    ctx.fillText(i?'A F T E R':'B E F O R E',x+90,1146)
  }
  ctx.fillStyle='white';ctx.fillRect(1077,0,6,1215)
  const picture=await saveStill(a,canvas.toDataURL(photoFormat,0.96),'comparison')
  download(picture.blob,filename(picture))
}
export async function reveal(a,finished=false){
  const plan=a.plan,r=a.report
  const mode=finished?'walk':a.view==='plan'?'house':'current'
  const shot=before=>capture(a,{before,mode,size:1920})
  const before=shot(true),after=shot(false)
  const c=clients[plan.client],flip=plan.mode===2
  if(finished){
    a.record.cover=capture(a,{mode,size:560,quality:0.83})
    a.save(false)
  }
  // The same person who gave the brief, about the things this room really has.
  const said=finished?reactLines(plan,r,plan.budget?heirloom(a.g):null,plan.pieces.find(p=>!p.original)?.room||0):[]
  const verdict=escape(said[0]?.text||'')
  const tip=a.record.settlement?.tip||0
  const result=finished?'<div class="verdict"><div>'+portrait(c.id)+'<div class="kicker">'+(r.award?awards[r.award]:'Project complete')+'</div><h2 id="dialog-heading">“'+verdict+'”</h2>'+
    '<p>'+escape(c.name)+' · '+(flip?'Net '+moneyDelta(r.value-plan.acquisition-r.cost):r.fee?'Fee '+money(r.fee):modes[plan.mode].name)+(tip?' · Tip '+money(tip):'')+(r.rep?' · +'+r.rep+' reputation':'')+'</p>'+
    '<ul class="said">'+said.slice(1).map((l,i)=>'<li style="--i:'+i+'">'+escape(l.text)+'</li>').join('')+'</ul></div>'+
    '<div class="summary-score"><strong>'+r.score+'<small>/100</small></strong><div>'+ratings(r)+'</div></div></div>':
    '<div><div class="kicker">Before &amp; after</div><h2 id="dialog-heading">'+escape(a.name)+'</h2></div>'
  const el=modal(comparePlot(before,after)+'<div class="compare-copy">'+result+'<div class="actions"><button class="btn secondary" data-download>'+icon('download')+'Comparison</button><button class="btn secondary" data-tour>'+icon('circle-play')+'Tour</button><button class="btn wine" data-share>'+icon('share-2')+'Share design</button>'+(finished?'<button class="btn secondary" data-next>'+icon('arrow-right')+'Next client</button>':'')+'</div></div>','compare-modal')
  const input=$('input',el)
  const plot=$('.compare-plot',el)
  if(finished&&plan.budget&&!flip){
    const caption=document.createElement('p')
    caption.className='partner-note'
    caption.setAttribute('role','status')
    plot.after(caption)
    a.sound.review(r)
    el.session.signal.addEventListener('abort',()=>a.sound.stopSpeech(),{once:true})
  }
  const show=n=>{input.value=n;plot.style.setProperty('--blend',n/10+'%')}
  input.oninput=()=>show(+input.value)
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
    show(999)
    let start,stopped=false
    const stop=()=>stopped=true
    input.addEventListener('pointerdown',stop)
    input.addEventListener('keydown',stop)
    const signal=el.session.signal
    const step=t=>{
      if(stopped||signal.aborted)return
      if(!start)start=t
      const f=clamp01((t-start-400)/2150)
      const v=f<0.65?1-0.982*smooth(f/0.65):0.018+0.482*smooth((f-0.65)/0.35)
      show(Math.round(v*1000))
      if(f<1)requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  $('[data-download]',el).onclick=()=>saveComparison(a,before,after)
  $('[data-tour]',el).onclick=()=>a.action('tour')
  $('[data-share]',el).onclick=()=>a.action('share')
  const next=$('[data-next]',el)
  if(next)next.onclick=()=>nextClients(a)
}

/** Three jobs to choose from, the same ones that float in front of a player in the headset. */
export function nextClients(a){
  const list=offers(a.g,a.firm,a.plan.client)
  const card=(o,i)=>{
    const d=describeOffer(o)
    return '<button class="folder" data-offer="'+i+'" style="--i:'+i+'"><b>'+escape(o.tag)+'</b>'+portrait(o.client.id)+'<strong>'+escape(d.name)+'</strong><em>'+escape(d.title)+'</em><small>'+escape(d.place)+'</small>'+
      '<span>“'+escape(o.client.brief)+'”</span><i>'+(o.fee?'Up to '+money(o.fee):escape(d.mode))+'</i><small>'+money(o.deal.budget)+' budget · '+o.deal.days+' days</small></button>'
  }
  const el=modal('<div class="kicker">On your desk</div><h2 id="dialog-heading">Who is next?</h2><div class="folders">'+list.map(card).join('')+'</div>','folders-modal')
  for(const b of $$('[data-offer]',el))b.onclick=()=>{
    const o=list[b.dataset.offer]
    closeModal()
    a.start({...o.options,name:o.site.name})
  }
}
function clamp01(v){return Math.max(0,Math.min(1,v))}
function smooth(v){return v*v*(3-2*v)}

export async function exportPortfolio(a){
  const items=a.vault.list().filter(r=>!r.cancelled)
  const images=(await a.vault.pictures()).filter(p=>p.kind!=='reference'&&p.blob.type.startsWith('image/'))
  const article=[]
  for(const r of items){
    const plan=r.plan
    const selected=images.filter(p=>p.project===r.id).slice(0,6)
    const data=await Promise.all(selected.map(p=>asData(p.blob)))
    if(!data.length&&r.cover)data.push(r.cover)
    else if(!data.length&&r.id===a.record.id)data.push(capture(a,{mode:'walk',size:1440,before:false}))
    const sheet='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(documentFor('plan',r.name,r.plan)))
    const area=plan.rooms.reduce((sum,b)=>sum+b.w*b.d,0)
    article.push('<article><div>'+escape(properties[plan.property].place)+' · '+dateLabel(r.updated)+'</div><h2>'+escape(r.name)+'</h2>'+
      '<p>'+styles[plan.style].name+' · '+area.toFixed(1)+' m² · '+plan.rooms.length+' room'+(plan.rooms.length===1?'':'s')+' · '+plan.pieces.length+' pieces'+(r.settlement?' · '+r.settlement.score+'/100':'')+'</p>'+
      '<div class="plates">'+data.map(src=>'<img src="'+src+'" alt="'+escape(r.name)+'">').join('')+'</div>'+
      '<p>'+plan.rooms.map(b=>roles[b.use_id]).join(' · ')+'</p><a download="'+escape(r.name)+'.json" href="'+sheet+'">Save the playable layout</a></article>')
  }
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>My design portfolio</title><style>body{font:16px/1.55 system-ui;color:#302622;background:#f8f5ef;max-width:1120px;margin:auto;padding:6vw}h1,h2{font:normal clamp(37px,5vw,76px)/1 Georgia;margin:16px 0}h1{color:#862b3d}h2{font-size:clamp(31px,4vw,53px)}header,article{padding:3em 0;border-bottom:1px solid #c5ad84}article>div:first-child,header span{color:#7d233b;letter-spacing:.17em;text-transform:uppercase;font-size:12px}img{width:100%;height:100%;object-fit:contain;max-height:78vh}.plates{display:grid;grid-template-columns:1fr 1fr;gap:10px}.plates img:first-child{grid-column:1/-1}a{color:#7d233b}p{color:#655a51}@media print{article{break-before:page}img{max-height:33vh}a{display:none}}</style><header><span>Blood XR · Interior Designer VR</span><h1>My design portfolio</h1>'+dateLabel(Date.now())+'</header>'+article.join('')+'</html>'
  download(new Blob([html],{type:'text/html'}),'My design portfolio.html')
  a.alert('Portfolio exported with playable layouts','ok')
}
