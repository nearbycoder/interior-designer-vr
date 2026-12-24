import { roles } from '../../content/catalog.mjs'
import { bounds, clamp } from './camera.js'
import { $, options, icon, ib, escape, download, pieceName, color } from './ui.js'
import { length, typeOf, SURFACE, walls } from './workspace.js'
import { aperture } from './openings.js'
import { planSpacing } from './spacing.js'
import { messages } from './studio.js'
import { symbol, drawingSource, draftTab } from './drafting.js'
import { marks, wallIndex, faceCoordinates, sheetDimensions, elevationSheet } from './elevations.js'

function sharedSwing(rooms,idx,face){
  const r=rooms[idx]
  for(let j=0;j<idx;j++){
    const other=rooms[j]
    if(face%2===0){
      const d=(r.d+other.d)/2+.12
      if(Math.abs(r.x-other.x)<.01&&Math.abs(other.z-r.z-(face===0?-d:d))<.01)return true
    }else{
      const d=(r.w+other.w)/2+.12
      if(Math.abs(r.z-other.z)<.01&&Math.abs(other.x-r.x-(face===1?d:-d))<.01)return true
    }
  }
  return false
}
function edge(room,i,idx,rooms) {
  const width=i%2?room.d:room.w
  const size=i%2?room.w:room.d
  const opening=room.sides[i].opening
  const {span,offset}=aperture(room,i)
  let detail=''
  if(opening===1&&!sharedSwing(rooms,idx,i))detail='<path data-swing="1" d="M'+(-span/2)+' 0V'+span+'A'+span+' '+span+' 0 0 0 '+(span/2)+' 0" fill="none" stroke="#635852" stroke-width=".018"/>'
  if([2,5].includes(opening))detail='<path d="M'+(-span/2)+' -.026h'+span+'v.052h-'+span+'z" fill="#b7d0d5" stroke="#577884" stroke-width=".016"/>'
  if(opening===4)detail='<path d="M'+(-span/2)+' 0H'+(span/2)+'" fill="none" stroke="#88715c" stroke-width=".018" stroke-dasharray=".06 .05"/>'
  return '<g transform="rotate('+i*90+') translate(0 '+(-size/2-0.03)+')" data-face="'+(idx*8+i)+'"><path d="M'+(-width/2-0.06)+' 0H'+(offset-span/2)+'M'+(offset+span/2)+' 0H'+(width/2+0.06)+'" stroke="#372e29" stroke-width=".09"/><g transform="translate('+offset+' 0)">'+detail+'</g><path d="M'+(-width/2)+' 0H'+(width/2)+'" stroke="transparent" stroke-width=".19"/></g>'
}
function object(scope,a,v,parts,download=false,layer=0) {
  const r=scope.rooms[v.room],{w,d}=v
  const sel=!download&&!a.status.before&&(v.id===a.status.selected||v.group&&a.selected?.group===v.group)
  const f=typeOf(v)
  const ring=f.mount===3||f.tag===4
  const ceiling=f.mount===3
  if(layer===2||layer===3&&!ceiling)return ''
  const drawing=symbol(parts?.get(v.id),0,true)
  const hit='<rect x="'+(-w/2)+'" y="'+(-d/2)+'" width="'+w+'" height="'+d+'" rx="'+Math.min(0.09,w/6,d/6)+'" fill="'+(drawing?'transparent':color(v.color))+'"'+(sel?' stroke="#891c42" stroke-width=".05"':'')+'/>'
  const fallback=!drawing&&ring?'<ellipse rx="'+w/2+'" ry="'+d/2+'" fill="'+color(v.color)+'"/>':''
  const focus=sel||ceiling&&layer!==3?
    '<path d="M'+(-w/2)+' '+(-d/2)+'h'+w+'v'+d+'h-'+w+'Z" fill="none" stroke="'+(sel?'#871b40':'#70502f')+'" stroke-width="'+(sel?.047:.018)+'"'+(sel?'':' stroke-dasharray=".047 .041"')+'/>':''
  return '<g data-piece="'+v.id+'" fill="none" stroke="'+(drawing?'transparent':'#6e5845')+'" stroke-width=".017" opacity="'+(sel?1:f.mount===1?.61:ceiling&&layer!==3?.46:.96)+'" transform="translate('+(v.x+r.x)+' '+(v.z+r.z)+') rotate('+(-v.angle)+')"><title>'+escape(pieceName(scope,v))+'</title>'+hit+fallback+drawing+focus+'</g>'
}

