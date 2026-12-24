import { roles } from '../../content/catalog.mjs'
import { bounds, clamp } from './camera.js'
import { $, icon, ib, escape, download, pieceName, color } from './ui.js'
import { length, typeOf, SURFACE } from './workspace.js'
import { aperture } from './openings.js'
import { planSpacing } from './spacing.js'
import { messages } from './studio.js'
const precision=v=>+v.toFixed(4)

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
function object(a,v,download=false) {
  const r=a.scope.rooms[v.room],{w,d}=v
  const sel=!download&&!a.status.before&&(v.id===a.status.selected||v.group&&a.selected?.group===v.group)
  const f=typeOf(v)
  const fill=color(v.color)
  const ring=f.mount===3||f.tag===4
  const shape=ring?'<ellipse rx="'+w/2+'" ry="'+d/2+'"/>':'<rect x="'+(-w/2)+'" y="'+(-d/2)+'" width="'+w+'" height="'+d+'" rx="'+Math.min(0.09,w/6,d/6)+'"/>'
  const lines=[1,7,16].includes(f.tag)?'<path d="M'+(-w/2)+' '+(-d*0.21)+'h'+w+'M'+(-w*0.35)+' '+(-d*0.21)+'V'+d/2+'M'+w*0.35+' '+(-d*0.21)+'V'+d/2+'" fill="none" stroke-width=".014"/>':''
  return '<g data-piece="'+v.id+'" stroke="'+(sel?'#891c42':'#574237')+'" stroke-width="'+(sel?0.063:0.022)+'" fill="'+fill+'" fill-opacity="'+(f.mount===1?0.32:ring?0.62:0.86)+'" transform="translate('+(v.x+r.x)+' '+(v.z+r.z)+') rotate('+(-v.angle)+')"><title>'+escape(pieceName(a.scope,v))+'</title>'+shape+lines+'</g>'
}
function layout(a,exporting=false){
  const displayed=!exporting&&['opening','fitted','scheme'].includes(a.tab)?a.g.read(5):a.scope
  const rooms=displayed.rooms
  const b=bounds(rooms)
  const pan=exporting?null:a.pan
  const w=b.w+2.1,h=b.d+2.1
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
  const objects=displayed.pieces.slice().sort((x,y)=>rank(x)-rank(y)).map(v=>object(a,v,exporting)).join('')
  const labels=rooms.map((r,i)=>{
    if(!exporting&&a.tab==='spacing'&&i===active)return ''
    const size=Math.min(Math.max(0.19,w/52),r.w/10.2,r.d/6)
    const sub=length(r.w,a.prefs)+' × '+length(r.d,a.prefs)
    return '<g transform="translate('+r.x+' '+r.z+')" fill="'+(i===active?'#7d233b':'#34302d')+'" font-size="'+size+'" pointer-events="none"><rect x="'+(-4.88*size)+'" y="'+(-1.32*size)+'" width="'+9.76*size+'" height="'+size*2.64+'" fill="#fffdf8" fill-opacity=".94" rx="'+size*0.38+'"/><text y="'+(-size*0.15)+'" font-weight="bold">'+roles[r.use_id]+'</text><text y="'+size*0.81+'" font-size="'+size*0.75+'">'+sub+'</text></g>'
  }).join('')
  const measure=(x,y,d,rot=0)=>'<g transform="translate('+x+' '+y+') rotate('+rot+')"><path d="M0 -.11V.11M0 0H'+d+'M'+d+' -.11v.22" fill="none" stroke="#897b6c" stroke-width=".019"/><text x="'+d/2+'" y="-.14" fill="#61554a" font-size="'+Math.min(.33,Math.max(0.18,w/60))+'">'+length(d,a.prefs)+'</text></g>'
  const dims=measure(b.x0,b.z0-0.43,b.w)+measure(b.x0-0.43,b.z1,b.d,-90)
  const mark='<g transform="translate('+(b.x1+0.46)+' '+(b.z0-0.16)+')" fill="#47382c" font-size=".24"><path d="M0 -.25L-.13 .18L0 .11L.13 .18Z"/><text y=".5">N</text></g>'
  const tape=a.tool==='measure'&&a.measure&&!exporting?tapeMarkup(a):''
  return '<svg xmlns="http://www.w3.org/2000/svg" id="drawing" aria-label="Floor plan of '+escape(a.name)+'" viewBox="'+[bx,by,w*scale,h*scale].join(' ')+'" font-family="Manrope,Arial,sans-serif" text-anchor="middle" '+(exporting?'width="1800" height="'+Math.round(1800*h/w)+'"':'')+'><defs><pattern id="plan-grid" width=".25" height=".25" patternUnits="userSpaceOnUse"><path d="M.25 0H0V.25" fill="none" stroke="#d9c8b7" stroke-width=".012"/></pattern></defs>'+shape+objects+labels+dims+mark+tape+(!exporting&&a.tab==='spacing'?planSpacing(a):'')+'</svg>'
}
function tapeMarkup(a){
  const [x,,y]=a.measure.a,[u,,v]=a.measure.b
  return '<g pointer-events="none" stroke="#852a42" stroke-width=".055"><path d="M'+x+' '+y+'L'+u+' '+v+'"/><circle cx="'+x+'" cy="'+y+'" r=".065"/><circle cx="'+u+'" cy="'+v+'" r=".065"/><text x="'+(x+u)/2+'" y="'+((y+v)/2-0.12)+'" fill="#852a42" stroke="#fff" paint-order="stroke" stroke-width=".081" font-size=".29" font-weight="bold">'+length(Math.hypot(x-u,y-v),a.prefs)+'</text></g>'
}
export function floorPreview(scope,name,prefs) {
  return layout({scope,name,prefs:{...prefs,grid:false}},true).replace('id="drawing"','id="proposal-drawing"').replaceAll('id="plan-grid"','id="proposal-grid"')
}
export function downloadPlan(a){
  download(new Blob([layout(a,true)],{type:'image/svg+xml'}),a.name+' - plan.svg')
}
export function blueprint(a){
  return '<div id="plan-view"><div class="drawing-frame">'+layout(a)+'</div><div class="plan-buttons">'+ib('zoom-in','plan-zoom','Zoom in','data-scale="0.8"')+ib('zoom-out','plan-zoom','Zoom out','data-scale="1.25"')+ib('crosshair','plan-zoom','Fit plan','data-scale="0"')+ib('download','download-plan','Download SVG floor plan')+'</div></div>'
}
export function planAdjust(a,scale) {
  if(!scale)a.pan=null
  else{
    if(!a.pan)a.pan={x:0,y:0,scale:1}
    a.pan.scale=clamp(a.pan.scale*scale,0.16,2.3)
  }
  const frame=$('.drawing-frame')
  if(frame)frame.innerHTML=layout(a)
}
export function bindPlan(a) {
  const el=$('.drawing-frame'),hint=$('#drag-tip')
  let drag=null
  function point(e){
    return new DOMPoint(e.clientX,e.clientY).matrixTransform($('#drawing').getScreenCTM().inverse())
  }
  el.onwheel=e=>{e.preventDefault();if(!drag)planAdjust(a,Math.exp(clamp(e.deltaY,-160,160)*0.0014))}
  el.onpointerdown=e=>{
    if(e.button>1||drag)return
    el.setPointerCapture(e.pointerId)
    const {x,y}=point(e)
    const id=Number(e.target.closest('[data-piece]')?.dataset.piece)
    const room=Number(e.target.closest('[data-room]')?.dataset.room)
    const face=Number(e.target.closest('[data-face]')?.dataset.face)
    const v=a.plan.pieces.find(p=>p.id===id)
    drag={x,y,id,room,face,v,pointer:e.pointerId,x0:e.clientX,y0:e.clientY,pan:a.pan||{scale:1,x:0,y:0},
      canMove:!['opening','fitted','scheme'].includes(a.tab)&&v&&a.editable&&!v.locked&&!a.linkOrigin&&a.tool==='select'&&!e.shiftKey&&!e.button}
    e.preventDefault()
  }
  el.onpointermove=e=>{
    const t=drag
    if(!t||t.pointer!==e.pointerId)return
    if(!t.did&&Math.hypot(e.clientX-t.x0,e.clientY-t.y0)<4)return
    const {x,y}=point(e)
    if(!t.did&&t.canMove){a.g.command('select',t.id);a.status=a.g.status()}
    t.did=true
    if(t.canMove){
      const p=t.v
      const old=a.plan.rooms[p.room]
      const index=a.plan.rooms.findIndex(r=>Math.abs(x-r.x)<=r.w/2&&Math.abs(y-r.z)<=r.d/2)
      const room=index<0?p.room:index
      const next=a.plan.rooms[room]
      const code=a.move({room,x:p.x+(x-t.x)+old.x-next.x,z:p.z+(y-t.y)+old.z-next.z},'preview',true)
      const [u,v]=a.g.args
      const node=$('[data-piece="'+t.id+'"]')
      node.setAttribute('transform','translate('+(u+next.x)+' '+(v+next.z)+') rotate('+(-p.angle)+')')
      node.setAttribute('stroke',code?'#b4352a':'#33715b')
      node.setAttribute('stroke-width','.065')
      hint.textContent=code?messages[code]:length(u,a.prefs)+' · '+length(v,a.prefs)
      hint.style.left=clamp(e.clientX,105,innerWidth-105)+'px'
      hint.style.top=Math.max(72,e.clientY-45)+'px'
      hint.classList.toggle('bad',!!code)
      hint.hidden=false
    }else{
      const factor=$('#drawing').getScreenCTM().a
      a.pan={scale:t.pan.scale,x:t.pan.x-(e.clientX-t.x0)/factor,y:t.pan.y-(e.clientY-t.y0)/factor}
      el.innerHTML=layout(a)
    }
  }
  el.onpointercancel=()=>{if(drag?.canMove)a.g.command('cancel');drag=null;a.draw()}
  el.onpointerup=e=>{
    const t=drag
    if(!t||t.pointer!==e.pointerId)return
    drag=null
    if(t.did&&t.canMove){
      if(a.tab!=='spacing')a.tab='inspect'
      if(!a.op('drop'))a.sync('select')
    }else if(!t.did){
      if(['opening','fitted','scheme'].includes(a.tab))return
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
