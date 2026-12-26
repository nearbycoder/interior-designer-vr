import {families,categories,styles,forms,finishes,roles,sku,unpack} from '../../content/catalog.mjs'
import {clients} from '../../content/world.mjs'
import {runs,appliances,topChoices,hasWorktop,prepareRun,wallSize} from './fitted.js'
import {portrait,challenge,suggestion} from './advice.js'
import {heirloom} from './visit.js'
import {escape as esc,icon,ib,photo,piecePhoto,productName,pieceName,money,color,dots,options,moneyDelta} from './ui.js'
import {adjustable,glazed,limits,prepareOpening,elevation} from './openings.js'
import {tryScheme,groups,channels,sources,schemeSamples} from './scheme.js'
import {spacingPanel} from './spacing.js'
import {button,menuList} from './chrome.js'
import {length,angle,facts,typeOf,clock,walls,openings,trims,awards,teams,studioNames,expansionCosts} from './workspace.js'

const choose=(key,label,items,value,all='')=>'<label class="field"><span>'+esc(label)+'</span><select data-change="'+key+'">'+options(items,value,all)+'</select></label>'
const number=(key,label,value,min,max,step=0.01,unit='m')=>`<label class="field"><span>${label}</span><div class="unit-input"><input type="number" data-change="${key}" min="${min}" max="${max}" step="${step}" value="${Number(Number(value).toFixed(3))}"><i>${unit}</i></div></label>`
const check=(key,label,value)=>'<label class="check-field"><input type="checkbox" data-change="'+key+'" '+(value?'checked':'')+'><span>'+label+'</span></label>'
const range=(key,label,value,min,max,step,units='',display=value+units)=>'<label class="range-field"><span>'+label+'<output>'+display+'</output></span><input type="range" data-change="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" data-units="'+units+'"></label>'
const tone=(key,label,value)=>'<div class="tone"><input type="color" data-change="'+key+'" value="'+color(value)+'" aria-label="'+label+'"><label>'+label+
  '<input class="hex-field" type="text" autocomplete="off" spellcheck="false" maxlength="7" data-change="hex-'+key+'" value="'+color(value).toUpperCase()+'" aria-label="'+label+' hex color"></label></div>'
const pair=(...items)=>'<div class="columns">'+items.join('')+'</div>'
const section=(label,body,link='')=>'<section class="sub"><div class="sub-title"><h4>'+esc(label)+'</h4>'+link+'</div>'+body+'</section>'
const cost=(name,amount)=>'<div class="cost"><span>'+name+'</span><strong>'+amount+'</strong></div>'
const info=(text)=>'<p class="panel-copy">'+text+'</p>'
const logoChoice=(i,selected)=>'<button class="swatch" style="--c:'+color(i)+'" data-action="swatch" data-color="'+i+'" aria-label="Use color '+color(i)+'" aria-pressed="'+(selected===i)+'"></button>'
const swatches=(palette,selected)=>'<div class="swatches">'+palette.map(i=>logoChoice(i,selected)).join('')+'</div>'
const tints=[0xf6f0e6,0xd8c4ae,0xaa8671,0x985b4a,0x66263a,0x304339,0x65765b,0x354256,0x413330,0x191919]
const palettes=(a,selected)=>swatches([...new Set([...styles[a.plan.style].palette,...a.library.samples.map(s=>s.color).slice(-6),...tints])],selected)
const star=(a,id)=>ib('heart','favorite',a.library.favorites.includes(id)?'Remove from board':'Save to board','data-id="'+id+'" aria-pressed="'+a.library.favorites.includes(id)+'"')

