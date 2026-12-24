import {clients,properties,modes} from '../../content/world.mjs'
import {roles,finishes,styles} from '../../content/catalog.mjs'
import {walls,openings,trims,length} from './workspace.js'
import {money,moneyDelta,escape as esc,color,pieceName,num} from './ui.js'
import {elevationSheet} from './elevations.js'
import {floorPreview} from './plan.js'
import {orders} from './report-data.js'

export const sections=['Overview','Finishes','Furniture','Openings','Budget & time','Elevations']
const header=(k,title,detail='')=>'<div class="ps-title"><span>'+esc(k)+'</span><h3>'+esc(title)+'</h3>'+(detail?'<p>'+esc(detail)+'</p>':'')+'</div>'
const table=(labels,rows)=>'<div class="ps-table"><table><thead><tr>'+labels.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const small=(value,b)=>esc(value)+'<small>'+esc(b)+'</small>'
const pair=(k,v)=>'<div><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>'
const area=(n,p)=>p.units==='ft'?(n*10.76391).toFixed(2)+' ft²':n.toFixed(2)+' m²'
const volume=(n,p)=>p.units==='ft'?(n*35.314667).toFixed(1)+' ft³':n.toFixed(1)+' m³'
const swatch=(n,name)=>'<span class="ps-chip"><i style="background-color:'+color(n)+'"></i><span>'+small(name,color(n).toUpperCase())+'</span></span>'
const size=(v,p)=>[v.w,v.d,v.h].map(x=>length(x,p)).join(' × ')
const fact=(title,value)=>'<div><small>'+esc(title)+'</small><strong>'+esc(value)+'</strong></div>'
const facts=rows=>'<div class="ps-facts">'+rows.map(([label,value])=>fact(label,value)).join('')+'</div>'
const amount=(n,quiet)=>quiet?[]:[money(n)]

function overview(d){
  const {plan:p,report:r,q,rooms,prefs,name,photo}=d
  const site=properties[p.property],quiet=p.mode===9
  const plan=floorPreview(p,name,prefs,d.parts)
  return '<div class="ps-lead"><div class="ps-heading"><span>Project report &nbsp; · &nbsp; '+esc(modes[p.mode].name)+'</span>'+
    '<h2 id="report-name">'+esc(name)+'</h2><p>'+esc(styles[p.style].name)+' · '+esc(site.place)+'</p>'+
    (p.budget?'<p class="ps-brief">“'+esc(clients[p.client].brief)+'”<small>'+esc(clients[p.client].name)+'</small></p>':'')+'</div>'+
    (photo?'<img alt="Interior view" src="'+photo+'">':'')+'</div>'+
    facts([['Floor area',area(q.floor,prefs)],['Rooms',String(rooms.length)],['Pieces',String(p.pieces.length)],[quiet?'Wall area':'Project spend',quiet?area(q.walls,prefs):money(r.cost)]])+
    '<div class="ps-plan">'+plan+'</div>'+
    header('01  /  Measured plan','Room schedule','Width × depth × height. Wall areas exclude openings. Base runs exclude gaps with sills below 12 cm.')+
    table(['Room','Dimensions','Floor','Net walls','Base run','Pieces',...(quiet?[]:['Subtotal'])],rooms.map(b=>{
      const m=b.dimensions
      return [small(b.name,volume(m.volume,prefs)),size(b.room,prefs),area(m.floor,prefs),area(m.walls,prefs),length(m.base,prefs),m.count,...amount(m.amount,quiet)]
    }))+
    '<p class="ps-foot">'+(quiet?'The room schedule includes existing and new furniture.':'Room subtotals include pieces and finishes. Architectural work and discounts are shown in the budget.')+'</p>'
}

