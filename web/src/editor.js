import morphdom from 'morphdom'
import { Studio } from './studio.js'
import { closeScheme, tryScheme } from './scheme.js'
import { closeOpening, prepareOpening } from './openings.js'
import { closeRun } from './fitted.js'
import { Vault, decodeDesign } from './storage.js'
import { Scene } from './scene.js'
import { Workspace, clock } from './workspace.js'
import { Controls } from './controls.js'
import { topBar, bezel, tourBar } from './chrome.js'
import { panel, catalogItems } from './panels.js'
import { $, closeModal, toast } from './ui.js'
import { blueprint, bindPlan } from './plan.js'
import { action, change } from './actions.js'
import { acceptDocument, community } from './sharing.js'
import { newProject } from './projects.js'
import { clamp } from './camera.js'
import { renderThumbnails } from './sample.js'
import { requestCover } from './photography.js'

export async function studioApp(exit) {
  const [g,vault]=await Promise.all([Studio.load(),Vault.load()])
  const root=$('#game'),canvas=$('#viewport'),ui=$('#interface')
  const scene=await new Scene(g,canvas).load()
  const a=new Workspace(g,scene,vault)
  const caption=$('#partner')
  a.sound.show=text=>{
    const review=$('#modal .partner-note')
    caption.hidden=!text||!!a.xr||!!review
    $('span',caption).textContent=text
    if(a.xr)a.xr.partner(text)
    else if(review&&text)review.textContent='Studio partner · '+text
  }
  vault.onStatus=()=>{
    const label=$('.save-state',ui)
    if(label)label.textContent=vault.label
  }
  a.exit=exit
  a.requestCover=()=>requestCover(a)
  const controls=a.controls=new Controls(a,canvas)
  scene.redraw=()=>controls.request()
  a.action=(name,data={})=>action(a,name,data)
  a.resize=()=>{
    if(!a.active||a.xr||a.captureBusy)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const quality=a.prefs.quality
    const pixels=quality==='sharp'?4900000:quality==='smooth'?1250000:2400000
    const scale=Math.min(quality==='sharp'?Math.max(1.4,devicePixelRatio):quality==='smooth'?1:devicePixelRatio,Math.sqrt(pixels/w/h))
    if(controls.recording){scene.size(1920,1080);scene.camera.shift=scene.camera.shiftY=0;scene.camera.fitWidth=scene.camera.fitHeight=1;return}
    const c=scene.camera
    const rect=$('#center-ui')?.getBoundingClientRect()
    const before=c.fitWidth||1,previous=c.fitHeight||1
    c.fitWidth=rect?rect.width/w:1
    c.fitHeight=rect?rect.height/h:1
    c.shift=c.fitWidth-1
    c.shiftY=c.fitHeight-1-(c.orbit&&!controls.tour?0.048:0)
    const oldAspect=c.aspect
    scene.size(w*scale,h*scale)
    if(c.orbit&&!controls.tour){
      const extra=Math.min(before*oldAspect,previous*1.3)/Math.min(c.fitWidth*c.aspect,c.fitHeight*1.3)
      c.radius=clamp(c.radius*extra,1.1,124)
    }
    controls.request()
  }
  let lastTab='',lastProject=''
  a.draw=()=>{
    if(!a.active||!a.plan)return
    if(a.xr){a.xr.refresh();return}
    if(a.tab!=='scheme')closeScheme(a)
    if(a.tab!=='fitted')closeRun(a)
    if(a.tab!=='opening')closeOpening(a)
    else prepareOpening(a)
    if(a.tab==='scheme')tryScheme(a)
    const old=$('[data-scroll]',ui)
    const maintain=a.record.id===lastProject&&lastTab===a.tab
    const scroll=maintain?old?.scrollTop||0:0
    const plan=a.view==='plan'&&!controls.tour
    const touring=!!controls.tour
    root.classList.toggle('drawer-on',!!a.tab&&!touring)
    root.classList.toggle('blueprint-on',plan)
    root.dataset.mode=a.plan.mode
    if(plan&&lastProject!==a.record.id)a.pan=null
    const markup=touring?tourBar(a):
      (plan?blueprint(a):'<svg id="tape-overlay" aria-hidden="true"></svg>')+
      '<div id="drag-tip" hidden></div>'+topBar(a)+bezel(a)+panel(a)
    // Preserve native keyboard focus, text entry and active pointer capture.
    // Redrawing the entire subtree on blur would discard the following click.
    const next=document.createElement('div')
    next.innerHTML=markup
    morphdom(ui,next,{
      childrenOnly:true,
      getNodeKey:node=>node.id||(node.dataset?.change?'control-'+node.dataset.change:
        node.nodeName==='ASIDE'?node.className:node.classList?.contains('joystick')?'walk-control':undefined),
      onBeforeElUpdated:from=>!controls.walkStick||!from.classList.contains('joystick')
    })
    lastTab=a.tab
    lastProject=a.record.id
    const scroller=$('[data-scroll]',ui)
    if(scroller&&scroller.scrollTop!==scroll)scroller.scrollTop=scroll
    if(plan)bindPlan(a)
    renderThumbnails(a,ui)
    a.resize()
  }
  const invoke=fn=>{
    try{Promise.resolve(fn()).catch(failed)}catch(e){failed(e)}
  }
  function failed(e){
    console.error(e)
    a.alert(e.message||'The change could not be applied.','error')
  }
  ui.addEventListener('click',event=>{
    const b=event.target.closest('[data-action]')
    if(!b||b.disabled||a.captureBusy)return
    invoke(()=>a.action(b.dataset.action,b.dataset))
  })
  ui.addEventListener('keydown',e=>{
    if(e.target.matches('.hex-field')&&e.key==='Enter'){e.preventDefault();e.target.blur()}
  })
  ui.addEventListener('change',event=>{
    if(!event.target.matches('[data-change]'))return
    invoke(()=>change(a,event.target))
  })
  ui.addEventListener('input',event=>{
    const field=event.target
    if(field.matches('[data-search]')){
      a.filter.query=field.value
      $('#items',ui).innerHTML=catalogItems(a)
      $('[data-scroll]',ui).scrollTop=0
    }
    if(field.type==='range'){
      const name=field.dataset.change
      const display=name==='time'?clock(+field.value):field.value+field.dataset.units
      const out=$('output',field.parentElement)
      if(out)out.textContent=display
      if(['music','voice','effects'].includes(name)){
        a.prefs[name]=+field.value
        a.sound.update()
      }
      if(name==='time'){
        scene.time=+field.value
        $('.sun-preview strong',ui).textContent=display
        $('.sun-time span',ui).textContent=display
        controls.request()
      }
    }
  })
  ui.addEventListener('pointerdown',e=>{
    const stick=e.target.closest('.joystick')
    if(!stick)return
    e.preventDefault()
    stick.setPointerCapture(e.pointerId)
    const rect=stick.getBoundingClientRect()
    const move=e=>{
      const dx=(e.clientX-rect.left)/rect.width*2-1,dy=(e.clientY-rect.top)/rect.height*2-1
      const scale=1/Math.max(1,Math.hypot(dx,dy))
      const x=dx*scale,y=dy*scale
      controls.walkStick={x,z:-y}
      stick.firstElementChild.style.transform='translate('+x*19+'px,'+y*19+'px)'
      controls.request()
    }
    stick.onpointermove=move
    stick.onpointerup=stick.onlostpointercapture=stick.onpointercancel=()=>{
      controls.walkStick=null
      stick.onpointermove=null
      stick.firstElementChild.style.transform=''
    }
    move(e)
  })
  const observer=new ResizeObserver(()=>a.resize())
  observer.observe(canvas)
  window.addEventListener('resize',()=>a.resize())
  window.addEventListener('pagehide',()=>{if(a.active&&a.record)a.save(false)})
  document.addEventListener('visibilitychange',()=>{if(a.active&&a.record&&document.hidden)a.save(false)})
  for(const event of ['pointerdown','pointerup','keydown'])window.addEventListener(event,e=>{
    if(e.isTrusted&&a.active)a.sound.unlock()
  },{capture:true})
  const focus=awake=>{a.sound.focused=awake;a.sound.update()}
  for(const event of ['focus','pageshow'])window.addEventListener(event,()=>focus(true))
  for(const event of ['blur','pagehide'])window.addEventListener(event,()=>focus(false))
  return {
    async open(opts={},gesture=false){
      a.active=true
      if(vault.recoveryError)toast('An interrupted save could not be recovered. Check available storage.','error')
      a.sound.update(true)
      // Loading a room link or restoring a tab isn't a play gesture.
      if(gesture)a.sound.unlock()
      a.resize()
      if(opts.mode!==undefined){
        const ok=await a.start(opts)
        if(!ok&&!a.record)await a.start()
        if(ok&&opts.focus!==undefined){
          const exists=a.plan.pieces.find(p=>p.sku===opts.focus&&p.room===0)
          if(exists)a.pick(exists.id)
          else if(!a.buy(opts.focus)){a.filter.category=0;a.setTab('catalog')}
        }
        if(ok&&opts.tour)controls.tourStart()
      }else if(!a.record){
        const recent=vault.projects.get(vault.active)
        if(!await a.start({},recent))await a.start()
      }else{
        a.draw()
      }
      if(opts.share){
        try{await acceptDocument(a,decodeDesign(opts.share))}catch(e){toast(e.message,'error')}
        history.replaceState(history.state,'',location.pathname+location.search+'#play')
      }
      if(opts.choose!==undefined)newProject(a,opts.choose)
      if(opts.catalog!==undefined){
        if(!a.editable)await a.start({remix:a.plan,name:a.name+' · Study'})
        a.filter={style:opts.catalog,form:0,category:0,query:'',stars:false}
        a.tab='catalog'
        a.draw()
      }
      if(opts.community)community(a)
      controls.request()
    },
    pause(){
      a.active=false
      controls.stopTour(true)
      controls.cancel()
      controls.keys.clear()
      a.sound.update(false)
      if(a.xr)a.xr.session.end().catch(()=>{})
      if(a.record)a.save(false)
    }
  }
}
