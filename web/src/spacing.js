import { $, escape, pieceName, piecePhoto, icon, options } from './ui.js'
import { length, walls } from './workspace.js'
import { button } from './chrome.js'

export const directions=['North','East','South','West']
const arrow=['arrow-up','arrow-right','arrow-down','arrow-left']
export const unitScale=a=>a.prefs.units==='ft'?1/0.0254:100

export function spacing(a,ghost=false){
  if(!a.selected||a.g.command('spacing',+ghost))return null
  const f=a.g.args
  return {wall:Array.from(f.slice(0,4)),edges:Array.from(f.slice(4,8)),gap:Array.from(f.slice(8,12)),near:Array.from(f.slice(12,16)),
    x:f[16],z:f[17],w:f[18],d:f[19],room:f[20],count:f[21],axes:f[22],low:f[23],high:f[24]}
}
export function references(a){
  const v=a.selected
  if(!v)return []
  return a.plan.pieces.filter(b=>v.room===b.room&&b.id!==v.id&&(!v.group||v.group!==b.group))
    .sort((p,q)=>Math.hypot(p.x-v.x,p.z-v.z)-Math.hypot(q.x-v.x,q.z-v.z))
    .map(b=>({id:b.id,name:pieceName(a.plan,b)+' · '+b.id}))
}
export const allowed=(q,kind)=>!!(q.axes&([1,3,4,8,10,12].includes(kind)?1:[0,2,5,7,9,13].includes(kind)?2:3))

export function spacingPanel(a){
  const v=a.selected,q=spacing(a)
  if(!q||!v)return ''
  const refs=references(a)
  if(!refs.some(r=>r.id===a.reference))a.reference=refs[0]?.id||0
  const scale=unitScale(a),unit=scale===100?'cm':'in'
  const fmt=n=>+(Math.max(n,0)*scale).toFixed(2)
  const distance=(k,label,n,active=true)=>'<label class="field"><span>'+label+'</span><div class="unit-input"><input type="number" inputmode="decimal" step="any" min="0" max="'+fmt(18)+'" value="'+fmt(n)+'" data-change="space-'+k+'" '+(active?'':'disabled')+'><i>'+unit+'</i></div></label>'
  const move=(kind,label,sign='',target=0,cls='row-btn')=>button('align',label,sign,cls,'data-id="'+kind+'" data-target="'+target+'"'+(allowed(q,kind)?'':' disabled'))
  const cardinal=(kind,target)=>'<div class="cardinal">'+directions.map((s,i)=>move(kind+i,s,arrow[i],target)).join('')+'</div>'
  const name=escape(pieceName(a.plan,v))
  const near=q.near.map((id,i)=>{
    const other=a.plan.pieces.find(p=>p.id===id)
    return '<div><span>'+directions[i]+'</span><strong>'+escape(other?pieceName(a.plan,other):'Wall')+'</strong><span>'+length(Math.max(0,q.gap[i]),a.prefs)+'</span></div>'
  }).join('')
  const pair=(x,y)=>'<div class="columns">'+x+y+'</div>'
  const center=id=>pair(move(4,'Center X','move-horizontal',id),move(5,'Center Z','move-vertical',id))
  return '<div class="object-row">'+piecePhoto(v)+'<div><strong>'+name+'</strong><small>'+(q.count>1?q.count+' linked items · ':'')+length(q.w,a.prefs)+' × '+length(q.d,a.prefs)+'</small></div></div>'+
    '<fieldset '+(!a.editable||v.locked?'disabled':'')+'>'+
    '<section class="sub"><div class="sub-title"><h4>Distance to walls</h4>'+move(6,'Center','crosshair',0,'mini')+'</div>'+
    '<div class="compass-gaps">'+q.wall.map((d,i)=>distance(i,walls[i],d,allowed(q,i))).join('')+'<div>'+icon('box')+'</div></div>'+center(0)+
    (q.axes!==3?'<p class="panel-copy">Wall attachments can slide along their wall.</p>':'')+'</section>'+
    '<section class="sub"><div class="sub-title"><h4>Clear space</h4></div><div class="gap-list">'+near+'</div>'+
    pair(move(12,'Balance X','arrow-left-right'),move(13,'Balance Z','move-vertical'))+
    '<p class="panel-copy">Balance leaves equal space to the nearest furniture or walls on either side.</p></section>'+
    (refs.length?'<section class="sub"><div class="sub-title"><h4>Align to another piece</h4></div>'+
      '<label class="field"><span>Reference piece</span><select data-change="space-reference">'+options(refs,a.reference)+'</select></label>'+
      center(a.reference)+cardinal(0,a.reference)+
      button('align','Match rotation','rotate-cw','row-btn wide','data-id="11" data-target="'+a.reference+'"'+(q.axes===3?'':' disabled'))+
      '<p class="panel-copy">Line up centers or matching edges. Overlapping objects stay in their original positions.</p></section>'+
      '<section class="sub"><div class="sub-title"><h4>Place beside</h4></div>'+distance('gap','Gap between pieces',a.gap??0.1)+cardinal(7,a.reference)+
      '<p class="panel-copy">Choose a side of the reference piece. The two centers line up along that side.</p></section>':'')+
    '</fieldset>'
}