// Prefer a patch of open floor to a room centre occupied by the dining table.
export function labelOrigin(r,pieces,size){
  const w=4.86*size,h=1.3*size
  const shapes=pieces.filter(v=>typeOf(v).mount!==1).map(v=>{
    const b=faceCoordinates(r,v,0)
    return {x:v.x,z:v.z,w:b.width*.5,d:b.depth*.5}
  })
  let best=[0,0],score=Infinity
  for(let i=-6;i<=6;i++)for(let j=-7;j<=7;j++){
    const x=i*Math.max(0,r.w/2-w-.15)/6,z=j*Math.max(0,r.d/2-h-.15)/7
    let cost=(i*i+j*j)*.0008
    for(const b of shapes){
      const dx=Math.min(b.w*2,2*w,w+b.w+.05-Math.abs(b.x-x))
      const dz=Math.min(b.d*2,2*h,h+b.d+.05-Math.abs(b.z-z))
      if(dx>0&&dz>0)cost+=.035+dx*dz
    }
    if(cost<score){best=[x,z];score=cost}
  }
  return best
}
function layout(a,exporting=false){
  const {display:displayed,parts}=a.g?drawingSource(a,exporting):{display:a.scope,parts:a.parts}
  const layer=a.floorLayer??0
  const rooms=displayed.rooms
  const b=bounds(rooms)
  const pan=exporting?null:a.pan
  const w=b.w+2.1,h=b.d+2.1
  const compact=!exporting&&smallSheet()
  const scale=pan?.scale||1
  const bx=b.x+(pan?.x||0)-w*scale/2,by=b.z+(pan?.y||0)-h*scale/2
  const active=exporting||a.status.before?-1:a.status.room
  const shape=rooms.map((r,i)=>{
    const {w,d}=r
    return '<g transform="translate('+r.x+' '+r.z+')" data-room="'+i+'"><rect x="'+(-w/2)+'" y="'+(-d/2)+'" width="'+w+'" height="'+d+'" fill="'+(active===i?'#f6e8d7':'#fffdf9')+'"/>'+
      (a.prefs.grid?'<rect x="'+(-w/2)+'" y="'+(-d/2)+'" width="'+w+'" height="'+d+'" fill="url(#plan-grid)"/>':'')+
      [0,1,2,3].map(n=>edge(r,n,i,rooms)).join('')+'</g>'
  }).join('')
  const rank=v=>typeOf(v).mount===1?-2:v.y
  const objects=displayed.pieces.slice().sort((x,y)=>rank(x)-rank(y)).map(v=>object(displayed,a,v,parts,exporting,layer)).join('')
  const labels=rooms.map((r,i)=>{
    if(layer===1||(!exporting&&a.tab==='spacing'&&i===active))return ''
    const size=Math.min(Math.max(0.19,w/(compact?34:52)),r.w/10.2,r.d/6)
    const [x,z]=labelOrigin(r,layer===2?[]:displayed.pieces.filter(v=>v.room===i),size)
    const sub=length(r.w,a.prefs)+' × '+length(r.d,a.prefs)
    return '<g transform="translate('+(r.x+x)+' '+(r.z+z)+')" fill="'+(i===active?'#7d233b':'#34302d')+'" font-size="'+size+'" pointer-events="none"><rect x="'+(-4.88*size)+'" y="'+(-1.32*size)+'" width="'+9.76*size+'" height="'+size*2.64+'" fill="#fffdf8" fill-opacity=".94" rx="'+size*0.38+'"/><text y="'+(-size*0.15)+'" font-weight="bold">'+roles[r.use_id]+'</text><text y="'+size*0.81+'" font-size="'+size*0.75+'">'+sub+'</text></g>'
  }).join('')
  const measure=(x,y,d,rot=0)=>'<g transform="translate('+x+' '+y+') rotate('+rot+')"><path d="M0 -.11V.11M0 0H'+d+'M'+d+' -.11v.22" fill="none" stroke="#897b6c" stroke-width=".019"/><text x="'+d/2+'" y="-.14" fill="#61554a" font-size="'+Math.min(compact?.52:.33,Math.max(0.18,w/(compact?33:60)))+'">'+length(d,a.prefs)+'</text></g>'
  const dims=measure(b.x0,b.z0-0.43,b.w)+measure(b.x0-0.43,b.z1,b.d,-90)
  const mark='<g transform="translate('+(b.x1+0.46)+' '+(b.z0-0.16)+')" fill="#47382c" font-size=".24"><path d="M0 -.25L-.13 .18L0 .11L.13 .18Z"/><text y=".5">N</text></g>'
  const tape=a.tool==='measure'&&a.measure&&!exporting?tapeMarkup(a):''
  return '<svg xmlns="http://www.w3.org/2000/svg" id="drawing" aria-label="Floor plan of '+escape(a.name)+'" viewBox="'+[bx,by,w*scale,h*scale].join(' ')+'" font-family="Manrope,Arial,sans-serif" text-anchor="middle" '+(exporting?'width="1800" height="'+Math.round(1800*h/w)+'"':'')+'><defs><pattern id="plan-grid" width=".25" height=".25" patternUnits="userSpaceOnUse"><path d="M.25 0H0V.25" fill="none" stroke="#d9c8b7" stroke-width=".012"/></pattern></defs>'+shape+objects+labels+dims+mark+tape+(!exporting&&a.tab==='spacing'?planSpacing(a):'')+'</svg>'
}
function tapeMarkup(a){
  const [x,,y]=a.measure.a,[u,,v]=a.measure.b
  return '<g pointer-events="none" stroke="#852a42" stroke-width=".055"><path d="M'+x+' '+y+'L'+u+' '+v+'"/><circle cx="'+x+'" cy="'+y+'" r=".065"/><circle cx="'+u+'" cy="'+v+'" r=".065"/><text x="'+(x+u)/2+'" y="'+((y+v)/2-0.12)+'" fill="#852a42" stroke="#fff" paint-order="stroke" stroke-width=".081" font-size=".29" font-weight="bold">'+length(Math.hypot(x-u,y-v),a.prefs)+'</text></g>'
}
export function floorPreview(scope,name,prefs,parts) {
  return layout({scope,name,prefs:{...prefs,grid:false},parts},true).replace('id="drawing"','id="proposal-drawing"').replaceAll('id="plan-grid"','id="proposal-grid"')
}
const isWall=a=>a.elevation>=0
const smallSheet=()=>typeof matchMedia==='function'&&matchMedia('(max-width: 660px)').matches
const chosen=a=>Math.min(a.scope.rooms.length-1,a.status.room)
function drawing(a,exporting=false){
  if(!isWall(a))return layout(a,exporting)
  const source=drawingSource(a,exporting)
  const index=chosen(a),face=a.elevation
  return elevationSheet({name:a.name,scope:source.display,index,face,parts:source.parts,prefs:{...a.prefs,largeType:!exporting&&smallSheet()},depth:a.cutDepth,
    selected:a.status.before?0:a.status.selected,pan:exporting?null:a.pan,interactive:!exporting,extra:!exporting&&a.tool==='measure'&&a.measure?tapeMarkup(a):''})
}
export function downloadPlan(a){
  const suffix=isWall(a)?roles[a.viewRoom.use_id]+' - '+walls[a.elevation]:'plan'
  download(new Blob([drawing(a,true)],{type:'image/svg+xml'}),a.name+' - '+suffix+'.svg')
}
export function switchDrawing(a,face){
  if(face==='auto'){
    const v=a.selected
    face=a.tab==='opening'?a.frame.side:a.tab==='fitted'?a.run.side:
      v&&typeOf(v).mount===2&&!a.status.before?wallIndex(v):a.wall<4?a.wall:0
  }
  if(a.view!=='plan')a.setView('plan',false)
  a.elevation=Number(face)
  if(isWall(a)){
    a.wall=a.elevation
    if(a.tab==='surface'&&a.tool==='select')a.brush={...a.r.sides[a.wall]}
  }
  a.measure=null
  a.pan=null
  a.draw()
}