function finishesSheet(d){
  const {rooms,plan,prefs,reserve}=d,quiet=plan.mode===9
  const request=orders(rooms,reserve)
  const list=table(['Finish','Faces','Net area','With reserve',...(quiet?[]:['Installed'])],request.map(s=>[
    swatch(s.color,finishes[s.finish]),s.surfaces,area(s.net,prefs),area(s.order,prefs),...amount(s.cost,quiet)
  ]))
  return header('02  /  Finishes','Material quantities','The order column includes '+reserve+'% extra for offcuts. It only estimates quantities for refinished surfaces and does not change game costs.')+
    (request.length?list:'<p>No new surfaces have been installed.</p>')+
    rooms.map(b=>'<section><h4>'+b.name+'</h4>'+table(['Face','Material','Net area','Trim','Work',...(quiet?[]:['Cost'])],b.surfaces.filter(s=>s.net>.001).map(s=>[
      s.name,swatch(s.color,finishes[s.finish]),area(s.net,prefs),s.face<4?trims[s.trim]:'—',s.cost?'Refinished':'Existing',...amount(s.cost,quiet)
    ]))+'</section>').join('')
}
function furnitureSheet(d){
  const {plan:p,start,rooms,prefs,removed}=d,quiet=p.mode===9
  return header('03  /  Inventory','Furniture & fixtures','Measurements are width × depth × height. Coordinates give the center east and south of room center, then the base elevation above the floor.')+
    rooms.map(b=>'<section><h4>'+b.name+'</h4>'+(b.items.length?table(['Item','Size & coordinates','Main finish','Accent & hardware','Installation',...(quiet?[]:['Cost'])],b.items.map(v=>{
      const dims=[length(v.x,prefs),length(v.z,prefs),length(v.y,prefs)].join(' / ')
      return [small(v.name,'#'+v.id+' · '+v.action+' · '+(v.model?'Custom':v.form+' '+v.sku)),
        small(size(v,prefs),dims),swatch(v.color,finishes[v.finish]),
        swatch(v.accent,v.worktop?finishes[v.worktop-1]:'Accent')+swatch(v.metal,'Hardware'),
        small(+(v.angle.toFixed(1))+'°'+(v.group?' · Group '+v.group:''),v.light?v.kelvin+' K · '+v.power+'%':v.category),
        ...amount(v.price,quiet)]
    })):'<p>No furniture installed.</p>')+'</section>').join('')+
    (removed.length?'<section><h4>Removed or replaced</h4>'+table(['Original item','Original room','Material'],removed.map(v=>[
      esc(pieceName(start,v)),num(v.room+1)+' · '+roles[start.rooms[v.room].use_id],swatch(v.color,finishes[v.finish])
    ]))+'</section>':'')
}
function framesSheet(d){
  const {rooms,prefs}=d
  const rows=rooms.flatMap(b=>b.frames.map(s=>{
    const f=s.measure,join=rooms[s.link-1]
    return [small(b.name,walls[s.face]),openings[s.opening],length(f.span,prefs),length(f.sill,prefs),length(f.head,prefs),length(f.offset,prefs),join?.name||'Exterior']
  }))
  return header('04  /  Architecture','Doors, arches & windows','Each opening is listed once. Height is measured from the floor. A positive offset is to the right when facing the opening from the listed room.')+
    (rows.length?table(['Room','Type','Width','Sill','Head','Offset','Opens to'],rows):'<p>No openings in this plan.</p>')
}
function budgetSheet(d){
  const {plan:p,report:r,discount,q}=d
  if(p.mode===9)return ''
  const flip=p.mode===2
  const days=p.days,limit=days*8,spent=r.hours
  const track=(label,n,total,unit)=>{
    const exceeded=n>total
    return '<div class="ps-track">'+pair(label,unit(n)+' / '+unit(total))+'<div><i style="width:'+Math.min(100,n/total*100)+'%"></i></div><p>'+unit(Math.abs(total-n))+(exceeded?' over':' remaining')+'</p></div>'
  }
  return header('05  /  Studio ledger','Budget & time',p.budget?'One workday is eight simulated hours. A late project can still be presented.':'This project has no spending limit. Figures below are for planning in the game.')+
    (p.budget?'<div class="ps-columns">'+track('Budget',r.cost,p.budget,money)+track('Timeline',spent,limit,n=>n+' h')+'</div>':'')+
    '<div class="ps-columns"><section><h4>Project costs</h4><div class="ps-lines">'+pair('Furniture & fixtures',money(q.pieces))+
    pair('Surface finishes',money(q.finishes))+pair('Architectural work',money(p.works))+
    (discount?pair('Contractor discount',moneyDelta(-discount)):'')+pair('Total',money(r.cost))+'</div></section>'+
    '<section><h4>Work time</h4><div class="ps-lines">'+pair('Design changes',p.changes)+pair('Labor',p.hours+' h')+
    (p.hours!==spent?pair('Designer savings',(p.hours-spent)+' h'):'')+pair('Time charged',spent+' h')+
    pair('Workdays',Math.floor(spent/8)+' d '+spent%8+' h')+'</div></section></div>'+
    (flip?'<section><h4>'+(p.complete?'Sale':'Current valuation')+'</h4><div class="ps-lines">'+pair('Purchase price',money(p.acquisition))+
      pair('Renovation',money(r.cost))+pair('Sale value',money(r.value))+pair('Net profit',moneyDelta(r.value-p.acquisition-r.cost))+'</div></section>':
      r.fee?'<div class="ps-lines">'+pair(p.complete?'Earned fee':'Estimated fee',money(r.fee))+'</div>':'')
}

