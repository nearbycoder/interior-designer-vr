import {properties} from '../../content/world.mjs'
import {roles} from '../../content/catalog.mjs'
import {$,escape,icon,modal,download,options,toast,dims} from './ui.js'
import {sphereView,tourHTML,viewerStyle} from './panorama-view.js'
import {sphericalPhoto} from './sphere-capture.js'

function viewer(tour,tools,release){
  let dispose
  const el=modal('<h2 id="dialog-heading" class="sr">'+escape(tour.title)+' panoramic tour</h2><style>'+viewerStyle+'</style><div class="orbit"></div>'+
    '<div class="orbit-bar">'+tools+'</div>','orbit-modal',()=>{dispose?.();release?.()})
  dispose=sphereView($('.orbit',el),tour)
  return el
}

export function villaTour(launch){
  const p=properties[5]
  const rooms=[p.room,...p.blueprint.rooms.map(link=>link[2])].map((role,i)=>({
    name:roles[role],detail:p.place,sources:['day','dusk','before'].map(v=>'assets/tour/'+i+'-'+v+'.jpg')
  }))
  const el=viewer({title:p.name,rooms,variants:['Day','Dusk','Before']},
    '<span>Captured in Blood XR</span><button class="btn wine" data-redesign>Renovate this home '+icon('arrow-up-right')+'</button>')
  $('[data-redesign]',el).onclick=()=>launch({mode:1,property:p.id,variant:0})
}

function dataURL(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=()=>reject(reader.error)
    reader.onload=()=>resolve(reader.result)
    reader.readAsDataURL(blob)
  })
}
function preview({title,rooms,variants,start,back,save}){
  const tour={title,variants,start,rooms:rooms.map(({name,detail,blobs})=>({name,detail,sources:blobs.map(b=>URL.createObjectURL(b))}))}
  const release=()=>tour.rooms.forEach(room=>room.sources.forEach(u=>URL.revokeObjectURL(u)))
  const el=viewer(tour,'<button class="btn secondary" data-return>'+icon('arrow-left')+(save?'Photo studio':'Library')+'</button>'+
    '<div>'+(save?'<button class="btn secondary" data-store>'+icon('images')+'Save view</button>':'')+
    '<button class="btn secondary" data-jpeg>'+icon('download')+'360° JPEG</button>'+
    '<button class="btn wine" data-offline>'+icon('file-down')+'Offline tour</button></div>',release)
  const root=$('.orbit',el)
  function current(){
    const {room,variant}=root.dataset
    const name=title+' · '+rooms[room].name+(variants.length>1?' · '+variants[variant]:'')
    return {name,blob:rooms[room].blobs[variant]}
  }
  $('[data-return]',el).onclick=back
  $('[data-jpeg]',el).onclick=()=>{
    const {name,blob}=current()
    download(blob,name+' - 360.jpg')
  }
  const signal=el.session.signal
  if(save)$('[data-store]',el).onclick=async()=>{
    const {name,blob}=current()
    try{
      await save(blob,name)
      if(!signal.aborted)toast('360° view saved to your photo library','ok')
    }catch{
      if(!signal.aborted)toast('Storage is full. Download a JPEG to keep this view.','error')
    }
  }
  const share=$('[data-offline]',el)
  share.onclick=async()=>{
    share.disabled=true
    try{
      const offline={...tour,start:+root.dataset.room,rooms:[]}
      for(const [i,{blobs}] of rooms.entries()){
        if(signal.aborted)return
        offline.rooms.push({...tour.rooms[i],sources:await Promise.all(blobs.map(dataURL))})
      }
      if(!signal.aborted)download(new Blob([tourHTML(offline)],{type:'text/html'}),title+' - 360 tour.html')
    }catch{
      if(!signal.aborted)toast('Choose fewer rooms or a smaller image size.','error')
    }finally{share.disabled=false}
  }
}

export function openSphere(p,back){
  preview({title:'Photo library',rooms:[{name:p.name,blobs:[p.blob]}],variants:['View'],start:0,back})
}

