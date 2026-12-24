import { modes, properties, clients } from '../../content/world.mjs'
import { styles, categories, roles } from '../../content/catalog.mjs'
import { daily, newSeed, dateLabel, documentFor } from './storage.js'
import { $, $$, icon, ib, escape, money, moneyDelta, modal, closeModal, confirmAction, options, dots, saveJSON } from './ui.js'
import { propertiesFor, canStart, briefFor, awards } from './workspace.js'
import { Studio } from './studio.js'
import { Experience } from '../../host/core.js'
import { ratings } from './panels.js'
import { challenge as challengeFor,portrait,suggestion } from './advice.js'
import { floorPreview } from './plan.js'
import { reveal, exportPortfolio } from './photography.js'

export function askName(title,preset,onSave,yes='Save',extra=''){
  const body='<form><h2 id="dialog-heading">'+escape(title)+'</h2>'+extra+'<input class="title-input" name="name" required maxlength="72" value="'+escape(preset)+'" aria-label="Name" autocomplete="off"><div class="actions"><button class="btn secondary" type="button" data-close>Cancel</button><button class="btn wine" type="submit">'+icon('check')+escape(yes)+'</button></div></form>'
  const el=modal(body,'confirm')
  const input=$('.title-input',el)
  input.select()
  $('form',el).onsubmit=e=>{
    e.preventDefault()
    const value=input.value.trim()
    if(!value)return
    closeModal()
    onSave(value.slice(0,72))
  }
}
export function newProject(a,choice=0){
  let showPlan=false
  const dailyPlan=daily()
  let mode=modes[choice]??modes[0]
  const preview=new Studio(Experience.of(a.g.x.module))
  let source,property,style,seed,variant,use
  const shell=modal('<div class="project-builder"><div class="mode-nav"><div class="kicker">Interior Designer VR</div><h2 id="dialog-heading">New project</h2><div class="mode-options">'+modes.map(m=>'<button data-mode="'+m.id+'">'+icon(m.icon)+'<span>'+m.name+'</span>'+icon('chevron-right')+'</button>').join('')+'</div></div><div id="proposal"></div></div>','start-modal',()=>preview.free())
  const target=$('#proposal',shell)
  function setMode(next){
    mode=modes[next]
    a.modeChoice=mode.id
    source=mode.id===8?[properties[dailyPlan.property]]:propertiesFor(mode.id)
    property=mode.id===2?properties[14]:[1,3,9,10].includes(mode.id)?properties[5]:source.find(p=>!canStart(mode.id,p,a.firm))||source[0]
    use=99
    style=mode.id===8?dailyPlan.style:property.style
    variant=mode.id===5?2:[1,9,10].includes(mode.id)?1:0
    seed=mode.id===8?dailyPlan.seed:briefFor(mode.id)?newSeed():0
    for(const b of $$('button[data-mode]',shell))b.setAttribute('aria-pressed',Number(b.dataset.mode)===mode.id)
    render()
    target.scrollTop=0
  }
  function render(){
    const m=mode.id
    const challenge=m===8
    const reasons=canStart(m,property,a.firm)
    preview.write({...a.firm,cash:100000000,reputation:10000,studio:3},2)
    preview.command('begin',m,property.id,seed,style,variant,use)
    const plan=preview.read()
    const c=clients[plan.client],condition=challengeFor(plan,preview.read(3))
    const first=plan.rooms[0]
    const best=a.library.best[dailyPlan.seed]
    const homes=source.map(p=>({id:p.id,name:p.name+' · '+p.type+(canStart(m,p,a.firm)?' (locked)':'')}))
    const picker=(key,label,list,value)=>'<label class="field"><span>'+label+'</span><select data-choose="'+key+'">'+options(list,value)+'</select></label>'
    let summary
    if(briefFor(m)){
      summary='<div class="offer"><div class="client-face">'+portrait(c.id)+'<div><strong>'+escape(c.name)+'</strong><small>'+escape(c.title)+'</small></div></div><div><strong>'+money(plan.budget)+'</strong><small>'+plan.days+' workdays</small></div></div>'+
        '<p class="proposal-quote">“'+escape(c.brief)+'”</p>'+(condition?'<p class="daily-condition"><b>'+escape(condition.title)+'</b> · '+escape(condition.detail)+'</p>':'')+'<div class="mini-goals">'+plan.needs.map(q=>'<span>'+q.count+' × '+categories[q.tag]+'</span>').join('')+'</div>'
    }else{
      summary='<div class="offer"><div><strong>'+roles[first.use_id]+'</strong><small>'+first.w.toFixed(1)+' × '+first.d.toFixed(1)+' m · '+plan.rooms.length+' room'+(plan.rooms.length===1?'':'s')+'</small></div>'+dots(styles[style].palette)+'</div>'
    }
    const deposit=Math.floor(plan.acquisition/8)
    const receipt=m===2?'<div class="flip-buy"><span>Purchase '+money(plan.acquisition)+'</span><span>Deposit '+money(deposit)+'</span><span>Cash '+money(a.firm.cash)+'</span></div>':''
    const label=m===2?'Purchase for '+money(deposit)+' down':m===8?'Start daily brief':m===10?'Enter showcase':briefFor(m)?'Accept brief':m===5?'Start building':'Open project'
    const header=showPlan?'<div class="proposal-plan">'+floorPreview(plan,property.name,a.prefs)+'</div>':'<div class="offer-image"><img src="assets/rooms/'+property.id+'.webp" alt="'+escape(property.type)+' inspiration"><div><small>'+escape(property.place)+'</small><h3>'+property.name+'</h3></div><span>Design inspiration</span></div>'
    target.innerHTML='<div class="offer-visual">'+header+'<button class="plan-toggle" data-proposal-plan aria-pressed="'+showPlan+'">'+icon(showPlan?'images':'layout-dashboard')+(showPlan?'Inspiration':'Floor plan')+'</button></div>'+
      '<div class="proposal-body"><div class="proposal-title">'+icon(mode.icon)+'<h3>'+mode.name+'</h3></div><p>'+escape(mode.description)+'</p>'+
      (challenge?'<div class="daily-date">'+dateLabel(Date.now())+' · '+styles[style].name+(best!=null?' · Best '+best+'/100':'')+'</div>':
       '<div class="options-grid">'+picker('home',m===5?'Site':'Property',homes,property.id)+picker('style','Design direction',styles,style)+
       ([1,5,6,9].includes(m)?picker('use','First room',[{id:99,name:'Property default'},...roles.map((name,id)=>({name,id}))],use):'')+
       ([1,9].includes(m)?picker('variant','Starting point',['Needs work','Furnished','Empty'],variant):'')+'</div>')+
      summary+receipt+(reasons?'<div class="restriction">'+icon('lock')+reasons+'</div>':'')+
      '<div class="proposal-actions">'+(!challenge?'<button class="btn secondary" data-roll title="Generate a new floor plan and brief">'+icon('shuffle')+'Shuffle</button>':'')+
      '<button class="btn wine" data-accept '+(reasons?'disabled':'')+'>'+label+icon('arrow-right')+'</button></div></div>'
  }
  shell.addEventListener('click',async e=>{
    const b=e.target.closest('button')
    if(!b||!shell.contains(b))return
    if(b.hasAttribute('data-mode'))return setMode(+b.dataset.mode)
    if(b.hasAttribute('data-proposal-plan')){showPlan=!showPlan;render();return}
    if(b.hasAttribute('data-roll')){showPlan=true;seed=newSeed();style=Math.floor(Math.random()*styles.length);render();return}
    if(b.hasAttribute('data-accept')){
      closeModal()
      if(mode.id===8)await a.openDaily()
      else if(await a.start({mode:mode.id,property:property.id,style,variant,seed,use})&&mode.id===10)a.controls.tourStart()
    }
  },{signal:signalFor(shell)})
  shell.onchange=e=>{
    const v=Number(e.target.value)
    switch(e.target.dataset.choose){
      case 'home':property=properties[v];style=property.style;use=99;break
      case 'style':style=v;break
      case 'variant':variant=v;break
      case 'use':use=v;break
      default:return
    }
    render()
  }
  setMode(mode.id)
  if(matchMedia('(max-width:760px)').matches)$('[data-mode][aria-pressed=true]',shell)?.scrollIntoView({block:'nearest',inline:'center'})
}
function signalFor(el){return el.session.signal}