function elevations(d){
  const {plan,rooms,prefs,name,parts}=d
  if(!parts)return ''
  return rooms.map(({room,index,name:title})=>[0,2].map(first=>{
    const intro=first||index?'':header('06  /  Drawings','Interior elevations','Views face each wall from inside. Pieces within '+length(1,prefs)+' of the wall are shown. Drawing scales vary. Use the marked dimensions.')
    return '<section class="ps-walls">'+intro+[first,first+1].map(face=>{
      const s=room.sides[face]
      const label=[title,walls[face]].join('   /   ')
      const desc=s.opening===3?'Open span':finishes[s.finish]+' · '+trims[s.trim]+(s.opening?' · '+openings[s.opening]:'')
      return '<figure><figcaption><b>'+esc(label)+'</b><span>'+esc(desc)+'</span></figcaption>'+
        elevationSheet({name,scope:plan,index,face,parts,prefs})+'</figure>'
    }).join('')+'</section>'
  }).join('')).join('')
}


export function reportBody(data,section=-1){
  const pages=[overview,finishesSheet,furnitureSheet,framesSheet,budgetSheet,elevations]
  return '<div class="spec-read">'+pages.map((render,i)=>{
    if(section!==-1&&section!==i)return ''
    const html=render(data)
    return html?'<div class="ps-page">'+html+'</div>':''
  }).join('')+'<p class="ps-disclaimer">Blood XR &nbsp; · &nbsp; Interior Designer VR &nbsp; / &nbsp; Simulation data only. Use field measurements and professional estimates for real construction.</p></div>'
}

