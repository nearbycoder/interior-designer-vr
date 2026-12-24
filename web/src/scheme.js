import {styles,finishes} from '../../content/catalog.mjs'
import {messages} from './studio.js'
import {color} from './ui.js'

export const groups=['Walls','Floors','Seating & fabric','Tables & storage','Cabinetry','Lighting & decor']
export const channels=['Upholstery','Accent','Timber & floor','Metal','Stone','Wall finish']
export function collectionSamples(i){
  const style=styles[i],surfaces=[style.upholstery,style.upholstery,5,8,6,0]
  return style.palette.map((color,index)=>({color,finish:surfaces[index]}))
}
export function sources(a){
  const board=a.record.mood?.cards?.filter(s=>s.kind==='sample')||[]
  const list=styles.map((style,id)=>({id,name:style.name,samples:collectionSamples(id)}))
  if(board.length)list.unshift({id:-2,name:'Current mood board',samples:board})
  for(const [i,p] of a.library.palettes.entries())list.push({id:16+i,name:p.name,samples:p.value.samples})
  return list
}
export function builtSamples(samples,style){
  return collectionSamples(style).map((base,i)=>{
    const s=samples?.[i]||base
    return {color:s.color,finish:s.finish}
  })
}
export function makeScheme(a,source){
  const list=sources(a)
  const choice=list.find(q=>q.id===(source??(list[0].id===-2?-2:a.plan.style)))||list[0]
  return {source:choice.id,whole:false,materials:false,feature:0,mask:63,
    samples:builtSamples(choice.samples,a.plan.style),selected:0,show:true}
}
export function schemeSamples(a){
  const list=[]
  const add=sample=>{
    const {color:rgb,finish}=sample
    if(list.some(s=>s.color===rgb&&s.finish===finish))return
    list.push({id:list.length,color:rgb,finish,name:finishes[finish]+' · '+color(rgb).toUpperCase()})
  }
  for(const s of a.record.mood?.cards||[])if(s.kind==='sample')add(s)
  for(const s of a.library.samples)add(s)
  for(const s of a.scheme.samples)add(s)
  return list
}
export function schemeArgs(q){
  return [q.mask,+q.whole,+q.materials,q.feature,...q.samples.map(s=>s.color),...q.samples.map(s=>s.finish)]
}
export function closeScheme(a){
  if(!a.schemePreview)return
  a.g.command('endFitting')
  a.schemePreview=null
}
export function tryScheme(a){
  const q=a.scheme,args=schemeArgs(q)
  const hash=[a.status.revision,a.status.room,q.show,...args].join(',')
  if(a.schemePreview?.hash===hash)return a.schemePreview
  const status=a.g.command('palette',...args)
  const [cost,hours,pieces,surfaces,locked,rooms,area]=a.g.args
  if(!q.show)a.g.command('endFitting')
  return a.schemePreview={status,message:messages[status],hash,cost,hours,pieces,surfaces,locked,rooms,area,shown:q.show&&[0,4].includes(status)}
}
export function changeScheme(a,key,n){
  const q=a.scheme,c=q.samples[q.selected]
  if(key==='source'){
    const choice=makeScheme(a,n)
    q.source=choice.source;q.samples=choice.samples
  }else if(key==='sample'){
    const sample=schemeSamples(a)[n]
    if(sample){c.color=sample.color;c.finish=sample.finish}
  }else if(key==='finish'||key==='color')c[key]=n
  else if(key.startsWith('group-'))q.mask^=1<<Number(key.slice(6))
  else q[key]=n
  if(key!=='show')q.show=true
  a.draw()
}
export function openScheme(a,source){
  if(!a.editable)return
  a.scheme=makeScheme(a,source)
  a.schemePreview=null
  if(a.xr)return a.xr.go('scheme')
  if(a.view==='plan')a.setView('room',false)
  a.tab='scheme'
  a.tool='select'
  a.showHelp=false
  a.draw()
}
export function applyScheme(a){
  const q=tryScheme(a)
  if(q.status)return a.fail(q.status)
  const status=a.g.command('restyle',...schemeArgs(a.scheme))
  if(status)return a.fail(status)
  a.schemePreview=null
  if(a.xr)a.xr.go('board')
  else a.tab='board'
  a.sync('paint')
  a.alert('Applied to '+q.rooms+(q.rooms===1?' room':' rooms')+' · Undo to restore','ok')
  return true
}