export function panoramaStudio(a,back,save){
  const {scene,g,plan,status}=a
  if(a.captureBusy||a.xr||scene.renderer.lost)return a.alert('Return to the flat view before taking a panorama.')
  const title=a.name,n=plan.rooms.length
  const original=a.record.start
  const comparable=i=>{
    const r=plan.rooms[i],old=original.rooms[i]
    return !!old&&Math.abs(r.x-old.x)<.01&&Math.abs(r.z-old.z)<.01
  }
  const choices=[]
  if(a.view==='walk'&&!status.before)choices.push({id:'here',name:'Where I’m standing'})
  choices.push({id:'room',name:'This room · '+roles[a.r.use_id]})
  if(n>1&&(!status.before||n<=original.rooms.length))choices.push({id:'all',name:'Every room · '+n+' views'})
  const el=modal('<div class="kicker">Photo studio &nbsp; / &nbsp; 360°</div><h2 id="dialog-heading">A tour to take home</h2>'+
    '<p>Photograph the entire room in every direction. Keep a single panorama or share a tour anyone can open offline in a browser.</p>'+
    '<fieldset><label class="field"><span>Camera</span><select data-cameras>'+options(choices,choices[0].id)+'</select></label>'+
    '<label class="field"><span>Versions</span><select data-lighting>'+options(['Current light','Day & dusk','After & before'],0)+'</select></label>'+
    '<label class="field"><span>Panorama size</span><select data-resolution>'+options([{id:2048,name:'2,048 × 1,024 · Compact'},{id:3072,name:'3,072 × 1,536 · Fine'},{id:4096,name:'4,096 × 2,048 · High detail'}],innerWidth<740?2048:3072)+'</select></label></fieldset>'+
    '<div class="sphere-state" hidden><progress max="1" value="0"></progress><p role="status"></p></div>'+
    '<div class="actions"><button class="btn secondary" data-back>Back</button><button class="btn wine" data-render>'+icon('globe')+'Create tour</button></div>','confirm sphere-dialog')
  const signal=el.session.signal
  const returnButton=$('[data-back]',el)
  const create=$('[data-render]',el)
  const state=$('.sphere-state',el)
  const progress=$('progress',el)
  const camera=$('[data-cameras]',el),lighting=$('[data-lighting]',el)
  function compare(){
    const ids=camera.value==='all'?plan.rooms.map((_,i)=>i):[status.room]
    lighting.options[2].disabled=!ids.every(comparable)
    if(lighting.options[2].disabled&&lighting.value==='2')lighting.value='0'
  }
  camera.onchange=compare
  compare()
  returnButton.onclick=back
  create.onclick=async()=>{
    if(a.captureBusy||signal.aborted)return
    const mode=$('[data-cameras]',el).value
    const size=Number($('[data-resolution]',el).value)
    const dual=lighting.value==='1',paired=lighting.value==='2'
    const variants=paired?['After','Before']:dual?['Day','Dusk']:['View']
    const times=paired?[scene.time,scene.time]:dual?[15,19.55]:[scene.time]
    const ids=mode==='all'?plan.rooms.map((_,i)=>i):[status.room]
    const rooms=[]
    const before=!paired&&status.before&&status.room<original.rooms.length
    const layout=before?a.record.start:plan
    const start=mode==='all'?status.room:0
    const steps=progress.max=ids.length*times.length
    progress.value=0
    state.hidden=false
    create.disabled=true
    $('fieldset',el).disabled=true
    a.captureBusy=true
    returnButton.textContent='Cancel'
    returnButton.onclick=()=>{el.session.abort()}
    try{
      for(const room of ids){
        const r=layout.rooms[room],name=roles[r.use_id],blobs=[],pose={}
        for(const [index,time] of times.entries()){
          $('p',state).textContent=(progress.value+1)+' of '+steps+' · '+name+(dual||paired?' · '+variants[index]:'')
          await new Promise(resolve=>requestAnimationFrame(resolve))
          const photo=await sphericalPhoto(g,scene,{room,layout:paired&&index?original:layout,current:mode==='here',paired,before:paired?index===1:before,size,signal,time,pose})
          blobs.push(photo)
          progress.value++
        }
        rooms.push({name,detail:dims(r),blobs})
      }
      if(!signal.aborted)preview({title,rooms,variants,start,back,save})
    }catch(error){
      if(!signal.aborted){
        $('p',state).textContent=error.message
        create.disabled=false
        $('fieldset',el).disabled=false
        returnButton.textContent='Back'
        returnButton.onclick=back
      }
    }finally{
      a.captureBusy=false
      if(a.active&&a.plan===plan){
        a.status=g.status()
        a.resize()
        a.controls.request()
        if(signal.aborted&&el.open&&el.session.signal===signal)panoramaStudio(a,back,save)
      }
    }
  }
}
