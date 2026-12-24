import { roles } from '../../content/catalog.mjs'
import { color, escape, pieceName } from './ui.js'
import { SURFACE, typeOf, length, walls } from './workspace.js'
import { aperture } from './openings.js'
import { fix, symbol } from './drafting.js'

const rad=Math.PI/180
export const wallIndex=v=>((-Math.round(v.angle/90)%4)+4)%4
export function faceCoordinates(room,v,side){
  const a=(v.angle+side*90)*rad,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
  const u=[v.x,v.z,-v.x,-v.z][side]
  const distance=(side%2?room.w:room.d)/2+[v.z,-v.x,-v.z,v.x][side]
  const width=v.w*c+v.d*s,depth=v.w*s+v.d*c
  return {u,width,depth,distance,near:distance-depth/2,left:u-width/2,right:u+width/2,low:v.y,high:v.y+v.h}
}

export function elevationItems(scope,index,side,depth){
  const r=scope.rooms[index]
  return scope.pieces.filter(v=>v.room===index&&(typeOf(v).mount!==2||wallIndex(v)===side))
    .map(v=>({v,...faceCoordinates(r,v,side)}))
    .filter(q=>depth===0?typeOf(q.v).mount===2:depth<0||q.near<=depth+.001)
    .sort((a,b)=>a.distance-b.distance||a.low-b.low||a.v.id-b.v.id)
}

function rule(d,prefs,accent,size,all=false){
  if(d<.001)return ''
  const word=length(d,prefs),ink=accent?'#80223d':'#625345'
  const scale=all?size:Math.min(size,d/(word.length*.56+.55))
  const caption=scale>=size*.64?'<text x="'+fix(d/2)+'" y="'+fix(-size*.52)+'" font-size="'+fix(scale)+'" fill="'+ink+'" font-weight="'+(accent?700:500)+'">'+word+'</text>':''
  const tick=fix(size*.42)
  return '<path d="M0 0H'+fix(d)+' M-'+tick+' '+tick+'l'+fix(2*tick)+' -'+fix(2*tick)+' M'+fix(d-tick)+' '+tick+'l'+fix(2*tick)+' -'+fix(2*tick)+'" stroke="'+ink+'" fill="none" stroke-width="'+fix(size*.077)+'"/>'+caption
}
function chain(values,x,y,prefs,size,turn=false){
  return '<g transform="translate('+fix(x)+' '+fix(y)+')'+(turn?' rotate(-90)':'')+'">'+values.slice(1).map((n,i)=>{
    const start=values[i]
    return '<g transform="translate('+fix(start)+' 0)">'+rule(n-start,prefs,i===1,size,values.length===2)+'</g>'
  }).join('')+'</g>'
}
function guide(x,y,u,v,ink='#8d584c'){
  return '<path d="M'+fix(x)+' '+fix(y)+'L'+fix(u)+' '+fix(v)+'" stroke="'+ink+'" fill="none" stroke-width=".009" stroke-dasharray=".03 .026" stroke-opacity=".72"/>'
}

export const sheetDimensions=(r,side,largeType=false)=>{
  const width=side%2?r.d:r.w
  const font=largeType?Math.min(.6,Math.max(.18,(width+1.8)/30,(r.h+1.2)/30)):Math.min(.31,Math.max(.115,(width+1.8)/60,(r.h+1.2)/45))
  const edge=font*4.3
  return {width,h:r.h,font,edge,w:width+edge*2,height:r.h+edge*2}
}

export function marks(room,face,prefs,q,invalid=false){
  const {font,width,h,edge}=sheetDimensions(room,face,prefs.largeType)
  const ink=invalid?'#ac332f':'#882741'
  const {span,offset,sill,head}=aperture(room,face)
  const opening=span>0&&span<width
  const detail=q||opening&&{left:offset-span/2,right:offset+span/2,low:sill,high:head}
  if(!detail)return ''
  const {left,right,low,high}=detail
  const tick=edge*.67
  const outline=q?'<rect class="selected-bounds" x="'+fix(left)+'" y="'+fix(-high)+'" width="'+fix(right-left)+'" height="'+fix(high-low)+'" stroke="'+ink+'" stroke-width=".024" fill="'+ink+'" fill-opacity=".09" rx=".008"/>':''
  const end=q?ink:'#776856'
  return outline+
    [left,right].map(u=>guide(u,-low,u,tick+font*.54,end)).join('')+
    [low,high].map(y=>guide(right,-y,width/2+tick+font*.54,-y,end)).join('')+
    chain([-width/2,left,right,width/2],0,tick,prefs,font)+
    chain([0,low,high,h],width/2+tick,0,prefs,font,true)
}