function drawingTools(a){
  const wall=isWall(a)
  const tab=(name,key,active,title,sign='')=>'<button data-action="projection" data-face-key="'+key+'" aria-pressed="'+active+'" aria-label="'+title+'" title="'+title+'">'+(sign?icon(sign):'')+'<span>'+name+'</span></button>'
  const pick=(name,k,arr,current)=>'<label class="sheet-pick">'+icon('layers')+'<span>'+arr.find(o=>o.id===current).name+'</span>'+icon('chevron-down')+'<select aria-label="'+name+'" data-change="'+k+'">'+options(arr,current)+'</select></label>'
  const view=wall?
    tab('Plan',-1,false,'Floor plan','layout-dashboard')+walls.slice(0,4).map((name,i)=>tab(name[0],i,i===a.elevation,name)).join(''):
    tab('Plan',-1,true,'Floor plan','layout-dashboard')+tab('Elevations','auto',false,'Wall elevations','panels-top-left')
  const layer=wall?
    pick('Elevation depth','depth-layer',[{id:0,name:'Mounted'},...[1,2].map(id=>({id,name:length(id,a.prefs)})),{id:-1,name:'Full room'}],a.cutDepth):
    pick('Floor plan layers','floor-layer',['Furnished','No labels','Structure','Ceiling'].map((name,id)=>({name,id})),a.floorLayer)
  return '<nav class="drawing-tools" aria-label="Technical drawings"><div>'+view+'</div>'+layer+'</nav>'
}
export function blueprint(a){
  return '<div id="plan-view"><div class="drawing-frame">'+drawing(a)+'</div>'+drawingTools(a)+'<div class="plan-buttons">'+ib('zoom-in','plan-zoom','Zoom in','data-scale="0.8"')+ib('zoom-out','plan-zoom','Zoom out','data-scale="1.25"')+ib('crosshair','plan-zoom','Fit drawing','data-scale="0"')+(!isWall(a)&&a.scope.rooms.length>1?ib('scan','fit-room','Focus on this room'):'')+ib('download','download-plan',isWall(a)?'Download SVG wall elevation':'Download SVG floor plan')+'</div></div>'
}
function changeBox(a) {
  const svg=$('#drawing')
  if(!svg)return
  const s=a.pan?.scale||1
  let center,b
  if(isWall(a)){
    const d=sheetDimensions(a.viewRoom,a.elevation,smallSheet())
    center=[0,-d.h/2]
    b=[d.w,d.height]
  }else{
    const d=bounds(a.scope.rooms)
    center=[d.x,d.z]
    b=[d.w+2.1,d.d+2.1]
  }
  svg.setAttribute('viewBox',[center[0]+(a.pan?.x||0)-b[0]*s/2,center[1]+(a.pan?.y||0)-b[1]*s/2,b[0]*s,b[1]*s].join(' '))
}
export function focusRoom(a){
  const r=a.viewRoom,b=bounds(a.scope.rooms)
  a.pan={scale:Math.max((r.w+.88)/(b.w+2.1),(r.d+.88)/(b.d+2.1)),x:r.x-b.x,y:r.z-b.z}
  changeBox(a)
}
export function planAdjust(a,scale,point=null) {
  if(!scale)a.pan=null
  else{
    const p=a.pan||{x:0,y:0,scale:1}
    const next=clamp(p.scale*scale,0.08,2.3)
    const box=$('#drawing').viewBox.baseVal
    const x=point?point.x-box.x-box.width/2:0,y=point?point.y-box.y-box.height/2:0
    a.pan={scale:next,x:p.x+x*(1-next/p.scale),y:p.y+y*(1-next/p.scale)}
  }
  changeBox(a)
}
export function bindPlan(a) {
  const el=$('.drawing-frame'),hint=$('#drag-tip')
  let drag=null,pinch=null
  const fingers=new Map()
  const span=()=>{
    const [a,b]=fingers.values()
    return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,gap:Math.max(16,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
  }
  function point(e){
    return new DOMPoint(e.clientX,e.clientY).matrixTransform($('#drawing').getScreenCTM().inverse())
  }
  el.onwheel=e=>{e.preventDefault();if(!drag)planAdjust(a,Math.exp(clamp(e.deltaY,-160,160)*0.0014),point(e))}
  el.onpointerdown=e=>{
    if(e.button>1||fingers.size>=2||drag&&e.pointerType!=='touch')return
    el.setPointerCapture(e.pointerId)
    if(e.pointerType==='touch'){
      fingers.set(e.pointerId,e)
      if(fingers.size===2){
        if(drag?.canMove&&drag.did){
          a.g.command('cancel')
          el.innerHTML=drawing(a)
          hint.hidden=true
        }
        drag=null
        pinch=span()
        e.preventDefault()
        return
      }
    }
    const {x,y}=point(e)
    const id=Number(e.target.closest('[data-piece]')?.dataset.piece)
    const room=Number(e.target.closest('[data-room]')?.dataset.room)
    const face=Number(e.target.closest('[data-face]')?.dataset.face)
    const v=a.plan.pieces.find(p=>p.id===id)
    drag={x,y,id,room,face,v,pointer:e.pointerId,x0:e.clientX,y0:e.clientY,pan:a.pan||{scale:1,x:0,y:0},
      canMove:!draftTab(a)&&v&&a.editable&&!v.locked&&!a.linkOrigin&&a.tool==='select'&&!e.shiftKey&&!e.button}
    e.preventDefault()
  }
  el.onpointermove=e=>{
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,e)
    if(pinch&&fingers.size===2){
      const current=span()
      const pivot=point(pinch)
      planAdjust(a,pinch.gap/current.gap,pivot)
      const moved=point(current)
      a.pan.x+=pivot.x-moved.x
      a.pan.y+=pivot.y-moved.y
      changeBox(a)
      pinch=current
      return
    }
    const t=drag
    if(!t||t.pointer!==e.pointerId)return
    if(!t.did&&Math.hypot(e.clientX-t.x0,e.clientY-t.y0)<4)return
    const {x,y}=point(e)
    if(!t.did&&t.canMove){a.g.command('select',t.id);a.status=a.g.status()}
    t.did=true
    if(t.canMove){
      const p=t.v
      let code,readout
      const node=$('[data-piece="'+t.id+'"]')
      if(isWall(a)){
        const q=faceCoordinates(a.viewRoom,p,a.elevation)
        code=a.g.command('slide',a.elevation,q.u+x-t.x,p.y-y+t.y,a.prefs.snap,+a.prefs.align)
        const [u,v,h]=a.g.args
        const m=faceCoordinates(a.viewRoom,{...p,x:u,z:v,y:h},a.elevation)
        node.setAttribute('transform','translate('+m.u+' '+(-h)+')')
        $('.measure-chain').innerHTML=marks(a.viewRoom,a.elevation,{...a.prefs,largeType:smallSheet()},m,!!code)
        readout=length(m.left+(a.elevation%2?a.r.d:a.r.w)*.5,a.prefs)+' from left · '+length(h,a.prefs)+' high'
      }else{
        const old=a.plan.rooms[p.room]
        const index=a.plan.rooms.findIndex(r=>Math.abs(x-r.x)<=r.w/2&&Math.abs(y-r.z)<=r.d/2)
        const room=index<0?p.room:index
        const next=a.plan.rooms[room]
        code=a.move({room,x:p.x+(x-t.x)+old.x-next.x,z:p.z+(y-t.y)+old.z-next.z},'preview',true)
        const [u,v,,angle]=a.g.args
        node.setAttribute('transform','translate('+(u+next.x)+' '+(v+next.z)+') rotate('+(-angle)+')')
        readout=length(u,a.prefs)+' · '+length(v,a.prefs)
      }
      node.setAttribute('stroke',code?'#b4352a':'#33715b')
      node.setAttribute('stroke-width','.065')
      hint.textContent=code?messages[code]:readout
      hint.style.left=clamp(e.clientX,105,innerWidth-105)+'px'
      hint.style.top=Math.max(72,e.clientY-45)+'px'
      hint.classList.toggle('bad',!!code)
      hint.hidden=false
    }else{
      const factor=$('#drawing').getScreenCTM().a
      a.pan={scale:t.pan.scale,x:t.pan.x-(e.clientX-t.x0)/factor,y:t.pan.y-(e.clientY-t.y0)/factor}
      changeBox(a)
    }
  }
  el.onpointercancel=()=>{
    if(drag?.canMove)a.g.command('cancel')
    drag=pinch=null
    fingers.clear()
    a.draw()
  }
  el.onpointerup=e=>{
    fingers.delete(e.pointerId)
    if(pinch){
      if(!fingers.size){pinch=null;a.draw()}
      return
    }
    const t=drag
    if(!t||t.pointer!==e.pointerId)return
    drag=null
    if(t.did&&t.canMove){
      if(a.tab!=='spacing')a.tab='inspect'
      if(!a.op('drop'))a.sync('select')
    }else if(!t.did){
      if(draftTab(a))return
      if(a.tool==='eyedropper'){
        const id=t.id||(Number.isFinite(t.face)?SURFACE+t.face:Number.isFinite(t.room)?SURFACE+t.room*8+4:0)
        return a.sampleAt(id)
      }
      if(a.tool==='measure')return a.controls.measurePoint({x:t.x,y:0,z:t.y})
      if(a.status.before)return
      if(t.id){
        a.pick(t.id,a.tool!=='paint')
        if(a.tool==='paint')a.finish({color:a.brush.color,finish:a.brush.finish})
      }else if(Number.isFinite(t.face))a.inspectSurface(SURFACE+t.face)
      else if(Number.isFinite(t.room)){
        if(a.tool==='paint')a.inspectSurface(SURFACE+t.room*8+4)
        else if(t.room!==a.status.room)a.op('room',t.room)
        else if(a.selected)a.pick(0)
        else if(a.editable)a.setTab('build')
      }else a.pick(0)
    }
  }
}
