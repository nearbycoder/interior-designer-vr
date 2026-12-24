import morphdom from 'morphdom'
import { families, finishes, styles, sku, unpack } from '../../content/catalog.mjs'
import { templates, shapes, channels, blankPart } from '../../content/workshop.mjs'
import { $, escape, modal, closeModal, saveJSON, money, options, icon, color, parseColor, toast, num } from './ui.js'
import { clamp } from './camera.js'
import { onEasel } from './sample.js'
import { messages } from './studio.js'
import { customDocument, designOf, duplicatePart, payload, templateDesign, attributes } from './models.js'

const cm=n=>+(n*100).toFixed(2)
const button=(k,id,label,disabled=false,pressed=false)=>'<button class="ib" data-work="'+k+'" aria-label="'+label+'" title="'+label+'" '+(disabled?'disabled ':'')+(pressed?'aria-pressed="true"':'')+'>'+icon(id)+'</button>'
const select=(key,label,items,current,disabled=false)=>'<label><span>'+label+'</span><select data-part="'+key+'" '+(disabled?'disabled':'')+'>'+options(items,current)+'</select></label>'
const field=(k,name,n,min,max,step=0.1)=>'<label><span>'+name+'</span><input type="number" data-part="'+k+'" value="'+n+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>'
const tint=(k,name,n)=>'<label class="wk-tone"><input type="color" data-part="'+k+'" value="'+color(n)+'"><span>'+name+'<small>'+color(n).toUpperCase()+'</small></span></label>'
const group=(title,html,extra='')=>'<section><div class="wk-title"><strong>'+title+'</strong>'+extra+'</div>'+html+'</section>'
const columns=(...fields)=>'<div class="wk-fields">'+fields.join('')+'</div>'
const finishesHere=[{id:99,name:'Main finish'},...finishes.map((name,id)=>({id,name}))]
const categories=families.map(f=>({id:f.id,name:f.name})).sort((a,b)=>a.name.localeCompare(b.name))
const meters=['x','y','z','w','h','d','radius']
const histories=64

function partControls(d,slot,glow){
  const p=d.parts[slot]
  const names=d.parts.map((part,i)=>num(i+1)+'  ·  '+shapes[part.shape]+'  /  '+channels[part.channel])
  const full=d.parts.length>=48
  const actions=button('new','plus','Add part',full)+button('clone','copy','Duplicate part',full)+button('mirror','flip-horizontal','Mirror a copy across X',full)+button('delete','trash-2','Delete part',d.parts.length<2)
  return group('Part '+num(slot+1)+' of '+d.parts.length,select('slot','Selected component',names,slot),'<div>'+actions+'</div>')+
    group('Geometry',columns(select('shape','Shape',shapes,p.shape),[1,2].includes(p.shape)?field('radius','Edge radius · cm',cm(p.radius),0,200):'')+
      columns(field('w','Width · cm',cm(p.w),0.2,1600),field('h','Height · cm',cm(p.h),0.2,600),field('d','Depth · cm',cm(p.d),0.2,1600)))+
    group('Position',columns(field('x','Across · X',cm(p.x),-1800,1800),field('y','Up · Y',cm(p.y),-1200,1200),field('z','Depth · Z',cm(p.z),-1800,1800))+
      columns(field('yaw','Yaw °',p.yaw,-360,360,1),field('pitch','Pitch °',p.pitch,-360,360,1),field('roll','Roll °',p.roll,-360,360,1)),'<small>cm  ·  +Z faces you</small>')+
    group('Material',columns(select('channel','Colour from',channels,p.channel),p.channel===4?'':select('finish','Part finish',finishesHere,p.finish))+
      (p.channel===3?tint('fixed','Fixed colour',p.color):p.channel===4?'<p>Use a lamp type to cast light. Adjust brightness and temperature under Piece.</p>':''),
      '<button data-work="glow" class="wk-label" aria-pressed="'+glow+'">'+icon(glow?'eye':'eye-off')+' Highlight</button>')
}
function designControls(d,info){
  const v=d.piece,{family,style}=unpack(v.sku)
  const mount=['Floor','Floor covering','Wall','Ceiling','Surface or floor','Architectural'][families[family].mount]
  return group('Design','<label><span>Piece name</span><input type="text" data-part="name" maxlength="72" value="'+escape(d.name)+'"></label>'+
    columns(select('family','Type',categories,family),select('style','Collection',styles,style))+
    '<p>'+mount+' · '+money(info.price)+' · Collection level '+(info.tier+1)+'. Type sets the mounting method, cost and the needs this piece can meet.</p>')+
    group('Palette',select('main','Main finish',finishes,v.finish)+columns(tint('color','Main',v.color),tint('accent','Accent',v.accent),tint('metal','Hardware',v.metal))+
    '<p>Assign these colours to parts to update them together in any room.</p>')+
    (families[family].tag===3?group('Illumination',columns(field('power','Brightness %',v.power,0,100,1),field('kelvin','Temperature · K',v.kelvin,1800,7000,100))):'')+
    group('Finished size','<p>Width, height and depth are measured from the outer edges of all the parts. Resize the assembled piece after placing it in a room.</p>')
}
function restoreDesign(doc){
  const v=doc.value.pieces[0]
  return designOf(v,doc.value.models[v.model-1])
}