export const reportStyle=`
.spec-read{--page-wine:#73213b;--page-faint:#76675f;--page-line:#ded4c9;color:#30231e;font:14px/1.52 var(--body,system-ui,sans-serif);text-align:left}
.spec-read,.spec-read *{box-sizing:border-box}
.spec-read h2,.spec-read h3,.spec-read h4{font:400 45px/1.06 var(--serif,Georgia,serif);margin:8px 0 14px;letter-spacing:-.02em;overflow-wrap:anywhere}
.spec-read h2{font-size:clamp(45px,5vw,78px)}
.spec-read h4{font-size:31px;margin:32px 0 14px}
.spec-read p{font-size:14px;line-height:1.6;color:var(--page-faint);margin:.35em 0}
.spec-read .ps-page{padding:0}
.spec-read .ps-page+.ps-page{margin-top:50px;padding-top:30px;border-top:1px solid var(--page-line)}
.spec-read .ps-title>span,.spec-read .ps-heading>span,.spec-read .ps-disclaimer{color:var(--page-wine);font-size:11px;text-transform:uppercase;letter-spacing:.14em;font-weight:690}
.spec-read .ps-title{margin-bottom:22px}
.spec-read .ps-disclaimer{margin:42px 0 0;padding:14px 0;border-top:1px solid var(--page-line);font-size:10px}
.spec-read .ps-lead,.spec-read .ps-columns{display:grid;grid-template-columns:1fr 1fr;gap:32px;align-items:center}
.spec-read .ps-columns{align-items:start}
.spec-read .ps-heading:only-child{grid-column:1/-1}
.spec-read .ps-lead img{width:100%;max-height:340px;object-fit:cover;border-radius:10px}
.spec-read .ps-brief{margin-top:18px;font:italic 24px/1.23 var(--serif,Georgia,serif);color:#423531}
.spec-read small{display:block;color:var(--page-faint);font:500 11px/1.45 var(--body,system-ui,sans-serif);margin-top:3px}
.spec-read .ps-brief small{margin-top:8px}
.spec-read .ps-plan{width:100%;margin:0 0 29px;max-height:490px;border:1px solid var(--page-line);border-radius:11px;background:#f5efe7;padding:12px}
.spec-read .ps-walls{margin:0}
.spec-read .ps-walls figure{display:block;margin:26px 0 0;padding:0 0 15px;border:1px solid var(--page-line);border-radius:10px;overflow:hidden}
.spec-read .ps-walls svg{display:block;width:100%;height:auto;max-height:390px}
.spec-read .ps-walls figcaption{display:flex;flex-wrap:wrap;gap:4px 10px;justify-content:space-between;padding:13px 18px;background:#f7f2ec;margin-bottom:12px;font-size:13px}
.spec-read .ps-walls figcaption span{color:var(--page-faint)}
.spec-read .ps-plan svg{display:block;width:100%;max-height:452px;height:auto}
.spec-read .ps-facts{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;margin:29px 0;border-block:1px solid #c3a583}
.spec-read .ps-facts>div{padding:17px 0}
.spec-read .ps-facts strong{display:block;color:var(--page-wine);font:normal 35px/1.1 var(--serif,Georgia,serif);margin-top:6px}
.spec-read .ps-facts small{font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.spec-read .ps-table{overflow-x:auto;scrollbar-width:thin}
.spec-read table{width:100%;border-spacing:0;border-collapse:collapse;min-width:640px;overflow-wrap:break-word;font-variant-numeric:tabular-nums}
.spec-read th,.spec-read td{text-align:left;vertical-align:middle;padding:12px 10px;border-bottom:1px solid var(--page-line);font-size:12px}
.spec-read th{background:#efe8dd;font-weight:690;color:#4f3930;font-size:11px;white-space:nowrap}
.spec-read td{font-weight:600}
.spec-read td:first-child{font-weight:680;max-width:215px;overflow-wrap:anywhere}
.spec-read .ps-chip{display:flex;align-items:center;gap:9px}
.spec-read .ps-chip+.ps-chip{margin-top:7px}
.spec-read .ps-chip i{display:block;width:23px;height:28px;border:1px solid #3d241518;border-radius:4px;flex-shrink:0}
.spec-read .ps-chip small{margin:0}
.spec-read .ps-foot{font-size:12px;margin-top:10px}
.spec-read .ps-lines>div,.spec-read .ps-track>div:first-child{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:13px 0;border-bottom:1px solid var(--page-line)}
.spec-read .ps-lines>div:last-child{color:var(--page-wine);font-weight:720}
.spec-read .ps-track>div:first-child{border:0}
.spec-read .ps-track>div:nth-child(2){border-radius:5px;background:#ded3c8;overflow:hidden;height:9px}
.spec-read .ps-track i{display:block;background:var(--page-wine);height:100%}
.spec-read .ps-track p{font-size:12px}
@media screen and (max-width:720px){
 .spec-read .ps-lead,.spec-read .ps-columns{grid-template-columns:1fr;gap:15px}
 .spec-read .ps-facts{grid-template-columns:1fr 1fr;gap:12px 18px;padding:18px 0;margin:18px 0}
 .spec-read .ps-facts>div{padding:0}.spec-read .ps-facts strong{font-size:29px}
 .spec-read .ps-lead img{max-height:205px}.spec-read h3{font-size:34px}
 .spec-read .ps-table{margin-right:-5px}
}
@page{margin:13mm;size:A4;
 @bottom-left{content:"BLOOD XR    /    INTERIOR DESIGNER VR";font:7pt system-ui;color:#7c6a60;letter-spacing:.6pt}
 @bottom-right{content:"PROJECT REPORT    •    " counter(page) "   /   " counter(pages);font:7pt system-ui;color:#7c6a60;letter-spacing:.6pt}
}
@media print{
 :root,body{margin:0!important;padding:0!important;background:white!important}
 .spec-read{font-size:10pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .spec-read .ps-page+.ps-page{break-before:page;margin:0;border:0;padding-top:0}
 .spec-read .ps-lead{gap:7mm}.spec-read .ps-lead img{max-height:42mm}
 .spec-read .ps-plan svg{max-height:70mm}
 .spec-read .ps-plan{padding:2mm;margin-bottom:4mm}
 .spec-read .ps-page:first-child .ps-title{margin-bottom:3mm}
 .spec-read .ps-lead h2{margin:1mm 0 2mm}
 .spec-read .ps-brief{margin-top:2mm}
 .spec-read .ps-page:first-child td{padding-block:1.8mm}
 .spec-read .ps-page:first-child .ps-foot{font-size:8pt}
 .spec-read .ps-title,.spec-read h4{break-after:avoid}
 .spec-read .ps-facts{margin:4mm 0}.spec-read .ps-facts>div{padding:3mm 0}
 .spec-read h2{font-size:31pt}.spec-read h3{font-size:24pt}.spec-read h4{font-size:18pt}
 .spec-read .ps-brief,.spec-read .ps-facts strong{font-size:14pt}
 .spec-read p{font-size:10pt}
 .spec-read .ps-walls{break-inside:avoid}
 .spec-read .ps-walls+.ps-walls{break-before:page}
 .spec-read .ps-walls figure{margin:4mm 0 0;padding-bottom:3mm}
 .spec-read .ps-walls figcaption{font-size:9pt;margin-bottom:2mm;padding:2mm 3mm}
 .spec-read .ps-walls svg{max-height:93mm}
 .spec-read .ps-table{overflow:visible}
 .spec-read table{min-width:0;font-size:8pt}
 .spec-read tr{break-inside:avoid}
 .spec-read th,.spec-read td{font-size:8pt;padding:2.2mm 1.7mm;white-space:normal}
 .spec-read small{font-size:7pt}
 .spec-read .ps-chip i{width:4mm;height:6mm}
}`

export function reportHTML(data){
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+
    esc(data.name)+' · Project report</title><style>body{max-width:1060px;margin:auto;padding:5vw;background:#fffdf8}'+reportStyle+
    '</style></head><body><main>'+reportBody(data)+'</main></body></html>'
}