export function projects(a,filter='all') {
  const records=a.vault.list()
  const inProgress=records.filter(r=>!r.plan.complete)
  const shown=filter==='all'?records:filter==='working'?inProgress:records.filter(r=>r.plan.complete&&!r.cancelled)
  function card(r){
    const p=r.plan
    const hasDebt=p.mode===2&&!p.complete
    const index=records.indexOf(r)
    const stamp=r.cancelled?'Cancelled':r.settlement?'Completed · '+r.settlement.score+'/100':p.mode===10?'Showcase':p.complete?'Completed':'In progress'
    return '<article class="project-card'+(r.id===a.record.id?' current':'')+'" data-record="'+index+'"><button data-open>'+
      '<div class="project-art"><img loading="lazy" alt="" src="'+(r.cover||'assets/rooms/'+p.property+'.webp')+'"><em>'+stamp+'</em></div>'+
      '<div class="project-caption"><strong>'+escape(r.name)+'</strong><small>'+modes[p.mode].name+' · '+dateLabel(r.updated)+'</small></div></button>'+
      '<div class="record-actions">'+ib('pencil','rename','Rename')+ib('copy','duplicate','Remix in Creative')+ib('download','json','Download layout')+
      ((r.id!==a.record.id&&!hasDebt)?ib('trash-2','delete','Delete project'):'')+'</div></article>'
  }
  const title='<div class="library-head"><div><div class="kicker">Saved on this device</div><h2 id="dialog-heading">Projects &amp; portfolio</h2></div><div class="actions"><button class="btn secondary" data-export>'+icon('file-text')+'Portfolio</button><button class="btn wine" data-add>'+icon('plus')+'New project</button></div></div>'
  const tabs='<div class="lib-tabs">'+[['all','All projects'],['working','In progress'],['done','Completed']].map(([k,label])=>'<button data-filter="'+k+'" aria-pressed="'+(filter===k)+'">'+label+'</button>').join('')+'</div>'
  const shell=modal(title+tabs+'<div class="project-grid">'+(shown.map(card).join('')||'<p>No projects to show yet.</p>')+'</div><p class="fine-print">Projects save in this browser. Download a layout to keep an independent copy. A property with an active purchase must be sold or cancelled before deletion.</p>','library')
  shell.addEventListener('click',async e=>{
    const b=e.target.closest('button')
    if(!b)return
    const r=records[Number(b.closest('[data-record]')?.dataset.record)]
    if(b.dataset.filter)return projects(a,b.dataset.filter)
    if(b.hasAttribute('data-add'))return newProject(a,a.modeChoice)
    if(b.hasAttribute('data-export'))return exportPortfolio(a)
    if(!r)return
    if(b.hasAttribute('data-open')){
      closeModal()
      if(r.id!==a.record.id)await a.start({},r)
      if(r.settlement)reveal(a,true)
      return
    }
    switch(b.dataset.action){
      case 'rename':return askName('Rename project',r.name,name=>{
        r.name=name
        r.updated=Date.now()
        a.vault.save(r,a.firm);a.save(false)
        a.draw()
        projects(a,filter)
      })
      case 'duplicate':closeModal();return a.start({remix:r.plan,name:r.name+' · Remix'})
      case 'json':return saveJSON(documentFor('plan',r.name,r.plan),r.name)
      case 'delete':return confirmAction({title:'Delete this project?',yes:'Delete',danger:true,copy:'Remove “'+r.name+'” from this browser. Saved photos stay in your gallery.',action:()=>{a.vault.save(null,a.firm,r.id);projects(a,filter)}})
    }
  },{signal:signalFor(shell)})
}