function catalogCard(a,id){
  const {family,form}=unpack(id)
  const f=families[family]
  const data=a.g.info(id)
  const locked=a.plan.mode===0&&data.tier>a.status.tier
  const disabled=!a.editable
  const title=locked?'Unlock collection level '+data.tier:productName(id)
  return `<article class="catalog-card">
    <button class="item-card" title="${title}" data-action="${locked?'unlock':'buy'}" data-id="${id}" ${disabled?'disabled':''}>
      ${photo(id)}
      <span class="card-title">${f.name}</span>
      <span class="card-foot">${locked?icon('lock')+' Level '+(data.tier+1):a.priced?money(data.price):length(data.w,a.prefs)+' wide'}${icon(locked?'arrow-up-right':'plus')}</span>
    </button>${star(a,id)}
  </article>`
}
export function catalogItems(a){
  const {style,form,category,query,stars}=a.filter
  const search=query.toLowerCase().trim()
  const list=stars?a.library.favorites:families.map(f=>sku(f.id,style,form))
  const matched=list.filter(id=>{
    const f=families[Math.floor(id/64)]
    if(!f||category!==0&&f.tag!==category)return false
    return !search||[f.name,f.model,categories[f.tag],productName(id,true),styles[unpack(id).style].name,finishes[f.finish]].join(' ').toLowerCase().includes(search)
  })
  return matched.length?'<div class="catalog-grid">'+matched.map(id=>catalogCard(a,id)).join('')+'</div>':
    '<div class="empty">'+icon(stars?'heart':'search')+'<p>'+(stars?'Save pieces with the heart on a catalog card.':'No pieces match these filters.')+'</p>'+button('filter-reset','Show all pieces','','text-link')+'</div>'
}
function catalog(a){
  const {filter:f}=a
  return `<div class="catalog-filter">
    <div class="search-inline">${icon('search')}<input type="search" aria-label="Search furniture" placeholder="Search furniture, décor…" value="${esc(f.query)}" data-search>
      ${ib('heart','stars','Saved pieces','aria-pressed="'+f.stars+'"')}</div>
    <div class="catalog-select">
      <select data-change="category" aria-label="Category">${options(categories,f.category)}</select>
      <select data-change="style" aria-label="Collection" ${f.stars?'disabled':''}>${options(styles,f.style)}</select>
    </div>
    ${f.stars?'':`<div class="segmented">${forms.map((name,i)=>button('form',name,'','',`aria-pressed="${i===f.form}" data-id="${i}"`)).join('')}</div>
    <div class="range-strip"><span>${styles[f.style].range} collection</span>${dots(styles[f.style].palette)}</div>`}
    ${[6,10,11].includes(f.category)?button('fitted',f.category===6?'Fit a storage wall':'Plan a kitchen','pencil-ruler','row-btn wide','data-id="'+(f.category===6?1:0)+'"'):''}
    </div><div id="items">${catalogItems(a)}</div>`
}
function inspect(a){
  const v=a.selected
  if(!v)return info('Choose a piece in the room or the inventory.')
  const f=typeOf(v),type=unpack(v.sku),style=styles[type.style],fixed=f.mount===2
  const blocked=v.locked||!a.editable
  const rotation=fixed?'':`<div class="spin">${ib('rotate-ccw','rotate-left','Rotate left 15°')}
    ${number('angle','Angle',angle(v.angle),-360,360,1,'°')}
    ${ib('rotate-cw','rotate-right','Rotate right 15°')}${button('rotate-quarter','90°','','chip')}</div>`
  const roomList=a.plan.rooms.map((r,i)=>({id:i,name:(i+1)+' · '+roles[r.use_id]}))
  const whichWall=fixed?(Math.round(-v.angle/90)%4+4)%4:null
  const control=section('Placement',
    rotation+pair(number('x','Across',v.x,-9,9),number('z','Depth',v.z,-9,9))+
    (fixed?pair(choose('mount','Wall',walls.slice(0,4),whichWall),number('y','Elevation',v.y,0,a.r.h-v.h)):f.mount===3?number('y','Elevation',v.y,0,a.r.h-v.h):'')+
    (roomList.length>1?choose('transfer','Move to room',roomList,v.room):'')+
    '<div class="check-row">'+check('snap','Snap to grid',!!a.prefs.snap)+check('align','Align edges',a.prefs.align)+'</div>',button('spacing','Spacing','ruler','mini'))
  const material=section('Materials',
    choose('finish','Finish',finishes,v.finish)+
    (hasWorktop(v)?choose('worktop','Worktop material',stoneOptions(v.worktop||7),v.worktop||7):'')+
    '<div class="tones">'+tone('color',f.tag===1||f.tag===7?'Fabric':'Main',v.color)+tone('accent',hasWorktop(v)?'Counter':'Accent',v.accent)+tone('metal','Hardware',v.metal)+'</div>'+
    palettes(a,v.color)+(v.model?choose('variantStyle','Collection',styles,type.style):pair(choose('variantStyle','Collection',styles,type.style),choose('variantForm','Form',forms,type.form))),
    button('pin-finish','Save sample','bookmark','mini'))
  const lighting=f.tag===3||['fireplace','stove'].includes(f.model)?section('Lighting',
    range('power','Brightness',v.power,0,100,1,'%')+range('kelvin','Temperature',v.kelvin,1800,7000,100,' K')):''
  const dimension=section('Dimensions',pair(number('w','Width',v.w,0.04,16),number('h','Height',v.h,0.012,6),number('d','Depth',v.d,0.02,16))+
    '<div class="scale-row">'+button('smaller','− 10%','','chip')+button('reset-size',v.model?'Original size':'Catalog size','','chip')+button('larger','+ 10%','','chip')+'</div>')
  return `<div class="object-row">${piecePhoto(v)}<div><strong>${esc(pieceName(a.plan,v))}</strong><small>${style.name} · ${v.model?'Custom':forms[type.form]}</small>
      ${a.priced?'<small>'+(v.original?'On site':money(v.price))+'</small>':''}</div>${v.model?ib('pencil','workshop','Edit in workshop','data-type="installed"'):star(a,v.sku)}</div>
    <div class="item-actions">
      ${ib('copy','copy','Duplicate (Ctrl D)',blocked?'disabled':'')}
      ${ib(v.locked?'lock':'lock-open','lock',v.locked?'Unlock':'Lock','aria-pressed="'+v.locked+'" '+(!a.editable?'disabled':''))}
      ${ib('link',v.group?'unlink':'link',v.group?'Ungroup':'Link with another piece','aria-pressed="'+!!v.group+'" '+(blocked?'disabled':''))}
      ${ib('bookmark','save-piece','Save as reusable piece')}${ib('trash-2','remove','Remove (Delete)',blocked?'disabled':'')}
    </div>
    ${v.locked?info('This piece is locked in place. Use the lock to edit it.'):''}
    <fieldset ${blocked?'disabled':''}>${control}${lighting}${material}${dimension}
    ${section('Make it yours',pair(button('register','Signature','gem','row-btn'),button('export-piece','Export','download','row-btn')))}
    </fieldset>`
}
function surface(a) {
  const b=a.brush,quote=a.brushQuote
  const samples=[0,28,4,5,6,7,12,13,14,15,16,17,18,19,26,29,31,32,33,34,35,36,37,38,39,44,45,46,47,40,41,42,43]
  return `<div class="panel-inset">
    ${choose('wall','Surface',walls,a.wall)}
    <div class="material-sample mat-${b.finish}" style="--c:${color(b.color)}"><span>${finishes[b.finish]}</span></div>
    <div class="sample-options">${tone('brush','Custom color',b.color)}${button('pin-finish','Save sample','bookmark','mini')}</div>
    ${palettes(a,b.color)}
    <div class="finish-pair">${pair(button('eyedropper','Sample','pipette','row-btn','aria-pressed="'+(a.tool==='eyedropper')+'"'),button('scheme','Palette','palette','row-btn'))}</div>
    ${pair(choose('material','Material',finishes,b.finish),a.wall<4||a.wall===6?choose('trim','Trim',trims,b.trim):'')}
    <div class="material-grid">${samples.map(n=>'<button data-action="material" data-id="'+n+'" title="'+finishes[n]+'" aria-label="'+finishes[n]+'" aria-pressed="'+(b.finish===n)+'" class="mat-'+n+'" style="--c:'+color(defaultFinish(n,a.plan.style))+'"></button>').join('')}</div>
    ${cost('Surface area',a.prefs.units==='ft'?(quote.area*10.76391).toFixed(1)+' ft²':quote.area.toFixed(2)+' m²')}
    ${a.priced?cost('Budget change',moneyDelta(quote.cost))+cost('Work time',quote.hours+' h'):''}
    <div class="apply-row">${button('paint','Apply finish','check','btn wine')}${button('paint-mode','Roller','paint-roller','btn secondary','aria-pressed="'+(a.tool==='paint')+'"')}</div>
    ${info(a.tool==='paint'?'Select a surface or a piece in the scene to apply the sample.':'Select a wall in the scene or choose a surface above.')}
  </div>`
}
export function defaultFinish(n,style) {
  const p=styles[style].palette
  return ({4:0xb48b60,5:0x774a36,6:0xede5d9,7:0xbfa990,8:p[3],9:0xf2eee7,10:0xb0bebc,12:p[2],13:p[2],14:0x513634,15:0x88a09a,16:0x9fa083,17:0xdbbf99,18:p[2],19:0xb6aea3,23:0xa69f91,26:0xcbbbaf,29:0x454341,31:0xecdfce,32:0xa56245,33:0x9a8775,34:0xccb9a2,35:0x344b42,36:0x365468,37:0x94643f,38:0x835448,39:0x57634b,44:0xb9a381,45:0x477c74,46:0xa8bab8,47:0xc4805b})[n]??p[5]
}
function build(a) {
  const r=a.r,side=Math.min(a.wall,3),s=r.sides[side]
  const area=a.plan.rooms.reduce((sum,r)=>sum+r.w*r.d,0)
  const rows=a.plan.pieces.filter(v=>v.room===a.status.room)
  return `<div class="floor-summary">${icon('layout-dashboard')}<div><strong>${a.plan.rooms.length} room${a.plan.rooms.length===1?'':'s'} · ${area.toFixed(1)} m²</strong>
    <small>${(r.w*r.d).toFixed(1)} m² in this room</small></div>${button('view','Plan','','chip','data-view="plan"')}</div>
    ${section('Fitted furniture',pair(button('fitted','Plan a kitchen','pencil-ruler','row-btn','data-id="0"'),button('fitted','Add storage','plus','row-btn','data-id="1"')))}
    ${section('Room dimensions',choose('role','Room use',roles,r.use_id)+pair(number('width','Width',r.w,2,18,0.1),number('height','Height',r.h,2.35,6,0.05),number('depth','Depth',r.d,2,18,0.1))+button('resize','Resize room','','row-btn wide'))}
    ${section('Architecture',choose('build-wall','Wall',walls.slice(0,4),side)+choose('opening','Opening',openings,s.opening)+pair(button('configure-opening','Edit opening','door-open','row-btn'),button('surface','Paint & trim','paint-roller','row-btn'))+button('projection','Wall elevation','panels-top-left','row-btn wide','data-face-key="'+side+'"'))}
    ${section('Add a connected room',pair(choose('extension','Use',roles,a.extension??2),number('extent','Depth',a.extent??4.5,2.5,12,0.1))+button('extend','Extend '+walls[side].split(' ')[0].toLowerCase(),'plus','btn dark wide',''+(a.plan.rooms.length>=12?'disabled':''))+info('A matching doorway connects the rooms. Shared walls resize together.'))}
    ${section('In this room · '+rows.length,'<div class="inventory">'+rows.map(v=>'<button data-action="pick" data-id="'+v.id+'">'+piecePhoto(v)+'<span>'+esc(pieceName(a.plan,v))+'</span>'+icon(v.locked?'lock':'chevron-right')+'</button>').join('')+'</div>'+
    (rows.length?button('clear','Clear unlocked items','trash-2','row-btn wide danger'):'')+
    (a.status.room!==0?button('demolish','Remove room','house','row-btn wide danger'):''))}
  `
}
function board(a){
  const lib=a.library
  const samples=lib.samples
  const pinned=samples.map((s,i)=>'<div class="pinned"><button data-action="apply-sample" data-id="'+i+'"><i class="mat-'+s.finish+'" style="--c:'+color(s.color)+'"></i><span>'+finishes[s.finish]+'<small>'+color(s.color).toUpperCase()+'</small></span></button>'+ib('x','remove-sample','Remove sample','data-id="'+i+'"')+'</div>').join('')
  const pieces=lib.favorites.map(id=>catalogCard(a,id)).join('')
  const list=(items,type)=>items.map((p,i)=>'<div class="saved-row"><button data-action="reuse" data-type="'+type+'" data-id="'+i+'">'+(p.kind==='palette'?dots(p.value.samples.map(s=>s.color),3):piecePhoto(p.value.pieces[0],type==='signatures'?i:-i-2))+'<span>'+esc(p.name)+'</span></button>'+(p.kind==='piece'&&p.value.pieces[0].model?ib('pencil','workshop','Edit design','data-id="'+i+'"'):'')+ib('download','download-recipe','Export','data-type="'+type+'" data-id="'+i+'"')+ib('x','delete-recipe','Remove from library','data-type="'+type+'" data-id="'+i+'"')+'</div>').join('')
  return `<div class="board-hero"><img src="assets/art/${[4,9].includes(a.plan.style)?'hero':[5,0,6].includes(a.plan.style)?'paris':[3,2,11].includes(a.plan.style)?'kyoto':'newyork'}.webp" alt="Collection inspiration"><div><strong>${styles[a.plan.style].name}</strong>${dots(styles[a.plan.style].palette)}</div></div>
    <div class="mood-entry">${button('mood',a.record.mood?'Edit mood board':'Create mood board','layout-template','btn wine wide')}${button('scheme','Try a palette','palette','row-btn wide')}</div>
    ${section('Furniture workshop',button('workshop','Design a piece','pencil-ruler','row-btn wide')+info('Build with individual parts, try finishes and save your own collection.'))}
    ${section('Material samples',(pinned||info('Save material samples from Finishes or from a piece you’ve customized.'))+
      (samples.length?pair(button('store-palette','Save palette','bookmark','row-btn'),button('share-palette','Share','share-2','row-btn')):'')+list(lib.palettes,'palettes'),button('surface','Explore','plus','mini'))}
    ${section('Room arrangements',info('Save the furniture in this room to reuse it in another project.')+button('save-arrangement','Save arrangement','layers','row-btn wide')+list(lib.arrangements,'arrangements'))}
    ${section('My collection',list(lib.signatures,'signatures')+button('import','Import design or piece','upload','row-btn wide'))}
    ${section('Favorites','<div class="catalog-grid">'+pieces+'</div>'+(pieces?'':info('Use the heart in the catalog to pin pieces here.')),button('catalog','Browse','arrow-right','mini'))}
  `
}
export function ratings(r) {
  return [['Brief',r.requirements],['Function',r.function],['Aesthetics',r.beauty],['Budget & time',r.economy],['Client satisfaction',r.delight]].map(([name,value])=>'<div class="rating"><span>'+name+'</span><i><b style="width:'+value+'%"></b></i><strong>'+value+'</strong></div>').join('')
}
function checkDetail(done,copy){
  return '<div class="client-detail '+(done?'satisfied':'')+'">'+icon(done?'circle-check':'circle-small')+'<span>'+esc(copy)+'</span></div>'
}
function brief(a) {
  const p=a.plan,r=a.report,c=clients[p.client]
  const needs=facts(p),condition=challenge(p,r)
  const net=r.value-p.acquisition-r.cost
  const dear=p.budget&&p.mode!==2&&!p.complete?heirloom(a.g):null
  return `<div class="client"><div class="client-face">${portrait(c.id)}<div><small>${esc(c.role)}</small><h3>${esc(c.name)}</h3></div></div><p>“${esc(c.brief)}”</p></div>
    ${section('Client requests',needs.map(n=>`<button class="goal ${n.have>=n.count?'satisfied':''}" data-action="need" data-id="${n.tag}">${icon(n.have>=n.count?'circle-check':'circle-small')}${categories[n.tag]}<small>${n.have} / ${n.count}</small>${icon('chevron-right')}</button>`).join('')+info('New purchases and refinished items count. Switch on lights to count them.'))}
    ${section('Personal touch',checkDetail(r.personal===100,c.detail)+info(roles[p.rooms[0].use_id]+' · Measure center to center. Use at least one new or refinished piece.'))}
    ${dear?section('Close to their heart',checkDetail(dear.state<3,dear.state===3?'The '+dear.name+' is gone. Undo brings it back.':dear.state===2?'You restored the '+dear.name+'. They will notice.':'Keep the '+dear.name+' they love for a bigger tip.')+(dear.tip?cost('Tip',money(dear.tip)):'')):''}
    ${condition?section(esc(condition.title),checkDetail(condition.done,condition.detail)+cost('Challenge · 15% of score',esc(condition.progress))):''}
    ${section('Inspiration',`<div class="reference"><img src="assets/rooms/${p.property}.webp" alt="A furnished reference"><span>${styles[p.style].name}</span></div>${swatches(styles[p.style].palette,a.brush.color)}${button('mood','Open mood board','layout-template','row-btn wide')}`)}
    ${section('Project ledger',cost('Budget remaining',money(p.budget-r.cost))+cost('Spent',money(r.cost))+cost('Work time',r.hours+' / '+(p.days*8)+' h')+
      (p.mode===2?cost('Purchase price',money(p.acquisition))+cost('Valuation',money(r.value))+cost('Potential profit',moneyDelta(net)):
      r.fee?cost('Estimated fee',money(r.fee)):'')+info('Each workday allows eight hours. Finishing late reduces your score.')+button('report','Project report','clipboard-list','row-btn wide'))}
    ${section('Design review · '+r.score+'/100',ratings(r)+info(esc(suggestion(p,r)))+button('present',p.mode===2?'Review sale':'Present design','presentation','btn wine wide',''+(p.complete?'disabled':'')))}
    ${p.mode===2&&!p.complete?'<div class="panel-inset">'+button('withdraw','Cancel purchase','log-out','row-btn wide danger')+'</div>':''}
  `
}
function firm(a){
  const f=a.firm
  const hired=teams.filter((_,i)=>f.team&(1<<i)).length
  const level=a.status.tier
  const next=level===0?'Earn 45 reputation or expand your studio to unlock Arc and Line pieces.':level===1?'Reach 175 reputation and own a studio to unlock Grand pieces.':'All furniture tiers unlocked.'
  return `<div class="firm-hero"><small>${studioNames[f.studio]}</small><h3>${money(f.cash)}</h3>
    <div class="firm-figures"><span>${icon('star')}${f.reputation} rep</span><span>${icon('trophy')}${f.awards} awards</span><span>${icon('briefcase-business')}${f.projects} jobs</span></div></div>
    <div class="panel-inset">${pair(button('career','Jobs','briefcase-business','row-btn'),button('projects','Portfolio','images','row-btn'))}</div>
    ${section('Studio level '+(f.studio+1),info(next)+(f.studio<3?button('invest','Expand · '+money(expansionCosts[f.studio]),'building-2','btn wine wide','data-id="3" '+(f.cash<expansionCosts[f.studio]?'disabled':'')):info('Your practice has reached its largest size.')))}
    ${section('Your team · '+hired+'/'+(f.studio+1),teams.map(([name,why,price,sign],i)=>`<div class="staff-row">${icon(sign)}<div><strong>${name}</strong><small>${why}</small></div>${f.team&(1<<i)?icon('circle-check'):button('invest',money(price),'','chip','data-id="'+i+'" '+(f.cash<price||hired>=f.studio+1?'disabled':''))}</div>`).join('')+info('Team benefits apply to Career, Luxury, Commercial and House Flipper projects.'))}
    ${section('Signature furniture',cost('Registered designs',f.designs)+info('Register a selected piece for $850. Each design adds $90 to the base fee for future commissions.')+button('board','Open design board','swatch-book','row-btn wide'))}
    ${section('Recognition',cost('Flips completed',f.flips)+cost('Highest award',awards[f.trophy]||'None yet')+info('Earn a prize with a client score of 85 or a jury score of 90 on a challenge.'))}
  `
}
const rounded=n=>Math.round(n*100)/100
function settings(a){
  const p=a.prefs
  return `${section('Placement',choose('grid-step','Snap spacing',[{id:0,name:'Free movement'},{id:0.01,name:'1 cm'},{id:0.05,name:'5 cm'},{id:0.1,name:'10 cm'},{id:0.25,name:'25 cm'}],p.snap)+
    check('align','Align matching edges',p.align)+check('grid','Show floor grid',p.grid)+
    choose('units','Measurement display',[{id:'m',name:'Meters'},{id:'ft',name:'Feet and inches'}],p.units)+info('Precision input fields always use metres.'))}
    ${section('Headset comfort',choose('turn','Turning',[{id:30,name:'Snap 30°'},{id:45,name:'Snap 45°'},{id:0,name:'Smooth'}],p.turn)+
      choose('pace','Walking with the stick',[{id:0,name:'Off, teleport only'},{id:0.9,name:'Slow · 0.9 m/s'},{id:1.4,name:'Relaxed · 1.4 m/s'},{id:2,name:'Brisk · 2 m/s'},{id:2.8,name:'Fast · 2.8 m/s'}],p.pace)+check('edges','Soften the edges of the view while walking',p.edges)+
      choose('eye','Eye height in the room',[{id:0,name:'Automatic'},...Array.from({length:23},(_,i)=>({id:rounded(0.9+i*0.05),name:length(rounded(0.9+i*0.05),p)}))],p.eye)+
      range('arm','Arm reach',p.arm,1,2.5,0.25,'×')+range('reach','Pointer length',p.reach,2,30,1,' m')+
      range('xrScale','Headset menu scale',p.xrScale,0.75,1.3,0.05,'×'))}
    ${section('Picture',choose('quality','Desktop render quality',[{id:'auto',name:'Automatic'},{id:'smooth',name:'Performance'},{id:'sharp',name:'High detail'}],p.quality)+check('guide','Show control tips',p.guide))}
    ${section('Audio',check('sound','Game sound',p.sound)+
      range('music','Music',p.music,0,100,5,'%')+range('voice','Voices',p.voice,0,100,5,'%')+range('effects','Effects',p.effects,0,100,5,'%')+
      check('ambient','Ambient soundscape',p.ambient)+check('air','Headset atmosphere',p.air)+
      info('Set a level to zero to mute it. Client and studio partner captions stay on.'))}
    ${section('Data',info(a.vault.saved?'Your projects and studio are stored in this browser. Export them before clearing site data.':'Browser storage is unavailable. Export your work to keep a copy.')+button('share','Export & share','download','row-btn wide'))}
  `
}
function sunshine(a){
  return `<div class="panel-inset sky-set"><div class="sun-preview" style="--hour:${a.time/24}">${icon(a.time>18.6||a.time<6?'moon':'sun')}<strong>${clock(a.time)}</strong></div>
    ${range('time','Time of day',a.time,0,23.75,0.25,'',clock(a.time))}
    <div class="time-chips">${[[7.5,'Morning','sunrise'],[12,'Midday','sun'],[17.4,'Golden hour','sunset'],[21,'Night','moon']].map(([h,name,sign])=>button('time',name,sign,'row-btn','data-hour="'+h+'"')).join('')}</div>
    ${info('Select a lamp in the room to adjust its brightness and color temperature.')}
    ${button('need','Browse lighting','lamp','btn dark wide','data-id="3"')}</div>`
}

