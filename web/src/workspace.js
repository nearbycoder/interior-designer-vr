import { properties, modes } from '../../content/world.mjs'
import { styles, families, unpack } from '../../content/catalog.mjs'
import { messages } from './studio.js'
import { daily, documentFor, localId } from './storage.js'
import { clamp } from './camera.js'
import { Sound } from './sound.js'
import { audioPrefs, briefLine, editSound } from './recordings.js'
import { packLayout } from './models.js'
import { toast, productName, money } from './ui.js'

export const SURFACE=16000000
export const walls=['North wall','East wall','South wall','West wall','Floor','Ceiling','All walls']
export const openings=['Solid wall','Doorway','Full glazing','Open span','Archway','Window']
export const trims=['Plain','Base & crown','Panel molding','Walnut trim']
export const viewNames={walk:'Walk',room:'Room',house:'House',plan:'Plan'}
export const viewIcons={walk:'person-standing',room:'box',house:'house',plan:'layout-dashboard'}
export const angle=a=>Math.round((((a+180)%360+360)%360-180)*100)/100
export const awards=['','The Marquetry Prize','Gilded Arch Award','Jury’s Pick']
export const teams=[
  ['Designer','Cut project hours by 25%.',3700,'pencil-ruler'],
  ['Contractor','Save 10% on project costs.',4800,'hard-hat'],
  ['Stylist','Add up to 8 points for aesthetics.',6200,'palette']
]
export const studioNames=['Independent','Design office','Atelier','Design house']
export const expansionCosts=[6500,15000,28000]
export const bool=v=>v?'true':'false'
export const clock=h=>String(Math.floor(h)%24).padStart(2,'0')+':'+String(Math.floor(h*60+0.0001)%60).padStart(2,'0')
export const typeOf=v=>families[Math.floor(v.sku/64)]
export const hasCost=p=>p.budget>0
export function length(m,prefs){
  if(prefs.units==='ft'){
    const inches=Math.round(Math.abs(m)*39.37007874)
    return (m<0?"−":"")+Math.floor(inches/12)+'′ '+inches%12+'″'
  }
  return m.toFixed(2)+' m'
}
export const finishNames=['Natural','Light','Deep','Metal']
export function propertiesFor(mode) {
  return properties.filter(p=>mode===3?p.value>=1500000:mode===7?p.commercial:mode===2?!p.commercial:true)
}
export function canStart(mode,p,f){
  if(mode===0){
    if(p.value>1000000&&(f.reputation<175||!f.studio))return '175 reputation and a studio required'
    if(p.value>200000&&f.reputation<45)return '45 reputation required'
  }
  if(mode===2&&f.cash<Math.floor(Math.floor(p.value*0.72)/8))return 'More studio cash needed'
  return ''
}
export function facts(plan){
  return plan.needs.map(q=>({...q,have:plan.pieces.filter(v=>!v.original&&typeOf(v).tag===q.tag&&(q.tag!==3||v.power>0)).length}))
}
export const briefFor=mode=>![1,5,9,10].includes(mode)
export function labelFor(doc){
  const p=doc.plan
  return doc.name||properties[p.property].name
}