export function present(a){
  if(!a.priced||!a.editable)return
  const p=a.plan,c=clients[p.client],r=a.report
  if(!p.changes)return a.alert('Make a change before presenting the design.','error')
  const flip=p.mode===2
  const net=r.value-p.acquisition-r.cost
  const line=(label,value)=>'<div class="cost"><span>'+label+'</span><strong>'+value+'</strong></div>'
  const summary=flip?line('Sale price',money(r.value))+line('Net after purchase and work',moneyDelta(net)):
    line('Project spend',money(r.cost)+' of '+money(p.budget))+(r.fee?line('Design fee',money(r.fee)):'')
  const shell=modal('<div class="kicker">'+escape(c.title)+'</div><h2 id="dialog-heading">'+(flip?'Close the sale?':'Present to '+escape(c.name)+'?')+'</h2>'+
    '<p>Your design will be saved in your portfolio. You can explore the result or edit a copy in Creative.</p><div class="summary-score"><strong>'+r.score+'<small>/100</small></strong><div>'+ratings(r)+'</div></div>'+summary+
    '<p class="review-tip">'+escape(suggestion(p,r))+'</p>'+
    (r.rep?line('Reputation','+'+r.rep):'')+(r.award?line('Award',awards[r.award]):'')+
    '<div class="actions"><button class="btn secondary" data-close>Keep editing</button><button class="btn wine" data-present>'+icon('presentation')+(flip?'Sell home':'Present')+'</button></div>','confirm review')
  $('[data-present]',shell).onclick=async ()=>{
    closeModal()
    if(a.portfolio())await reveal(a,true)
  }
}