export function panel(a){
  const panels={scheme:['Try a palette',schemePanel],opening:['Edit opening',openingPanel],spacing:['Spacing & alignment',spacingPanel],fitted:['Fitted furniture',fitted],catalog:['Furnish',catalog],inspect:['Edit piece',inspect],surface:['Finishes',surface],build:['Build',build],board:['Design board',board],brief:['Client brief',brief],firm:['Your studio',firm],menu:['Studio menu',menuList],settings:['Settings',settings],sun:['Daylight',sunshine]}
  if(!panels[a.tab])return ''
  const [label,render]=panels[a.tab]
  return '<aside class="panel '+a.tab+'"><div class="panel-head">'+(a.tab==='scheme'?ib('arrow-left','board','Back to design board'):a.tab==='spacing'?ib('arrow-left','inspect','Back to piece'):a.tab==='inspect'?ib('arrow-left','catalog','Back to catalog'):['fitted','opening'].includes(a.tab)?ib('arrow-left','build','Back to Build'):'')+'<h2>'+label+'</h2>'+ib('x','close','Close panel')+'</div><div class="panel-scroll" data-scroll>'+render(a)+'</div></aside>'
}

const stoneOptions=id=>Array.from(new Set([...topChoices,id])).map(n=>({id:n,name:finishes[n-1]}))
function fitted(a){
  const r=a.run,q=prepareRun(a),kitchen=!r.kind
  const span=wallSize(a.r,r.side)
  const options=Array.from({length:12},(_,i)=>({id:i+1,name:(i+1)+' '+(i?'bays':'bay')}))
  const bays=Array.from({length:r.count},(_,i)=>{
    const id=kitchen?[20,23,24,26,25][r.slots[i]]:[0,9,52,51,50,62][r.kind]
    const label=kitchen?appliances[r.slots[i]]:runs[r.kind]
    return '<button data-action="bay" data-id="'+i+'" title="Bay '+(i+1)+' · '+label+'" aria-label="Bay '+(i+1)+' · '+label+'" aria-pressed="'+(i===r.index)+'">'+photo(sku(id,r.style))+'<small>'+(i+1)+'</small></button>'
  }).join('')
  const wall=pair(choose('run-kind','Type',runs,r.kind),choose('run-side','Wall',walls.slice(0,4),r.side))
  const fit=pair(number('run-width','Total width',r.width,0.4,Math.min(16,+(span-0.02).toFixed(3))),choose('run-count','Modules',options,r.count))+
    pair(number('run-offset','Center offset',r.offset,-9,9),kitchen?button('run-find','Find space','search','row-btn fit-find'):number('run-height','Height',r.height,r.kind===4?0.97:0.65,+a.r.h.toFixed(3)))+(kitchen?'':button('run-find','Find space','search','row-btn wide'))
  const details=q.shown?cost('Each bay',length(q.cell,a.prefs))+cost('Left / right space',length(q.left,a.prefs)+' / '+length(q.right,a.prefs)):''
  const warning=q.status?'<p class="fit-warn" role="status">'+esc(q.message)+'</p>':''
  const summary=q.shown?q.pieces+' parts'+(a.priced?' · '+q.hours+' h · '+money(q.cost):''):'Preview unavailable'
  const tileOptions=[{id:0,name:'None'},...[16,35,46,36,37,15,7,27,34,38,8,33].map(id=>({id,name:finishes[id-1]}))]
  return '<div class="fit-summary">'+warning+'<div><strong>'+summary+'</strong>'+button('run-install','Install','check','btn wine',q.status?'disabled':'')+'</div></div>'+
    section('Wall · '+length(span,a.prefs),wall+fit+details,button('run-see','Face wall','box','mini'))+
    (kitchen?section('Choose a bay','<div class="bay-list">'+bays+'</div>'+choose('run-slot','Bay '+(r.index+1),appliances,r.slots[r.index])+check('run-uppers','Add upper cabinets and hood',r.uppers)):'')+
    section('Finishes',choose('run-style','Collection',styles,r.style)+
      choose('run-finish','Cabinet finish',finishes,r.finish)+
      (kitchen?pair(choose('run-stone','Countertop',stoneOptions(r.stone),r.stone),choose('run-tile','Backsplash',tileOptions,r.tile)):'')+
      '<div class="tones">'+tone('run-paint','Case',r.paint)+tone('run-hardware','Hardware',r.hardware)+'</div>'+
      (kitchen?'<div class="tones">'+tone('run-mineral','Counter',r.mineral)+(r.tile?tone('run-glaze','Tile',r.glaze):'')+'</div>':''))+
    section('Installation',check('run-linked','Link the finished pieces',r.linked)+info('Offsets run from left to right as you face the wall. The preview stays separate until you install. Undo removes the entire run.'))
}