export class Workspace {
  constructor(g,scene,vault){
    Object.assign(this,{g,scene,vault})
    this.prefs=vault.prefs
    this.library=vault.library
    this.sound=new Sound(this.prefs)
    this.record=null
    this.recipes=[]
    this.firm=g.read(2)
    if(vault.firm&&g.write(vault.firm,2)===0)this.firm=g.read(2)
    this.draw=()=>{}
    this.alert=(message,style='info')=>toast(message,style)
    this.tab=''
    this.filter={style:4,form:0,category:0,query:'',stars:false}
    this.brush={color:0xd7ba97,finish:0,trim:1}
    this.wall=0
    this.view='walk'
    this.tool='select'
    this.linkOrigin=0
    this.marked=[]
    this.samples=[]
    this.preview=false
    this.modeChoice=0
    this.active=false
    this.xr=null
    this.xrBusy=false
    this.showHelp=!!this.prefs.guide
    this.libraryChanged=false
    this.vault.failed=error=>this.alert(error?.name==='SaveConflict'?
      'Another tab saved first. Your edits are kept as a Creative copy. Reload before continuing your career.':
      'Couldn’t write to storage. Export this design to keep a copy.','error')
  }
  get r(){return this.plan.rooms[this.status.room]}
  get property(){return properties[this.plan.property]}
  get editable(){return !this.status.before&&!this.plan.complete&&this.plan.mode!==10}
  get priced(){return hasCost(this.plan)}
  get quiet(){return this.plan.mode===9}
  get report(){return this.record?.settlement||this.assessment}
  get scope(){return this.status.before?this.record.start:this.plan}
  get selected(){return this.plan.pieces.find(p=>p.id===this.status.selected)}
  get name(){return this.record.name}
  get viewRoom(){return this.scope.rooms[Math.min(this.scope.rooms.length-1,this.status.room)]}
  get mode(){return modes[this.plan.mode]}
  get time(){return this.scene.time}
  get camera(){return this.scene.camera}
  get brushQuote(){
    const {g,wall,brush:b}=this
    if(g.command('quote',wall,b.color,b.finish,b.trim))return {cost:0,area:0,changed:false,hours:0}
    const [cost,area,changed,hours]=g.args
    return {cost,area,changed:!!changed,hours}
  }
  freshRecord(name) {
    const plan=this.g.read()
    const taken=this.vault.list().map(p=>p.name)
    const title=name||properties[plan.property].name
    let next=title,i=2
    while(taken.includes(next))next=title+' · '+i++
    this.record={id:localId(),name:next,updated:Date.now(),created:Date.now(),plan,start:this.g.read(1),time:15.5,room:0}
    this.scene.time=15.5
    this.read()
  }
  read(){
    this.status=this.g.status()
    this.plan=this.g.read()
    this.firm=this.g.read(2)
    this.assessment=this.g.read(3)
    if(this.record)this.record.plan=this.plan
  }
  save(changed=true) {
    if(!this.record)return
    if(changed)this.record.updated=Date.now()
    if(changed&&!this.record.settlement)this.requestCover?.()
    this.record.time=this.scene.time
    this.record.room=this.status.room
    this.record.plan=this.plan
    return this.vault.save(this.record,this.firm,null,changed)
  }
  savePrefs(){return this.vault.save(null,this.firm)}
  async start(options={},record){
    const {g}=this
    const {mode=1,property=5,style=properties[property]?.style??4,variant=1,seed=0,use=99,name}=options
    if(record){
      if(g.write({plan:record.plan,start:record.start},5)!==0)return this.fail(8)
      this.record=record
      this.scene.time=record.time??15.5
      g.command('room',clamp(record.room||0,0,record.plan.rooms.length-1))
      this.read()
    }else if(options.concept){
      const {width,depth,height,role,anchor}=options.concept
      const result=g.command('xr',17,width,depth,height,role,anchor)
      if(result)return this.fail(result)
      this.freshRecord(name||'My room')
    }else if(options.lesson){
      g.command('lesson',1)
      this.freshRecord(name)
      this.scene.time=11
    }else if(options.remix){
      if(g.write(options.remix,3)!==0)return this.fail(8)
      this.freshRecord(name)
    }else{
      const status=g.command('begin',mode,property,seed,style,variant,use)
      if(status)return this.fail(status)
      this.freshRecord(name)
    }
    this.sound.begin(this.record.id)
    this.scene.viewKey=''
    this.scene.grid=this.prefs.grid
    this.scene.guides=true
    this.elevation=-1
    this.floorLayer=0
    this.cutDepth=1
    this.pan=null
    this.runPreview=null
    this.wallPreview=null
    this.schemePreview=null
    this.tab=this.priced&&!record?'brief':''
    this.linkOrigin=0
    this.marked=[]
    this.tool='select'
    this.wall=0
    this.brush={...this.r.sides[0]}
    this.filter={style:this.plan.style,form:0,category:0,query:'',stars:false}
    this.showHelp=this.prefs.guide&&!this.priced&&!record
    if(!record&&(!this.xr||this.xr.ar))this.sound.say(briefLine(this.plan))
    this.scene.renderer.reflections.enabled=this.prefs.quality==='sharp'||this.prefs.quality==='auto'&&!/Mobile|Android/i.test(navigator.userAgent)
    this.save(!record)
    if(this.xr){
      g.command('xr',1)
      this.xr.projectChanged?.(!!options.concept,!record)
    }else{
      this.measure=null
      this.controls?.reset()
      this.resize()
      this.setView(this.plan.mode===5?'room':'walk',false)
      this.draw()
    }
    const id=this.record.id
    await this.scene.sky(this.plan.property)
    if(this.record.id!==id)return true
    // The reflection cube must see the new exterior as well.
    this.scene.viewKey=''
    if(!this.xr)this.draw()
    return true
  }
  async openDaily(){
    const data=daily()
    const previous=this.vault.list().find(r=>r.plan.mode===8&&r.plan.seed===data.seed&&!r.plan.complete)
    return this.start({...data,name:'Daily · '+properties[data.property].name},previous)
  }
  fail(code){
    this.alert(messages[code]||String(code),'error')
    return false
  }
  op(op,...args){
    const status=this.g.command(op,...args)
    if(status)return this.fail(status)
    this.sync(op)
    return true
  }
  sync(op,spatial=false){
    const previousRoom=this.status?.room
    const previous=this.assessment
    const keepRoller=this.tool==='paint'&&op==='room'
    this.read()
    const edit=!['select','room','before','walk','teleport'].includes(op)
    if(edit){
      // A physical drop, roller pass or hammer blow already sounded at its
      // actual position. Commands from the tablet still need feedback.
      if(op==='present')this.sound.stopSpeech()
      if(!spatial)this.sound.play(editSound(op,this.prefs,this.quiet))
      this.save()
      this.xr?.visits?.edited()
      this.sound.progress(this.plan,previous,this.assessment,op)
    }
    if(op==='room'){
      if(this.view==='plan'&&this.elevation>=0)this.pan=null
      if(!keepRoller){
        this.tab=['inspect','spacing','surface','opening','fitted'].includes(this.tab)?'':this.tab
        this.wall=this.view==='plan'&&this.elevation>=0?this.elevation:0
        this.brush={...this.r.sides[this.wall]}
      }
      this.save(false)
      if(this.xr)this.g.command('xr',1)
    }
    if(op==='before'){
      this.sound.stopSpeech()
      this.tab=''
      this.tool='select'
      this.scene.guides=!this.status.before
      this.scene.grid=!this.status.before&&this.prefs.grid
    }
    if(['undo','redo','before'].includes(op)&&this.tab==='opening')this.tab='build'
    if(!this.selected&&['inspect','spacing'].includes(this.tab))this.tab=''
    if((op==='buy'||op==='copy'||op==='arrange')&&this.selected)this.tab='inspect'
    if(this.status.room!==previousRoom||['room','demolish','extend','resize'].includes(op)){
      if(!this.xr&&!['walk','teleport'].includes(op))this.setView(this.view,false)
      this.measure=null
      if(keepRoller)this.tool='paint'
    }
    if(['undo','redo'].includes(op)&&['room','house'].includes(this.view))this.setView(this.view,false)
    this.draw()
  }
  setView(mode,draw=true){
    this.view=mode
    this.tool='select'
    this.measure=null
    this.scene.viewKey=''
    const camera=this.camera
    if(mode==='walk'){
      camera.room(this.viewRoom,this.g,this.status.before)
    }else if(mode!=='plan')camera.model(mode==='house'?this.scope.rooms:[this.viewRoom],mode==='house')
    if(draw)this.draw()
  }
  setTool(tool){
    this.tool=tool
    this.measure=null
    if(tool==='measure'){this.tab='';this.showHelp=false}
    if(tool==='paint'||tool==='eyedropper')this.tab='surface'
    this.draw()
  }
  pick(id,inspect=true){
    if(this.status.before)return
    if(this.linkOrigin&&id>0&&id!==this.linkOrigin) {
      const from=this.linkOrigin
      this.linkOrigin=0
      this.g.command('select',from)
      if(this.op('link',id))this.alert('Pieces linked. Move either piece to move the group.','ok')
      return
    }
    if(!id)this.linkOrigin=0
    if(this.g.command('select',id))return
    this.status=this.g.status()
    if(id&&inspect){
      this.showHelp=false
      this.tab='inspect'
      this.sound.play('select')
    }else if(!id&&['inspect','spacing'].includes(this.tab))this.tab=''
    this.draw()
  }
  sampleAt(id){
    if(!id||this.g.command('eyedropper',id,this.brush.trim)){
      this.alert('Choose a wall, floor or piece to sample.')
      return
    }
    const [color,finish,trim]=this.g.args
    this.brush={...this.brush,color,finish,trim}
    this.sound.play('select')
    this.setTool('select')
    this.alert('Finish sampled. Apply it or choose the roller.','ok')
  }
  inspectSurface(id) {
    const room=Math.floor((id-SURFACE)/8)
    const face=(id-SURFACE)%8
    if(room>=this.plan.rooms.length||face>5||!this.editable)return
    if(room!==this.status.room)this.op('room',room)
    if(this.tool==='paint'){
      this.wall=face
      this.applyBrush()
    }else{
      this.pick(0)
      this.wall=face
      this.brush={...this.r.sides[face]}
      this.tab='surface'
      this.showHelp=false
      this.draw()
    }
  }
  applyBrush(){
    const b=this.brush,q=this.brushQuote
    if(!q.changed)return this.alert(q.area?'This finish is already in place.':'Choose a wall with a solid section.')
    const excess=this.report.cost+q.cost-this.plan.budget
    if(this.priced&&excess>0)return this.alert(money(excess)+' over budget. Try a less costly finish.','error')
    if(this.op('paint',this.wall,b.color,b.finish,b.trim))this.alert(walls[this.wall]+' refinished','ok')
  }
  setTab(tab){
    this.showHelp=false
    this.tool='select'
    this.linkOrigin=0
    this.measure=null
    this.tab=tab===this.tab?'':tab
    if(this.tab==='surface')this.brush={...this.r.sides[Math.min(this.wall,5)]}
    this.draw()
  }
  move(changes={},op='move',snap=false){
    const v=this.selected
    if(!v)return false
    const p={...v,...changes}
    const args=[p.x,p.z,angle(p.angle),snap?this.prefs.snap:0,snap?+this.prefs.align:0,p.w,p.h,p.d,changes.y??-1,p.room+1]
    if(op==='preview')return this.g.command(op,...args)
    return this.op(op,...args)
  }
  finish(changes) {
    if(!this.selected)return false
    const p={...this.selected,...changes}
    return this.op('finish',p.color,p.accent,p.metal,p.finish,p.kelvin,p.power,p.worktop||0)
  }
  buy(id,data=null,point=null){
    const r=this.r
    const c=this.camera
    const aim=this.xr||this.view==='plan'?null:c.floor((1-c.shift)/2,(1+c.shiftY)/2+c.fitHeight*0.14)
    if(this.xr&&!point&&!this.g.command('xr',19)){
      const [x,z]=this.g.args
      point=[clamp(x,-r.w*0.34,r.w*0.34),clamp(z,-r.d*0.34,r.d*0.34)]
    }
    const x=point?.[0]??(aim?clamp(aim[0]-r.x,-r.w*0.3,r.w*0.3):0)
    const z=point?.[1]??(aim?clamp(aim[2]-r.z,-r.d*0.34,r.d*0.25):0)
    const extra=data?[1,data.color,data.accent,data.metal,data.finish,data.w,data.h,data.d,data.angle,data.worktop||0,data.kelvin??3000,data.power??80]:[]
    if(!this.op('buy',id,x,z,...extra))return false
    this.showHelp=false
    if(!this.xr&&this.view==='walk'&&!this.isVisible(this.selected))this.setView('room')
    this.alert(productName(id)+' placed','ok')
    return true
  }
  isVisible(v){
    const [x,y,d]=this.camera.project([v.x+this.r.x,v.y+v.h/2,v.z+this.r.z])
    const {fitWidth:w,fitHeight:h}=this.camera
    return d>0.15&&x>1-w*0.93&&x<1-w*0.09&&y<h*0.89&&y>h*0.08
  }
  sheet(){
    return documentFor('plan',this.name,this.plan)
  }
  collectLayout(all=false) {
    const v=this.selected
    const group=this.plan.pieces.filter(p=>p.room===this.status.room&&(all||p.id===v?.id||(v?.group&&p.group===v.group)))
    return packLayout(this.plan,group.map(p=>({...p,x:all?p.x:p.x-v.x,z:all?p.z:p.z-v.z})))
  }
  applyLayout(doc,replace=false){
    const single=doc.kind==='piece'
    if(single&&!doc.value.pieces[0].model)return this.buy(doc.value.pieces[0].sku,doc.value.pieces[0])
    const result=this.g.write({version:1,pieces:doc.value.pieces,models:doc.value.models||[],find:single,replace,link:!!doc.value.link},4)
    if(result)return this.fail(result)
    this.sync('arrange')
    if(!this.xr)this.setView('room')
    this.alert(single?doc.name+' placed':'Arrangement installed','ok')
    return true
  }
  adjustTime(t){
    this.scene.time=t
    if(this.xr){this.g.command('status');this.g.command('view',t,this.xr.view,this.g.args[9],0,1)}
    this.draw()
    this.save(false)
  }
  updatePref(name,value){
    this.prefs[name]=value
    if(name==='grid')this.scene.grid=value
    if(audioPrefs.includes(name))this.sound.update()
    if(name==='quality'){
      this.scene.renderer.reflections.enabled=value==='sharp'||value==='auto'&&!/Android|Mobile/i.test(navigator.userAgent)
      this.scene.viewKey=''
      this.resize()
    }
    this.savePrefs()
    this.draw()
  }
  portfolio() {
    const r=this.report
    this.g.command('heirloom')
    const data={...r,tip:r.fee?this.g.args[4]:0}
    const mode=this.plan.mode
    const code=this.g.command('present')
    if(code)return this.fail(code)
    this.record.settlement=data
    this.record.completed=Date.now()
    if(mode===8){
      this.library.best[this.plan.seed]=Math.max(this.library.best[this.plan.seed]||0,r.score)
    }
    this.tab=''
    this.showHelp=false
    this.sync('present')
    return true
  }
  withdraw(){
    const code=this.g.command('withdraw')
    if(code)return this.fail(code)
    this.record.cancelled=true
    this.tab='firm'
    this.sync('withdraw')
    return true
  }
}