export function workshop(a,source){
  if(a.xr||a.captureBusy)return
  const {g,scene}=a
  const installed=source?.model?source:null
  const draft=a.library.workshopDraft
  const initial=installed?designOf(installed,a.plan.models[installed.model-1]):source?restoreDesign(source):draft?restoreDesign(draft):templateDesign(g,0)
  if(g.write(payload(initial),7))return toast('This design cannot be edited. Check the dimensions of its parts.','error')
  const past=[],future=[]
  let state={design:initial,index:0,template:source||draft?-1:0}
  let tab='part',glow=false,dirty=false,tool='orbit',scale=1,yaw=-0.51,pitch=-0.31,drag
  let pending,observer
  const release=onEasel(a)
  const el=modal(`<div class="wk-root">
    <div class="wk-board">
      <div class="wk-heading"><div><div class="kicker">Furniture workshop</div><h2 id="dialog-heading" title="Rename piece"></h2></div>
        <div class="wk-history">${button('undo','undo-2','Undo workshop edit')}${button('redo','redo-2','Redo workshop edit')}</div>
      </div>
      <div class="wk-space"><canvas aria-label="Furniture preview. Drag to orbit. Choose a part by tapping it or using the part list."></canvas></div>
      <div class="wk-tools"></div><div class="wk-dims"></div>
    </div>
    <div class="wk-side">
      <div class="wk-top"><select data-part="template" aria-label="Starting design"></select></div>
      <div class="wk-tabs"><button data-work="part">Parts</button><button data-work="piece">Piece</button></div>
      <div class="wk-content"></div>
      <div class="wk-footer">${button('file','download','Download editable furniture file')}<button class="btn secondary" data-work="keep">Save to board</button><button class="btn wine" data-work="place"></button></div>
    </div>
  </div>`,'workshop',()=>{
    cancelAnimationFrame(pending)
    observer?.disconnect()
    release()
    if(dirty){a.library.workshopDraft=customDocument(state.design);a.savePrefs()}
    a.draw()
  })
  const canvas=$('canvas',el),ctx=canvas.getContext('2d')
  const signal=el.session.signal
  const content=$('.wk-content',el)
  const find=k=>$('[data-work="'+k+'"]',el)
  const refitting=()=>installed&&unpack(installed.sku).family===unpack(state.design.piece.sku).family
  function render(){
    pending=null
    if(signal.aborted)return
    const ratio=Math.min(2,Math.max(1.25,devicePixelRatio),Math.sqrt(2400000/Math.max(1,canvas.clientWidth*canvas.clientHeight)))
    const w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio))
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    scene.size(w,h)
    const c=scene.camera
    c.product(state.design.piece,yaw,pitch)
    c.radius/=scale
    c.axes()
    scene.draw()
    ctx.drawImage(scene.canvas,0,0)
  }
  function request(){
    if(!pending)pending=requestAnimationFrame(render)
  }
  function preview(next,measure=false){
    const code=g.write({...payload(next.design),selected:glow&&tab==='part'?next.index+1:0,auto_size:measure},6)
    if(code){toast('Check the name and dimensions. A piece can span up to 16 × 6 × 16 m.','error');return false}
    if(measure)next.design.piece=attributes(g.read(4))
    request()
    return true
  }
  function refresh(){
    const {design:d,index,template}=state
    const info=g.info(d.piece.sku)
    const v=d.piece
    const templateOptions=[...templates]
    if(draft)templateOptions.push({id:templates.length,name:'Your last draft'})
    if(template<0)templateOptions.splice(0,templateOptions.length,{id:-1,name:'Custom design'},...templateOptions.map((o,id)=>({id,name:o.name})))
    $('[data-part="template"]',el).innerHTML=options(templateOptions,template)
    $('#dialog-heading',el).textContent=d.name||'Untitled piece'
    $('.wk-dims',el).textContent=[v.w,v.h,v.d].map(n=>+(n*100).toFixed(1)).join(' × ')+' cm  ·  W × H × D'+(a.priced?'  ·  '+money(info.price):'')
    $('.wk-tools',el).innerHTML='<div>'+
      button('orbit','rotate-3d','Orbit the model',false,tool==='orbit')+button('move','move','Move part left, right, up or down',false,tool==='move')+
      button('depth','move-3d','Move part on the horizontal plane',false,tool==='depth')+'<i></i>'+
      button('out','zoom-out','Zoom out')+button('home','scan','Frame piece')+button('in','zoom-in','Zoom in')+
      '</div><span>'+(tool==='orbit'?'Drag to orbit · Tap a part to edit':tool==='move'?'Drag a part across or up · Snaps to 1 cm':'Drag a part across or back · Snaps to 1 cm')+'</span>'
    find('undo').disabled=!past.length
    find('redo').disabled=!future.length
    find('part').setAttribute('aria-pressed',tab==='part')
    find('piece').setAttribute('aria-pressed',tab==='piece')
    find('place').textContent=refitting()?'Update piece':'Add to room'
    find('place').disabled=!a.editable||(refitting()&&installed.locked)
    const body=document.createElement('div')
    body.innerHTML=tab==='part'?partControls(d,index,glow):designControls(d,info)
    morphdom(content,body,{childrenOnly:true,getNodeKey:n=>n.dataset?.part||n.dataset?.work})
  }
  function record(from){
    past.push(from)
    if(past.length>histories)past.shift()
    future.length=0
    dirty=true
  }
  function edit(change,measure=true){
    const next=structuredClone(state)
    change(next.design,next.design.parts[next.index],next)
    if(preview(next,measure)){record(state);state=next}
    refresh()
  }
  function history(redo){
    const from=redo?future:past,to=redo?past:future
    if(!from.length)return
    to.push(state)
    state=from.pop()
    dirty=true
    preview(state)
    refresh()
  }
  function selectPart(i){
    tab='part'
    state.index=i
    glow=true
    preview(state)
    refresh()
  }
  function save(){
    const doc=customDocument(state.design)
    a.library.signatures.push(doc)
    delete a.library.workshopDraft
    dirty=false
    a.savePrefs()
    closeModal()
    a.tab='board'
    a.draw()
    a.alert(doc.name+' saved to your board','ok')
  }
  function place(){
    const refit=refitting()
    const code=g.write({...payload(state.design),find:!refit},refit?8:4)
    if(code)return toast(messages[code],'error')
    dirty=false
    if(draft&&!source)delete a.library.workshopDraft
    closeModal()
    a.sync('arrange')
    if(!refit)a.setView('room')
    a.alert(refit?'Design updated':state.design.name+' placed','ok')
  }
  const zoom=n=>{scale=clamp(scale*n,0.5,4);request()}
  const reset=()=>{yaw=-0.51;pitch=-0.31;scale=1;tool='orbit';request()}
  const newPart=(n,part)=>{n.design.parts.push(part);n.index=n.design.parts.length-1}
  el.addEventListener('click',event=>{
    const k=event.target.closest('[data-work]')?.dataset.work
    if(!k)return
    switch(k){
      case 'part':case 'piece':tab=k;content.scrollTop=0;preview(state);break
      case 'undo':case 'redo':return history(k==='redo')
      case 'file':return saveJSON(customDocument(state.design),'custom-furniture')
      case 'keep':return save()
      case 'place':return place()
      case 'glow':glow=!glow;preview(state);break
      case 'home':reset();break
      case 'orbit':case 'move':case 'depth':tool=k;break
      case 'out':return zoom(0.85)
      case 'in':return zoom(1/0.85)
      case 'new':glow=true;return edit((d,p,n)=>newPart(n,{...blankPart(),y:p.y+p.h/2+0.1,x:p.x,z:p.z}))
      case 'clone':case 'mirror':glow=true;return edit((d,p,n)=>newPart(n,duplicatePart(p,k==='mirror')))
      case 'delete':return edit((d,p,n)=>{d.parts.splice(n.index,1);n.index=Math.max(0,n.index-1)})
    }
    refresh()
  },{signal})
  $('#dialog-heading',el).onclick=()=>{find('piece').click();$('[data-part="name"]',el).select()}
  el.onkeydown=e=>{
    if(e.target.matches('input,select'))return
    if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
      e.preventDefault()
      history(e.shiftKey||e.key.toLowerCase()==='y')
    }
  }
  el.onchange=e=>{
    const input=e.target,k=input.dataset.part
    if(!k)return
    if(input.type==='number'&&(!Number.isFinite(input.valueAsNumber)||input.validity.rangeOverflow||input.validity.rangeUnderflow)){
      toast('Use a value from '+input.min+' to '+input.max+'.','error');refresh();return
    }
    const value=input.type==='color'?parseColor(input.value):Number(input.value)
    if(k==='slot')return selectPart(value)
    if(k==='template'){
      if(value<0)return
      reset()
      glow=false
      return edit((d,p,n)=>{n.design=value===templates.length?restoreDesign(draft):templateDesign(g,value);n.index=0;n.template=value},false)
    }
    edit((d,p)=>{
      const v=d.piece
      if(k==='name')d.name=input.value.trim()||'Untitled piece'
      else if(k==='family'||k==='style'){
        const type=unpack(v.sku)
        v.sku=sku(k==='family'?value:type.family,k==='style'?value:type.style,type.form)
      }else if(['main','color','accent','metal','power','kelvin'].includes(k))v[k==='main'?'finish':k]=value
      else if(k==='fixed')p.color=value
      else{
        p[k]=meters.includes(k)?value/100:value
        if(k==='shape'&&value===1&&!p.radius)p.radius=0.015
      }
    },meters.includes(k)||['yaw','pitch','roll'].includes(k))
  }
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-100,100)*0.0018))}
  canvas.onpointerdown=e=>{
    if(drag)return
    const rect=canvas.getBoundingClientRect()
    const hit=scene.hit((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
    const part=hit&&hit.id<=state.design.parts.length?hit.id-1:-1
    canvas.setPointerCapture(e.pointerId)
    const speed=scene.camera.radius*2*scene.camera.spread/rect.height
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,part,start:state,tool:part<0?'orbit':tool,speed,yaw,pitch}
  }
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<4)return
    drag.moved=true
    if(drag.tool==='orbit'){
      yaw=drag.yaw+dx*0.009
      pitch=clamp(drag.pitch+dy*0.009,-1.49,1.49)
      return request()
    }
    const n=structuredClone(drag.start)
    n.index=drag.part
    const p=n.design.parts[n.index],step=drag.speed
    const x=Math.cos(yaw),z=Math.sin(yaw)
    const back=drag.tool==='depth'?dy:0
    p.x=Math.round((p.x+(dx*x-back*z)*step)*100)/100
    p.z=Math.round((p.z+(dx*z+back*x)*step)*100)/100
    if(!back&&drag.tool==='move')p.y=Math.round((p.y-dy*step)*100)/100
    glow=true;tab='part'
    if(preview(n,true))state=n
  }
  canvas.onpointerup=canvas.onpointercancel=e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(e.type==='pointercancel'){state=drag.start;preview(state)}
    else if(!drag.moved&&drag.part>=0)selectPart(drag.part)
    else if(drag.start!==state)record(drag.start)
    drag=null;refresh()
  }
  preview(state)
  refresh()
  observer=new ResizeObserver(request)
  observer.observe(canvas)
}