function openingPanel(a){
  const q=a.frame,trial=prepareOpening(a)
  const dims=limits(q)
  const num=(k,name)=>number('frame-'+k,name,q[k],+dims[k][0].toFixed(4),+dims[k][1].toFixed(4),.01)
  const warn=trial.message?'<p class="fit-warn" role="status">'+esc(trial.message)+'</p>':''
  const detail=trial.shown?trial.area.toFixed(2)+' m² net'+(a.priced?' · '+trial.hours+' h · '+moneyDelta(trial.cost):''):'Check the opening'
  return '<div class="fit-summary">'+warn+'<div><strong>'+detail+'</strong>'+button('frame-install','Apply','check','btn wine',trial.status?'disabled':'')+'</div></div>'+
    section('Inside elevation',elevation(q)+
      pair(choose('frame-side','Wall',walls.slice(0,4),q.side),choose('frame-profile','Opening',openings,q.profile))+
      info(q.shared?'Dimensions are in metres. The other room will get a matching opening.':'Dimensions are in metres. This wall faces outside.'),button('frame-see','Face wall','eye','mini'))+
    (adjustable(q)?section('Frame',pair(num('span','Clear width'),num('offset','Center offset'))+
      (glazed(q)?pair(num('sill','Sill height'),num('head','Top height')):num('head','Top height'))+
      info('A positive offset moves the opening to the right as you face the wall. Leave at least 12 cm for the frame on each side and at the top.'),
      button('frame-reset','Automatic','rotate-ccw','mini')):'')+
    section('Installation',info('Apply once to commit this preview. Finish costs use the net wall area. Undo restores both rooms.'))
}