export function spaceChange(a,key,n){
  if(key==='reference')a.reference=n
  else if(key==='gap')a.gap=n/unitScale(a)
  else if(!a.op('align',Number(key),0,n/unitScale(a)))a.draw()
  if(key==='reference'||key==='gap')a.draw()
}
export function align(a,kind,ref){
  return a.op('align',kind,Number(ref)||0,kind>=7&&kind<=10?a.gap??0.1:0)
}

// Shared wall endpoints for the projected labels and the drafting view.
export function spans(a,q) {
  const r=a.plan.rooms[q.room],[n,e,s,w]=q.edges
  return [[q.x,n,q.x,-r.d/2],[e,q.z,r.w/2,q.z],[q.x,s,q.x,r.d/2],[w,q.z,-r.w/2,q.z]]
    .map(([x,z,u,v],i)=>({x:x+r.x,z:z+r.z,u:u+r.x,v:v+r.z,d:q.wall[i],i}))
}
export function drawSpacing(a,canvas,ghost) {
  const svg=$('#tape-overlay')
  if(!svg)return
  const q=spacing(a,ghost)
  if(!q){svg.innerHTML='';return}
  const w=canvas.clientWidth,h=canvas.clientHeight
  const segments=[],labels=[]
  for(const {x,z,u,v,d} of spans(a,q)){
    if(d<=.012)continue
    const [left,top,near]=a.camera.project([x,q.low+.025,z]),[right,bottom,far]=a.camera.project([u,q.low+.025,v])
    if(near<0.04||far<0.04)continue
    const x0=w*left,y0=h*top,x1=w*right,y1=h*bottom
    const distance=Math.hypot(x1-x0,y1-y0)
    if(distance<19)continue
    const cx=(x0+x1)*.5,cy=(y0+y1)*.5
    const label=length(d,a.prefs)
    segments.push('<path d="M'+x0+' '+y0+'L'+x1+' '+y1+'"/><circle cx="'+x0+'" cy="'+y0+'" r="3"/><circle cx="'+x1+'" cy="'+y1+'" r="3"/>')
    if(distance>48&&!labels.some(b=>Math.abs(b.cx-cx)<74&&Math.abs(b.cy-cy)<30)){
      labels.push({cx,cy,svg:'<g transform="translate('+cx+' '+cy+')"><rect x="-34" y="-12" width="68" height="24" rx="7"/><text x="0" y="4">'+label+'</text></g>'})
    }
  }
  svg.innerHTML='<g class="clearance-hud">'+segments.join('')+labels.map(b=>b.svg).join('')+'</g>'
}
export function planSpacing(a){
  const q=spacing(a)
  if(!q)return ''
  const r=a.plan.rooms[q.room]
  const font=Math.min(0.28,Math.max(0.14,Math.max(r.d,r.w)/31))
  const span=spans(a,q).map(({x,z,u,v,d})=>{
    if(d<0.035)return ''
    const text=d>font*3.6?'<text x="'+(x+u)/2+'" y="'+((z+v)/2-font*.43)+'" stroke="#fffdf9" stroke-width=".08" paint-order="stroke" fill="#7d233b">'+length(d,a.prefs)+'</text>':''
    return '<path d="M'+x+' '+z+'L'+u+' '+v+'" fill="none" stroke="#952b47" stroke-width=".023" stroke-dasharray=".065 .035"/>'+text
  }).join('')
  const outline='<rect x="'+(q.edges[3]+r.x)+'" y="'+(q.edges[0]+r.z)+'" width="'+q.w+'" height="'+q.d+'" fill="none" stroke="#7d233b" stroke-width=".02"/>'
  return '<g class="plan-gaps" pointer-events="none" font-size="'+font+'" font-weight="700">'+outline+span+'</g>'
}