export function help(a) {
  const sections=[
    ['mouse','Look around',[['Drag empty space','Look or orbit'],['Drag a piece','Move it'],['Right drag','Look over furniture'],['WASD or touch stick','Walk or pan'],['Click the floor','Move there'],['Wheel or pinch','Zoom'],['Shift + drag','Pan a model'],['1 · 2 · 3 · 4','Walk · Room · House · Plan']]],
    ['pencil-ruler','Design',[['F','Furnish'],['R or Shift R','Rotate by 15°'],['Shift + arrow','Nudge a piece'],['G','Toggle grid snapping'],['M','Measure between two points'],['Ctrl / ⌘ D','Duplicate'],['Delete','Remove'],['Ctrl / ⌘ Z','Undo · Shift to redo']]],
    ['headset','Headset',[['Left stick','Walk. Click it to hurry'],['Right stick','Turn'],['Swing both arms','Walk with bare hands'],['Point at the floor','Teleport'],['Trigger or pinch','Take, carry, switch or use a tool'],['Turn your wrist','Rotate what you carry'],['Two hands','Resize a grabbed piece'],['Tray in front of you','Tools, catalogue, dollhouse, tablet'],['B or Y','Put the tray away or bring it back'],['X','Life size or dollhouse'],['A','Undo']]],
    ['camera','Review',[['B','Before and after'],['P','Photo studio'],['C','Recenter camera'],['Esc','Close or cancel'],['H','Open this guide'],['Ctrl / ⌘ S','Save now']]]
  ]
  const el=modal('<div class="kicker">Controls</div><h2 id="dialog-heading">Inside the studio</h2><div class="help-grid">'+sections.map(([iconName,name,rows])=>'<section><h3>'+icon(iconName)+name+'</h3>'+rows.map(([key,why])=>'<div><strong>'+key+'</strong><span>'+why+'</span></div>').join('')+'</section>').join('')+'</div><p class="fine-print">Use Settings for reach, seated height, comfort, measurement units and audio. The room selector works from any seat.</p>','help-modal')
}