function schemePanel(a){
  const q=a.scheme,result=tryScheme(a),items=schemeSamples(a)
  const chip=q.samples[q.selected]
  const slot=items.findIndex(c=>c.color===chip.color&&c.finish===chip.finish)
  const costText=a.priced?moneyDelta(result.cost)+' · '+result.hours+' h':result.pieces+' pieces · '+result.surfaces+' surfaces'
  const preview=result.status===0||result.status===4
  const why=result.status?'<div role="status" class="fit-warn">'+esc(result.message)+'</div>':''
  return '<div class="fit-summary">'+why+
    '<div><strong>'+(preview?costText:'No changes')+'</strong>'+button('scheme-apply','Apply','check','btn wine',!result.shown||result.status?'disabled':'')+'</div></div>'+
    section('Design direction',choose('scheme-source','Palette',sources(a),q.source)+
      '<div class="color-roles">'+q.samples.map((sample,i)=>'<button data-action="scheme-slot" data-id="'+i+'" aria-pressed="'+(q.selected===i)+'" aria-label="'+channels[i]+'" title="'+channels[i]+' · '+finishes[sample.finish]+'"><i class="mat-'+sample.finish+'" style="--c:'+color(sample.color)+'"></i></button>').join('')+'</div>'+
      info('Select a color above to adjust it or choose a saved sample.'),button('scheme-show',q.show?'See original':'See preview',q.show?'eye':'eye-off','mini'))+
    section(channels[q.selected],tone('scheme-color','Custom color',chip.color)+choose('scheme-sample','Saved samples',items,slot)+
      (q.materials?choose('scheme-finish','Material',finishes,chip.finish):'')+
      check('scheme-materials','Change materials as well as colors',q.materials)+button('save-scheme','Save palette','bookmark','row-btn wide'))+
    section('Apply to',pair(choose('scheme-whole','Scope',['This room','Whole property'],+q.whole),choose('scheme-feature','Accent wall',['None',...walls.slice(0,4)],q.feature))+
      '<div class="role-groups">'+groups.map((label,i)=>check('scheme-group-'+i,label,!!(q.mask&(1<<i)))).join('')+'</div>'+
      (preview?info(result.pieces+' pieces and '+result.surfaces+' surfaces in '+result.rooms+(result.rooms===1?' room':' rooms')+'. '+(result.locked?result.locked+' locked pieces skipped. ':'')+'Undo restores the entire change.'):'')+
      info('Art, plants, appliances and bathroom fixtures keep their finishes. The accent color doubles as cabinet paint.'))
}
