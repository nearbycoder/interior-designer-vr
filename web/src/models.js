import { sku } from '../../content/catalog.mjs'
import { blankPart,templates } from '../../content/workshop.mjs'
import { documentFor } from './storage.js'
import { messages } from './studio.js'

export function attributes(v) {
  const {sku,w,h,d,color,accent,metal,finish,power=80,kelvin=3000}=v
  return {sku,w,h,d,color,accent,metal,finish,power,kelvin,angle:0,model:1}
}
export function designOf(v,model){
  return {piece:attributes(v),name:model.name,parts:model.parts.map(p=>({...blankPart(),...p}))}
}
export function templateDesign(g,i){
  const t=templates[i]
  const {color,accent,metal,finish}=t
  const piece={...g.info(sku(t.family,t.style,0)),color,accent,metal,finish,power:85,kelvin:2800}
  const design=designOf(piece,{name:t.title||t.name,parts:t.parts})
  const code=g.write({...payload(design),auto_size:true},7)
  if(code)throw Error(messages[code])
  design.piece=attributes(g.read(4))
  return design
}
export function payload(design){
  const {name,parts,piece}=design
  return {version:1,models:[{name:name.trim()||'Untitled piece',parts}],pieces:[piece]}
}
export function customDocument(design){
  const {models,pieces}=payload(design)
  return documentFor('piece',models[0].name,structuredClone({models,pieces}))
}
// Keep the model numbers local to an arrangement. A room can reference a
// sparse subset of the project's custom models, or use the same model twice.
export function packLayout(plan,pieces){
  const models=[],numbers=new Map()
  const items=pieces.map(p=>{
    if(!p.model)return {...p}
    if(!numbers.has(p.model)){
      models.push(structuredClone(plan.models[p.model-1]))
      numbers.set(p.model,models.length)
    }
    return {...p,model:numbers.get(p.model)}
  })
  return models.length?{pieces:items,models}:{pieces:items}
}
export function duplicatePart(p,mirror=false){
  if(!mirror)return {...p,x:+(p.x+p.w+0.01).toFixed(5)}
  return {...p,x:-p.x,yaw:-p.yaw,roll:-p.roll}
}
