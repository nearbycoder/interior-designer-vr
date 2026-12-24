import {categories,finishes,roles,styles,forms,unpack} from '../../content/catalog.mjs'
import {walls,openings,trims,typeOf} from './workspace.js'
import {pieceName,color,num} from './ui.js'

const byID=(v,w)=>v.id-w.id
export function schedule(plan,start,report,q){
  const installed=new Map(plan.pieces.map(v=>[v.id,v]))
  const originals=new Map(start.pieces.map(v=>[v.id,v]))
  const removed=start.pieces.filter(v=>!installed.has(v.id)||installed.get(v.id).sku!==v.sku)
  const rooms=plan.rooms.map((r,i)=>{
    const dimensions=q.rooms[i]
    const name=num(i+1)+' · '+roles[r.use_id]
    const items=plan.pieces.filter(v=>v.room===i).sort(byID).map(v=>{
      const old=originals.get(v.id)
      const tag=typeOf(v).tag
      const {form,style}=unpack(v.sku)
      return {...v,name:pieceName(plan,v),category:categories[tag],collection:styles[style].name,form:forms[form],
        action:v.original?'Existing':old?.sku===v.sku&&old.original?'Updated':'Added',
        light:tag===3||['stove','fireplace'].includes(typeOf(v).model)}
    })
    const surfaces=r.sides.map((s,face)=>({...dimensions.faces[face],...s,face,name:walls[face],measure:dimensions.faces[face]}))
    // Shared faces have independent finishes but refer to a single opening.
    const frames=surfaces.filter(s=>s.face<4&&s.opening&&(!s.link||s.link>i+1))
    return {name,index:i,room:r,dimensions,items,surfaces,frames}
  })
  const discount=q.subtotal-report.cost
  return {plan,start,report,rooms,q,removed,discount}
}

export function orders(rooms,reserve=10){
  const rows=new Map()
  for(const room of rooms)for(const s of room.surfaces){
    if(!s.cost||s.net<=0)continue
    const key=s.finish+'-'+s.color
    const row=rows.get(key)||{finish:s.finish,color:s.color,net:0,cost:0,surfaces:0}
    row.net+=s.net
    row.cost+=s.cost
    row.surfaces++
    rows.set(key,row)
  }
  return [...rows.values()].sort((a,b)=>b.net-a.net).map(row=>({...row,order:Math.ceil(row.net*(100+reserve)-.001)/100}))
}

const csvField=value=>{
  if(value===null||value===undefined)return ''
  if(typeof value==='number')return Number.isFinite(value)?String(+value.toFixed(4)):''
  let text=String(value).replaceAll('"','""').replace(/[\t\r\n\u0000]/g,' ')
  // A user can name a piece or a project. Keep formula-like names literal
  // when the report is opened in a spreadsheet.
  if(/^[\s\u0000-\u001f]*[-+=@]/u.test(text))text="'"+text
  return '"'+text+'"'
}
const columns=[
  'Project','Record','Room','Name','Status','Category','SKU','Piece ID','Collection','Form','Width m','Height m','Depth m',
  'Center X m','Base Y m','Center Z m','Rotation deg','Group','Material','Main hex','Accent hex','Hardware hex','Worktop',
  'CCT K','Power %','Net area m2','Order area m2','Opening width m','Sill m','Head m','Offset m','Neighbor','Trim','Base run m','Hours','USD'
]
export function scheduleCSV(data,name,reserve=10){
  const {plan:p,start,rooms,report:r,q,discount,removed}=data
  const rows=[columns]
  const add=(record,label,values={})=>rows.push(columns.map(key=>({Project:name,Record:record,Name:label,...values})[key]))
  for(const b of rooms){
    const room=b.name
    const {room:m,dimensions:d}=b
    add('Room',room,{'Room':room,'Width m':m.w,'Height m':m.h,'Depth m':m.d,'Net area m2':d.floor,'Center X m':m.x,'Center Z m':m.z,'Base run m':d.base})
    for(const s of b.surfaces){
      const f=s.measure
      add('Surface',s.name,{'Room':room,Status:s.cost?'Refinished':'Existing',Category:openings[s.opening],Material:finishes[s.finish],'Main hex':color(s.color),
        'Net area m2':s.net,'Opening width m':f.span||null,'Sill m':f.span?f.sill:null,'Head m':f.span?f.head:null,'Offset m':f.span?f.offset:null,
        Neighbor:rooms[s.link-1]?.name,Trim:s.face<4?trims[s.trim]:'','Base run m':s.base||null,USD:s.cost})
    }
    for(const v of b.items){
      add('Furniture',v.name,{Room:room,Status:v.action,Category:v.category,SKU:v.sku,'Piece ID':v.id,Collection:v.collection,Form:v.form,
        'Width m':v.w,'Height m':v.h,'Depth m':v.d,'Center X m':v.x,'Base Y m':v.y,'Center Z m':v.z,'Rotation deg':v.angle,Group:v.group||null,
        Material:finishes[v.finish],'Main hex':color(v.color),'Accent hex':color(v.accent),'Hardware hex':color(v.metal),Worktop:finishes[v.worktop-1],
        'CCT K':v.light?v.kelvin:null,'Power %':v.light?v.power:null,USD:v.price})
    }
  }
  for(const v of removed){
    add('Removal',pieceName(start,v),{Room:num(v.room+1)+' · '+roles[start.rooms[v.room].use_id],Status:'Removed',SKU:v.sku,'Piece ID':v.id})
  }
  for(const row of orders(rooms,reserve)){
    add('Material order',finishes[row.finish],{Status:reserve+'% reserve','Main hex':color(row.color),'Net area m2':row.net,'Order area m2':row.order})
  }
  add('Works','Architectural work',{USD:p.works})
  if(discount)add('Adjustment','Contractor discount',{USD:-discount})
  add('Total','Project total',{Hours:r.hours,USD:r.cost,'Net area m2':q.floor})
  if(p.budget)add('Limit','Project budget',{Hours:p.days*8,USD:p.budget})
  const publicRows=p.mode===9?rows.map(row=>row.slice(0,-2)):rows
  return '\uFEFF'+publicRows.map(row=>row.map(csvField).join(',')).join('\r\n')+'\r\n'
}