export function elevationSheet({name,scope,index,face,parts,prefs,depth=1,selected=0,pan,interactive=false,extra=''}) {
  const r=scope.rooms[index],s=r.sides[face]
  const id=index*8+face
  const {font,width,h,edge,w,height}=sheetDimensions(r,face,prefs.largeType)
  const scale=pan?.scale||1
  const box=[(pan?.x||0)-w*scale/2,(pan?.y||0)-h/2-height*scale/2,w*scale,height*scale]
  const label=escape(name+' · '+roles[r.use_id]+' · '+walls[face])
  const items=elevationItems(scope,index,face,depth)
  const current=items.find(b=>b.v.id===selected)
  const background=s.opening===3?'#fefff9':'#fffdf7'
  const paper='<rect x="'+(-width/2)+'" y="'+(-h)+'" width="'+width+'" height="'+h+'" fill="'+background+'"/>'
  const wall=symbol(parts?.get(id+SURFACE),0,false,true)
  const grid=interactive&&prefs.grid?
    '<defs><pattern id="wall-grid" width=".25" height=".25" patternUnits="userSpaceOnUse"><path d="M.25 0H0V.25" fill="none" stroke="#5b4b3c" stroke-opacity=".3" stroke-width=".009"/></pattern></defs>'+
    '<rect x="'+(-width/2)+'" y="'+(-h)+'" width="'+width+'" height="'+h+'" fill="url(#wall-grid)"/>':''
  const frame='<g data-face="'+id+'">'+paper+wall+grid+
    '<rect x="'+(-width/2)+'" y="'+(-h)+'" width="'+width+'" height="'+h+'" fill="none" stroke="#4f4036" stroke-width=".024"'+(s.opening===3?' stroke-dasharray=".05 .04"':'')+'/></g>'
  const model=items.map(({v,u,width,low})=>{
    const shape=symbol(parts?.get(v.id),v.angle+face*90)
    const rect='<rect x="'+fix(-width/2)+'" y="'+fix(-v.h)+'" width="'+fix(width)+'" height="'+fix(v.h)+'" fill="'+(shape?'transparent':color(v.color))+'"/>'
    return '<g data-piece="'+v.id+'" transform="translate('+fix(u)+' '+fix(-low)+')"><title>'+escape(pieceName(scope,v))+'</title>'+rect+shape+'</g>'
  }).join('')
  const datum='<path d="M'+fix(-width/2-.076)+' 0h'+fix(width+.152)+'" stroke="#362a20" stroke-width=".043"/>'
  const dimOffset=edge*.47
  const totals=chain([0,width],-width/2,-h-dimOffset,prefs,font)+chain([0,h],-width/2-dimOffset,0,prefs,font,true)+
    [-width/2,width/2].map(x=>guide(x,-h,x,-h-dimOffset-font*.8)).join('')+
    [0,h].map(y=>guide(-width/2,-y,-width/2-dimOffset-font*.8,-y)).join('')
  const mark=marks(r,face,prefs,current)
  return '<svg xmlns="http://www.w3.org/2000/svg" '+(interactive?'id="drawing"':'width="1800" height="'+Math.round(1800*height/w)+'"')+' data-elevation="'+face+'" aria-label="'+label+'" viewBox="'+box.map(fix).join(' ')+'" font-family="Manrope,Arial,sans-serif" text-anchor="middle">'+
    '<title>'+label+'</title>'+frame+model+'<g pointer-events="none">'+datum+totals+'<g class="measure-chain">'+mark+'</g>'+extra+'</g></svg>'
}

