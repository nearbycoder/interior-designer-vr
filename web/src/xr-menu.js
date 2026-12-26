import { IN_DT, IN_HANDS, HAND_AIM, HAND_STRIDE } from '../../host/abi.js'
import { categories, families, roles, styles, forms, finishes, sku, unpack } from '../../content/catalog.mjs'
import { modes, clients, properties } from '../../content/world.mjs'
import { competition } from '../../content/spotlight.mjs'
import { challenges } from '../../content/commissions.mjs'
import { money, moneyDelta, productName, pieceName, color } from './ui.js'
import { newSeed, daily, documentFor } from './storage.js'
import { teams, studioNames, expansionCosts, propertiesFor, canStart, facts, typeOf, awards, clock, length, walls, trims, openings } from './workspace.js'
import { defaultFinish } from './panels.js'
import { messages } from './studio.js'
import { runs, appliances, topChoices, hasWorktop, openRun, prepareRun, updateRun, installRun, closeRun, seekRun } from './fitted.js'
import { challenge,portraitTile,suggestion,response } from './advice.js'
import { clamp } from './camera.js'
import { openOpening, closeOpening, installOpening, prepareOpening, updateOpening, limits, adjustable, glazed } from './openings.js'
import { directions, spacing, references, allowed, align } from './spacing.js'
import {tryScheme,changeScheme,closeScheme,openScheme,applyScheme,sources,channels,schemeSamples,groups} from './scheme.js'
import { Signs } from './signs.js'
import { SCENE, Visits } from './visit.js'
import { audioPrefs } from './recordings.js'
import { ImmersiveWorkshop, workshopPanel } from './xr-workshop.js'

const wine='#812842',ink='#322920',paper='#fffaf1',sand='#ece4d8',gold='#edc895',grey='#706257'
const wrap=(n,count)=>(n%count+count)%count
const hue=['Main','Accent','Hardware']
const keys=['color','accent','metal']
const otherColors=[0xede7dc,0x7d233b,0x2c382b,0x426d82,0xc88642,0x202022]
const views={0:'Walk',3:'Dollhouse',4:'Mixed reality'}
const gridSteps=[0,0.01,0.05,0.1,0.25]
const range=(n,k,step,min,max)=>clamp(Math.round((n+k*step)*1000)/1000,min,max)
const rounded=m=>Math.round(m*100)/100
const area=r=>r.w.toFixed(1)+' × '+r.d.toFixed(1)+' m'

export const startLesson=a=>a.start({lesson:true,name:'My first studio'})

/** Canvas is uploaded to Blood XR only when its content changes. Every button has the
 * same bounds for painting and selecting. No DOM overlay or keyboard is required. */
export class XRMenu {
  constructor(a,xr,quality,ar){
    this.a=a
    this.xr=xr
    this.session=xr.session
    this.quality=quality
    this.ar=ar
    this.canvas=document.createElement('canvas')
    this.canvas.width=1024
    this.canvas.height=720
    this.ctx=this.canvas.getContext('2d',{alpha:false})
    this.page='home'
    this.view=ar?4:0
    this.visible=false
    this.tool=0
    this.signs=new Signs(this)
    this.visits=new Visits(this)
    this.aimAt=IN_HANDS+HAND_AIM
    this.handStride=HAND_STRIDE
    this.painted=0
    this.targets=[]
    this.tip=''
    this.placement=0
    this.expires=0
    this.changed=true
    this.groups={}
    this.mode=0
    this.address=0
    this.style=0
    this.variant=1
    this.seed=newSeed()
    this.channel=0
    this.side=0
    this.extent=4.5
    this.role=2
    this.shutter=false
    this.distance=0
    this.planes=0
    this.measuring=false
    this.readyAt=0
    this.sheet=null
    this.images=[]
    this.refresh=()=>this.changed=true
  }
  preferences(){
    const {a}=this,{prefs:p,brush:b}=a
    a.g.command('comfort',p.reach,p.turn,p.pace,p.eye,p.snap,+p.align,this.tool,b.color,b.finish,b.trim,p.xrScale,+!!p.quickPaint,p.arm,+!p.edges)
    this.refresh()
  }
  projectChanged(concept=false,fresh=false) {
    if(concept)this.view=4
    this.groups={}
    this.tip=''
    this.placement=0
    this.measuring=false
    this.a.g.command('xr',23,0)
    this.tool=0
    this.side=0
    this.preferences()
    this.a.g.command('view',this.a.time,this.view,0,0,1)
    this.a.g.command('xr',1)
    this.go(this.a.priced?'brief':'home')
    this.visits.open(fresh)
  }
  notice(text,type='info'){
    this.tip=text
    this.error=type==='error'
    this.expires=performance.now()+3300
    this.urgent=true
    if(!this.visible)this.a.g.command('xr',23,1)
    this.refresh()
  }
  partner(text){
    if(this.visits.scene===SCENE.verdict&&this.visits.result){
      this.visits.result.comment=text
      this.urgent=true
    }else if(text){
      if(this.tip&&this.error)return
      const key=this.a.sound.line?.key
      if((key==='detail'||key==='list')&&this.visits.met){
        const left=this.visits.met.filter(v=>!v).length
        text+=left?' '+left+(left===1?' wish':' wishes')+' to go.':' Ring the bell!'
      }
      this.notice(text,'ok')
      this.partnerTip=this.tip
      this.expires=performance.now()+5000
    }else if(this.tip===this.partnerTip)this.expires=0
  }
  beginWorkshop(installed=false){
    closeRun(this.a)
    this.bench=new ImmersiveWorkshop(this.a,installed)
    this.go('workshop')
  }
  go(page){
    if(this.page==='review'&&page!=='review')this.a.sound.stopSpeech()
    if(['spacing','relative'].includes(page)!==['spacing','relative'].includes(this.page))this.a.g.command('guidelines',+['spacing','relative'].includes(page))
    if(!page.startsWith('scheme'))closeScheme(this.a)
    if(page!=='mood'&&this.mood){this.mood.close();this.mood=null}
    if(!page.startsWith('work')&&this.bench){
      this.bench.close()
      this.bench=null
    }
    if(!page.startsWith('fit'))closeRun(this.a)
    if(page!=='opening')closeOpening(this.a)
    this.page=page
    this.refresh()
  }
  call(action,arg=0){
    const code=this.a.g.command('xr',action,arg)
    if(code)this.a.fail(code)
    this.refresh()
    return !code
  }
  use(tool,hide=true){
    this.tool=tool
    this.preferences()
    if(tool===2){this.distance=0;this.measuring=false;this.call(10)}
    if(tool===4)this.call(16)
    else if(hide)this.call(2,0)
  }
  /** Bits the simulation packs into every frame, so nothing has to be polled. */
  read(out){
    const bits=out[26]
    return {view:bits&15,visible:!!(bits&16),tool:bits>>>8&15,tray:!!(bits&4096),step:bits>>>16&15,on:!!(bits&1<<20),
      phase:bits>>>21&3,skip:!!(bits&1<<23),hands:!!(bits&1<<24),shelf:!!(bits&1<<25),distance:out[29]/1000}
  }
  frame(out,now){
    const state=this.read(out),event=out[21],{view,visible}=state
    const a=this.a
    this.visits.pass(a.g.x.input[IN_DT])
    this.tool=state.tool
    // Between events the simulation reports the current drop result. Keep
    // one notice up while blocked, then clear it as soon as the piece fits.
    const placement=event?0:out[28]
    if(placement!==this.placement){
      this.placement=placement
      if(placement){
        this.notice(messages[placement],'error')
        this.expires=Infinity
      }else if(this.expires===Infinity){
        this.tip=''
        this.urgent=true
        a.g.command('xr',23,0)
        this.refresh()
      }
    }
    if(this.visible!==visible||view!==this.view){
      this.visible=visible
      this.view=view
      this.urgent=true
      if(visible)a.g.command('xr',23,0)
      this.refresh()
    }
    if(event){
      this.urgent=true
      const result=out[28],x=out[22],y=out[23]
      if(event===1){
        const hit=this.targets.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)
        if(hit){
          const click=this.page!=='audio',before=a.sound.feedback
          this.tip=''
          try{Promise.resolve(hit.hit?hit.hit(x,y):hit.fn()).catch(e=>this.notice(e.message,'error'))}catch(e){this.notice(e.message,'error')}
          // Only plain navigation needs a click. The edit may already
          // have played a snap, or the camera may be about to fire.
          if(click&&!this.shutter&&a.sound.feedback===before)a.sound.play('select')
          this.refresh()
        }
      }else{
        if(result&&!(event===8&&result===11))a.fail(result)
        if(event===8&&result===11)this.notice('It already has this finish')
        if(!result&&event>=24&&event<=27)this.notice(['Change undone','Change restored','Wet paint lifted · Redo to restore','Wet paint restored'][event-24])
        if(event===28)this.notice(state.step===6?'Choose a color on the palette first':'Point at a wall, then sweep across it')
        if(event===29)this.notice('Bring your hand back inside the room','error')
        if(event===30)this.notice('Aim at the wall beside the glass')
        if((event===12||event===20)&&!result){
          a.brush={...a.brush,color:x,finish:y&255,trim:y>>>8}
          if(event===12){
            this.tool=0
            this.preferences()
            this.go('surface')
            this.notice(finishes[a.brush.finish]+' sampled')
          }
        }
        if(event===11&&!result){a.sound.play('paint');this.notice('Surface preview only','ok')}
        if(event===6){
          this.distance=out[29]/1000
          this.measuring=!this.measuring
          if(!this.measuring)this.notice(length(this.distance,a.prefs))
        }
        const edit={2:'move',8:'paint',16:'finish',18:'buy',19:a.status.selected?'remove':'opening',24:'undo',25:'redo'}[event]
        if(edit){
          if(!result)a.sync(edit,true)
          else a.read()
          if(this.tool===4&&!result)this.tool=0
          if(event===18&&!result)this.go('inspect')
          if(event===19&&!result&&this.page==='inspect')this.go('home')
        }
        if(event===22)this.visits.reach(x,y)
        if(event===23)Promise.resolve(this.visits.answer(x)).catch(e=>this.notice(e.message,'error'))
        if(event===21){
          a.g.command('xr',26)
          a.prefs.eye=rounded(a.g.args[0]);a.prefs.arm=rounded(a.g.args[1])
          a.savePrefs()
        }
        if(event===15){a.scene.time=a.g.status().time;a.save(false)}
        if(event===3||event===7||event===9||event===10){
          a.status=a.g.status()
          if(event===3)this.go('inspect')
          if(event===9&&this.page==='inspect'&&!a.selected)this.go('home')
          if(event===7||event===9)a.save(false)
        }
        this.refresh()
      }
    }
    this.follow(state)
    if(this.tip&&performance.now()>this.expires){this.tip='';this.urgent=true;a.g.command('xr',23,0);this.refresh()}
    if(this.planes!==out[31]){this.planes=out[31];if(this.page==='mixed')this.refresh()}
    if((this.page==='comfort'||this.page==='mixed')&&this.visible&&now>=this.readyAt){this.readyAt=now+950;this.refresh()}
    if(this.changed)this.paint()
    this.signs.frame(state,now)
  }
  /** The lesson runs in the simulation. This remembers that it was finished or skipped. */
  follow(state){
    const {a}=this
    if(state.on){
      if(this.lessonStep!==state.step)this.urgent=true
      this.lessonStep=state.step
    }else if(this.lessonStep!==undefined){
      this.lessonStep=undefined
      this.signs.card(state,0)
      this.signs.dirty=true
      this.urgent=true
      a.prefs.lesson=true
      a.scene.time=a.g.status().time
      a.read()
      a.save()
      a.savePrefs()
      this.go(state.step===14?'graduate':'home')
      if(state.step!==14)this.notice('Tutorial skipped. Find it again under Help.')
    }
  }
  box(x,y,w,h,fill,r=16){
    const c=this.ctx
    c.fillStyle=fill
    c.beginPath()
    if(c.roundRect)c.roundRect(x,y,w,h,r)
    else c.rect(x,y,w,h)
    c.fill()
  }
  text(value,x,y,size=30,fill=ink,align='left',max=960,font='Manrope, sans-serif',weight=650){
    const c=this.ctx
    c.font=weight+' '+size+'px '+font
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=fill
    let label=String(value)
    if(c.measureText(label).width>max*1.27){
      while(label.length&&c.measureText(label+'…').width>max*1.12)label=label.slice(0,-1)
      label+='…'
    }
    c.fillText(label,x,y,max)
  }
  button(x,y,w,h,label,fn,active=false,disabled=false){
    this.box(x,y,w,h,disabled?'#eee9e3':active?wine:sand,16)
    this.text(label,x+w/2,y+h/2,27,disabled?'#948d84':active?'white':ink,'center',w-25)
    if(!disabled)this.targets.push({x,y,w,h,fn,label})
  }
  row(y,entries,h=72){
    const gap=12,w=(960-gap*(entries.length-1))/entries.length
    entries.forEach(([label,fn,active,disabled],i)=>this.button(32+i*(w+gap),y,w,h,label,fn,active,disabled))
  }
  step(x,y,w,title,value,fn){
    this.box(x,y,w,82,'#f2ece2')
    this.button(x+5,y+5,72,72,'−',()=>fn(-1))
    this.button(x+w-77,y+5,72,72,'+',()=>fn(1))
    this.text(title,x+w/2,y+21,19,grey,'center',w-165)
    this.text(value,x+w/2,y+54,28,ink,'center',w-165)
  }
  pair(y,left,right){
    this.step(32,y,474,...left)
    this.step(518,y,474,...right)
  }
  choose(value,values,set){return k=>set(values[wrap(values.indexOf(value)+k,values.length)])}
  colors(y,colorNow,fn){
    const {a}=this
    const colors=[...styles[a.plan.style].palette,...otherColors]
    colors.forEach((c,i)=>{
      const x=32+81*i
      this.box(x,y,69,69,colorNow===c?wine:'#d8cabb')
      this.box(x+4,y+4,61,61,color(c),13)
      if(colorNow===c)this.box(x+28,y+28,13,13,'white',8)
      this.targets.push({x,y,w:69,h:69,label:color(c),fn:()=>fn(c)})
    })
  }
  paragraph(value,y,width=950,line=35,max=3){
    this.ctx.font='550 26px Manrope, sans-serif'
    const words=value.split(' ')
    let text='',count=0
    for(const word of words){
      const next=text?text+' '+word:word
      if(this.ctx.measureText(next).width>width&&text){
        this.text(text,34,y+count*line,26,grey,'left',width,'Manrope, sans-serif',550)
        text=word
        if(++count>=max)return
      }else text=next
    }
    this.text(text,34,y+count*line,26,grey,'left',width,'Manrope, sans-serif',550)
  }
  paginate(key,list,n,y,label){
    const pages=Math.max(1,Math.ceil(list.length/n))
    const page=wrap(this.groups[key]||0,pages)
    this.button(32,y,166,65,'‹  Prev',()=>this.groups[key]=wrap(page-1,pages),false,pages===1)
    this.button(826,y,166,65,'Next  ›',()=>this.groups[key]=wrap(page+1,pages),false,pages===1)
    this.text((label||'Page')+'   '+(page+1)+' / '+pages,512,y+33,25,grey,'center',600)
    return list.slice(page*n,page*n+n)
  }
  confirm(title,detail,yes,action,other=null){
    this.returnPage=this.page
    this.dialog={title,detail,yes,action,other}
    this.go('confirm')
  }
  paint(){
    this.changed=false
    this.targets=[]
    const {a,ctx:c}=this,r=a.viewRoom
    if(!this.visible)return
    {
      this.box(0,0,1024,720,paper,0)
      this.box(0,0,1024,92,ink,0)
      this.text(a.name,31,37,43,paper,'left',465,'Instrument, serif',400)
      this.text(views[this.view]+'    ·    '+roles[r.use_id]+'    ·    '+area(r),33,72,20,gold,'left',480)
      const editor=this.bench||this.mood
      this.button(520,14,135,63,'Undo',()=>editor?editor.history():a.op('undo'),false,editor?!editor.past.length:!a.status.undo||!a.editable)
      this.button(665,14,135,63,'Redo',()=>editor?editor.history(true):a.op('redo'),false,editor?!editor.future.length:!a.status.redo||!a.editable)
      this.button(810,14,182,63,'Put away',()=>this.call(2,0),true)
      if(this.page==='confirm'){
        const {title,detail,yes,action,other}=this.dialog
        this.text(title,32,167,45,wine)
        this.paragraph(detail,246)
        this.row(445,[['Cancel',()=>this.go(this.returnPage)],...(other?[[other[0],()=>{this.go(this.returnPage);return other[1]()}]]:[]),[yes,()=>{this.go(this.returnPage);return action()},true]],96)
      }else if(this.mood)this.mood.paint()
      else if(this.bench)workshopPanel(this,this.page)
      else if(typeof this['page_'+this.page]==='function')this['page_'+this.page]()
      else this.page_home()
      this.box(0,628,1024,92,'#e3dace',0)
      const nav=[['home','Studio'],['catalog','Furnish'],['inspect','Piece'],['surface','Finish'],['build','Build'],['projects','Projects']]
      this.row(640,nav.map(([id,label])=>[label,()=>this.go(id),id===this.page,!a.editable&&['catalog','surface','build'].includes(id)]),68)
      if(this.tip){
        this.box(12,8,493,76,this.error?'#8d2540':'#476249')
        const rows=this.signs.lines(this.tip,22,448,'Manrope, sans-serif',600)
        if(rows.length<2)this.text(this.tip,258,45,24,'white','center',464)
        else{
          this.text(rows[0],258,31,22,'white','center',464)
          this.text(rows.slice(1).join(' '),258,60,22,'white','center',464)
        }
      }
    }
    a.scene.renderer.setTexture(2,this.canvas)
  }
  page_home(){
    const {a}=this,{status:s}=a
    const room=k=>a.op('room',wrap(s.room+k,a.plan.rooms.length))
    this.pair(111,['Room '+(s.room+1)+' / '+a.scope.rooms.length,roles[a.viewRoom.use_id],k=>{if(!s.before)room(k)}],['Time of day',clock(a.time),k=>a.adjustTime(wrap(a.time+k*1.5,24))])
    this.row(207,[[this.ar?'Mixed reality':'Life size',()=>this.call(this.ar?5:3),this.view!==3],['Dollhouse',()=>this.call(4),this.view===3],['Recenter',()=>this.call(1)],[s.before?'After':'Before',()=>a.op('before',+!s.before),s.before]])
    this.row(291,[['Pointer',()=>this.use(0,false),this.tool===0],['Measure',()=>this.use(2),this.tool===2],this.ar?['Room scan',()=>this.go('mixed')]:['Teleport',()=>this.use(3),this.tool===3],['Photo',()=>{this.call(15,1);this.shutter=true}]])
    this.row(375,[[a.priced?'Client brief':'New project',()=>this.go(a.priced?'brief':'modes'),true],['Your firm',()=>this.go('firm')],['Board',()=>this.go('board')],['Comfort',()=>this.go('comfort')]])
    this.row(459,[[this.view===3?'Model tools':'Inventory',()=>this.go(this.view===3?'model':'inventory')],['Help',()=>this.go('help')],['Save',async()=>this.notice(await a.save()?'Project saved':'In memory only')],['Exit XR',()=>this.xr.end()]])
    this.text(a.priced?money(a.report.cost)+' of '+money(a.plan.budget)+'    ·    '+a.report.hours+' h    ·    '+a.mode.name:a.mode.name+'    ·    '+(a.selected?pieceName(a.plan,a.selected):'Select a piece to edit'),34,575,28,wine)
  }
  page_model(){
    this.text('Dollhouse',32,151,44,wine)
    this.paragraph('Squeeze away from furniture to move the house. Use both grips to turn or resize it.',222)
    this.row(308,[['Turn left',()=>this.call(6,-30)],['Turn right',()=>this.call(6,30)],['Center',()=>this.call(1)]])
    this.row(394,[['Smaller',()=>this.call(7,0.82)],['Larger',()=>this.call(7,1.22)],['Lower',()=>this.call(14,-0.09)],['Raise',()=>this.call(14,0.09)]])
    this.row(482,[['Room inventory',()=>this.go('inventory')],['Return to scale',()=>this.call(this.ar?5:3),true]])
  }
  page_graduate(){
    const {a}=this
    this.text('Your studio is open',32,150,50,wine,'left',960,'Instrument, serif',400)
    this.paragraph('You moved, tore down, painted, furnished and lit a room. That is the whole job. Everything you need stays on the tray in front of you.',217,955,35,3)
    this.row(332,[['Meet your first client',()=>this.firstClient(),true]],86)
    this.row(433,[['Keep decorating this room',()=>this.call(2,0)],['Visit a finished home',()=>a.start({mode:1,property:5,variant:1})]],80)
    this.text('B or Y puts the tray away and brings it back. With bare hands, open a palm to your face.',34,569,23,grey)
  }
  firstClient(){
    this.mode=0
    const choices=propertiesFor(0)
    this.address=Math.max(0,choices.findIndex(p=>!canStart(0,p,this.a.firm)))
    this.style=choices[this.address].style
    this.variant=0
    this.seed=newSeed()
    this.reviewOffer({mode:0,property:choices[this.address].id,style:this.style,variant:0,seed:this.seed})
  }
  page_help(){
    this.text('Your hands do the work',32,142,42,wine)
    const lines=['Left stick walks, right stick turns. Click the left stick to hurry. Bare hands: swing your arms.',
      'Take a tool from the tray. Squeeze to put it back.','Point at furniture and hold to carry it. Turn your wrist to rotate it.',
      'Hold a piece with both hands to resize it. Tap a lamp to switch it.','Dip the roller in the palette. Your free hand flips through collections.',
      'Swing the hammer at furniture to remove it, or at a wall to open it up.',
      'Little house: see the whole home. Set the brass figure in a room to go there.','B, Y or an open palm hides the tray. A undoes. X shrinks the house.']
    lines.forEach((s,i)=>this.text(s,32,199+43*i,25,ink))
    this.row(529,[['Replay the tutorial',()=>startLesson(this.a),true],['Comfort settings',()=>this.go('comfort')],['Back to studio',()=>this.go('home')]])
  }
  page_catalog(){
    const {a}=this,f=a.filter
    const vary=(key,value)=>{f[key]=value;this.groups.catalog=0;f.stars=false}
    this.pair(104,['Category',categories[f.category],k=>vary('category',wrap(f.category+k,categories.length))],
      ['Collection',styles[f.style].name,k=>vary('style',wrap(f.style+k,styles.length))])
    this.row(197,forms.map((name,i)=>[name,()=>vary('form',i),i===f.form]),57)
    const items=families.filter(item=>!f.category||item.tag===f.category)
    const list=this.paginate('catalog',items,8,550,'Catalog')
    const url='assets/catalog/'+f.style+'-'+f.form+'.webp'
    if(this.sheet?.getAttribute('src')!==url){
      this.sheet=new Image()
      this.sheet.onload=this.refresh
      this.sheet.src=url
    }
    for(const [i,item] of list.entries()){
      const id=sku(item.id,f.style,f.form)
      const info=a.g.info(id)
      const locked=a.plan.mode===0&&a.status.tier<info.tier
      const x=32+(i%4)*243,y=265+Math.floor(i/4)*141
      this.box(x,y,231,132,'#f2ebe0')
      const image=this.sheet
      if(image?.naturalWidth){
        const c=this.ctx,w=image.naturalWidth/10,h=image.naturalHeight/Math.ceil(families.length/10)
        c.save();c.globalCompositeOperation='multiply'
        c.drawImage(image,item.id%10*w,Math.floor(item.id/10)*h,w,h,x+55,y,121,87)
        c.restore()
      }
      this.text(item.name,x+115,y+92,23,ink,'center',216)
      this.text(locked?'Level '+(info.tier+1):a.priced?money(info.price):length(info.w,a.prefs),x+115,y+117,20,wine,'center',218)
      this.targets.push({x,y,w:231,h:132,label:item.name,fn:()=>{
        if(locked){this.go('firm');return}
        if(a.buy(id))this.go('inspect')
      }})
    }
  }
  page_report(){
    const {a}=this,p=a.plan,q=a.g.read(6),r=a.report
    const i=wrap(this.roomReport??a.status.room,p.rooms.length)
    const m=q.rooms[i],b=p.rooms[i],imperial=a.prefs.units==='ft'
    const measured=v=>(imperial?(v*10.76391).toFixed(1)+' ft²':v.toFixed(1)+' m²')
    const entries=[
      ['Floor area',measured(m.floor),measured(q.floor)],
      ['Net walls',measured(m.walls),measured(q.walls)],
      ['Base run',length(m.base,a.prefs),length(q.base,a.prefs)],
      ['Pieces',String(m.count),String(p.pieces.length)]
    ]
    if(!a.quiet)entries.push(['Finishes',money(m.finishes),money(q.finishes)],['Furniture',money(m.pieces),money(q.pieces)])
    else entries.push(['Volume',(m.volume*(imperial?35.315:1)).toFixed(1)+(imperial?' ft³':' m³'),(q.volume*(imperial?35.315:1)).toFixed(1)+(imperial?' ft³':' m³')])
    this.step(32,105,960,'Room report  ·  '+(i+1)+' / '+p.rooms.length,roles[b.use_id],k=>this.roomReport=wrap(i+k,p.rooms.length))
    this.text('This room',629,215,24,wine,'right',290)
    this.text('Property',982,215,24,wine,'right',290)
    entries.forEach(([name,local,total],j)=>{
      const y=253+j*40
      this.text(name,42,y,25,grey)
      this.text(local,629,y,26,ink,'right',310)
      this.text(total,982,y,26,ink,'right',310)
    })
    const line=a.quiet?q.openings+' openings across the property':money(p.works)+' construction  ·  '+money(q.subtotal-r.cost)+' saved  ·  '+money(r.cost)+' total  ·  '+r.hours+' h'
    this.text(line,512,506,24,wine,'center',947)
    this.row(543,[['Inventory',()=>this.go('inventory')],['View room',()=>{a.op('room',i);this.go('home')},true,a.status.before]],65)
  }
  page_inventory(){
    const {a}=this
    const pieces=a.plan.pieces.filter(p=>p.room===a.status.room)
    this.text('In this room  ·  '+pieces.length,32,141,36,wine)
    this.button(622,104,367,63,'Room report',()=>{this.roomReport=a.status.room;this.go('report')})
    const list=this.paginate('inventory',pieces,10,544,'Furniture')
    if(!list.length)this.text('Furnish this room from the catalog.',32,298)
    list.forEach((p,i)=>this.button(32+(i%2)*486,180+Math.floor(i/2)*71,474,61,pieceName(a.plan,p)+(p.locked?' · Locked':''),()=>{
      a.pick(p.id)
      this.go('inspect')
    },a.selected?.id===p.id))
  }
  page_inspect(){
    const {a}=this,v=a.selected
    if(!v){
      this.text('Choose a piece',32,154,42,wine)
      this.paragraph('Point into the room and pinch or press the trigger. To reach furniture behind other pieces use Inventory.',221)
      this.row(399,[['Inventory',()=>this.go('inventory'),true],['Catalog',()=>this.go('catalog'),false,!a.editable]])
      return
    }
    const blocked=!a.editable||v.locked
    this.text(pieceName(a.plan,v),32,144,38,wine,'left',640)
    this.text(a.priced?(v.original?'On site':money(v.price)):length(v.w,a.prefs)+' wide',990,144,26,grey,'right',284)
    this.row(190,[['Place',()=>this.use(4),true,blocked],['Rotate −15°',()=>a.move({angle:v.angle-15}),false,blocked],['Rotate +15°',()=>a.move({angle:v.angle+15}),false,blocked],[v.locked?'Unlock':'Lock',()=>a.op('lock'),false,!a.editable]])
    this.row(276,[['Materials',()=>this.go('materials'),false,blocked],['Precision',()=>this.go('dimensions'),false,blocked],['Duplicate',()=>a.op('copy'),false,blocked],['Remove',()=>{if(a.op('remove'))this.go('inventory')},false,blocked]])
    this.row(362,[['Save piece',()=>this.keep('piece')],['Register · $850',()=>this.keep('signature'),false,blocked],[v.group?'Unlink':'Link pieces',()=>v.group?a.op('unlink'):this.go('link'),false,blocked]])
    if((typeOf(v).tag===3||['fireplace','stove'].includes(typeOf(v).model))&&!blocked){
      this.pair(451,['Light',v.power+'%',k=>a.finish({power:range(v.power,k,10,0,100)})],['Temperature',v.kelvin+' K',k=>a.finish({kelvin:range(v.kelvin,k,250,1800,7000)})])
    }else this.text('Grip to drag. Use both hands to resize.',32,492,27,grey)
    this.row(548,[['Inventory',()=>this.go('inventory')],['Design board',()=>this.go('board')],...(v.model?[['Edit parts',()=>this.beginWorkshop(true),false,blocked]]:[])],63)
  }
  page_link(){
    const {a}=this
    this.text('Choose a piece to link',32,143,37,wine)
    const pieces=a.plan.pieces.filter(p=>p.id!==a.status.selected&&p.room===a.status.room&&!p.locked)
    const list=this.paginate('link',pieces,10,542,'Room')
    if(!list.length)this.text('Place a second unlocked piece in this room.',32,271)
    list.forEach((p,i)=>this.button(32+(i%2)*486,181+Math.floor(i/2)*70,474,60,pieceName(a.plan,p),()=>{if(a.op('link',p.id))this.go('inspect')}))
  }
  page_dimensions(){
    const {a}=this,v=a.selected
    if(!v)return this.page_inspect()
    const dim=(key,name,step=.05)=>[name,length(v[key],a.prefs),k=>a.move({[key]:v[key]+k*step})]
    const delta=a.prefs.snap||0.01
    this.pair(108,dim('x','Across',delta),dim('z','Depth position',delta))
    this.pair(200,dim('w','Width'),dim('d','Depth'))
    this.pair(292,dim('h','Height'),['Angle',Math.round(v.angle)+'°',k=>a.move({angle:v.angle+k*5})])
    this.pair(384,[typeOf(v).mount===2?'Height above floor':'Grid',typeOf(v).mount===2?length(v.y,a.prefs):delta+' m',k=>{
      if(typeOf(v).mount===2)a.move({y:Math.max(0,v.y+k*0.05)})
      else this.choose(a.prefs.snap,gridSteps,value=>this.setting('snap',value))(k)
    }],['Transfer',roles[a.r.use_id],k=>a.move({room:wrap(v.room+k,a.plan.rooms.length),x:0,z:0})])
    this.row(503,[['Spacing',()=>this.go('spacing')],['10% smaller',()=>a.move({w:v.w*0.9,h:v.h*0.9,d:v.d*0.9})],['10% larger',()=>a.move({w:v.w*1.1,h:v.h*1.1,d:v.d*1.1})],['Done',()=>this.go('inspect'),true]])
  }
  page_spacing(){
    const {a}=this,v=a.selected,q=spacing(a)
    if(!v||!q)return this.page_inspect()
    const step=this.spacingStep||0.01
    const wall=i=>[directions[i]+' wall',length(Math.max(0,q.wall[i]),a.prefs),k=>{
      if(!allowed(q,i))this.notice('The group is fixed to a wall.')
      else a.op('align',i,0,Math.max(0,q.wall[i]+k*step))
    }]
    const control=(name,i)=>[name,()=>align(a,i,0),false,!allowed(q,i)]
    this.pair(108,wall(0),wall(1))
    this.pair(199,wall(2),wall(3))
    this.pair(290,['Step',length(step,a.prefs),this.choose(step,[0.01,0.0254,0.05,0.1,0.25],n=>this.spacingStep=n)],
      ['Room center',q.count+' piece'+(q.count===1?'':'s'),()=>align(a,6,0)])
    this.row(387,[control('Center X',4),control('Center Z',5),control('Balance X',12),control('Balance Z',13)],66)
    this.text('Free space   '+q.gap.map((n,i)=>directions[i][0]+' '+length(Math.max(0,n),a.prefs)).join('    '),32,489,25,grey,'left',950)
    this.row(529,[['Precision',()=>this.go('dimensions')],['Align to piece',()=>this.go('relative'),false,!references(a).length],['Done',()=>this.go('inspect'),true]],72)
  }
  page_relative(){
    const {a}=this,q=spacing(a),refs=references(a)
    if(!q||!refs.length)return this.page_spacing()
    const n=Math.max(0,refs.findIndex(r=>r.id===a.reference))
    const ref=refs[n]
    const gap=a.gap??0.1
    const cmd=(name,i)=>[name,()=>align(a,i,ref.id),false,!allowed(q,i)||i===11&&q.axes!==3]
    this.step(32,108,960,'Reference piece',ref.name,k=>a.reference=refs[wrap(n+k,refs.length)].id)
    this.row(204,[cmd('Center X',4),cmd('Center Z',5),cmd('Match rotation',11)],66)
    this.text('Line up edges',32,304,24,grey)
    this.row(328,directions.map((s,i)=>cmd(s,i)),63)
    this.step(32,402,600,'Place beside · gap',length(gap,a.prefs),k=>a.gap=range(gap,k,this.spacingStep||.01,0,18))
    this.button(645,407,347,72,'Wall spacing',()=>this.go('spacing'))
    this.row(507,directions.map((s,i)=>cmd(s,i+7)),71)
  }
  page_materials(){
    const {a}=this,v=a.selected
    if(!v)return this.page_inspect()
    const id=unpack(v.sku)
    this.pair(112,['Collection',styles[id.style].name,k=>a.op('substitute',sku(id.family,wrap(id.style+k,styles.length),id.form))],
      v.model?['Custom parts',a.plan.models[v.model-1].parts.length,()=>this.beginWorkshop(true)]:['Form',forms[id.form],k=>a.op('substitute',sku(id.family,id.style,wrap(id.form+k,4)))])
    const material=['Finish',finishes[v.finish],k=>a.finish({finish:wrap(v.finish+k,finishes.length)})]
    if(hasWorktop(v))this.pair(208,material,['Worktop',finishes[(v.worktop||7)-1],this.choose(v.worktop||7,topChoices,n=>a.finish({worktop:n}))])
    else this.step(32,208,960,...material)
    this.row(312,hue.map((name,i)=>[i===1&&hasWorktop(v)?'Worktop':name,()=>this.channel=i,i===this.channel]),69)
    const key=keys[this.channel]
    this.colors(404,v[key],i=>a.finish({[key]:i}))
    this.row(510,[['Mix color',()=>{this.mixTarget=key;this.go('mix')}],['Save sample',()=>this.sample(v[key],v.finish)],['Done',()=>this.go('inspect'),true]])
  }
  page_mix(){
    const {a}=this,key=this.mixTarget
    const current=key==='brush'?a.brush.color:a.selected?.[key]
    if(current===undefined)return this.page_inspect()
    this.box(32,112,960,106,color(current))
    const step=(index,name)=>{
      const bits=(2-index)*8,v=current>>bits&255
      return [name,v,k=>{
        const next=(current&~(255<<bits))|(clamp(v+k*(this.fine?1:12),0,255)<<bits)
        if(key==='brush'){a.brush.color=next;this.preferences()}
        else a.finish({[key]:next})
      }]
    }
    this.step(32,231,960,...step(0,'Red'))
    this.step(32,327,960,...step(1,'Green'))
    this.step(32,423,960,...step(2,'Blue'))
    this.row(533,[['Fine steps',()=>this.fine=!this.fine,!!this.fine],['Done · '+color(current),()=>this.go(key==='brush'?'surface':'materials'),true]])
  }
  page_surface(){
    const {a}=this,b=a.brush,q=a.brushQuote
    this.pair(107,['Surface',walls[a.wall],k=>{
      a.wall=wrap(a.wall+k,7)
      if(a.wall<6)a.brush={...a.r.sides[a.wall]}
      this.preferences()
    }],['Finish',finishes[b.finish],k=>{
      b.finish=wrap(b.finish+k,finishes.length)
      b.color=defaultFinish(b.finish,a.plan.style)
      this.preferences()
    }])
    this.colors(207,b.color,c=>{b.color=c;this.preferences()})
    if(a.wall===4||a.wall===5){
      this.box(32,293,474,82,'#f2ece2')
      this.text('Surface area',269,314,19,grey,'center')
      this.text(a.prefs.units==='ft'?(q.area*10.76391).toFixed(1)+' ft²':q.area.toFixed(2)+' m²',269,347,28,ink,'center')
    }else this.step(32,293,474,'Trim',trims[b.trim],k=>{b.trim=wrap(b.trim+k,4);this.preferences()})
    this.step(518,293,474,'Inspiration',styles[a.filter.style].name,k=>{
      a.filter.style=wrap(a.filter.style+k,16)
      b.color=styles[a.filter.style].palette[5];this.preferences()
    })
    this.row(391,[['Mix color',()=>{this.mixTarget='brush';this.go('mix')}],['Pin sample',()=>this.sample(b.color,b.finish)],['Eyedropper',()=>this.use(6)],['Board',()=>this.go('board')]])
    this.row(479,[[a.priced?'Apply · '+moneyDelta(q.cost):'Apply to '+walls[a.wall],()=>a.applyBrush(),true],['Use roller',()=>this.use(1)],['Pointer',()=>this.use(0,false),this.tool===0]])
    const left=a.plan.budget-a.report.cost-q.cost
    const estimate=!q.area?'Open span · Choose another surface.':!q.changed?'This finish is already in place.':
      a.priced?q.hours+' h of work · '+money(Math.abs(left))+(left<0?' over budget':' left after applying'):'Point the roller at a surface or piece and press the trigger.'
    this.text(estimate,34,587,24,a.priced&&left<0?wine:grey)
  }
  sample(color,finish){
    const {a}=this
    if(!a.library.samples.some(s=>s.color===color&&s.finish===finish))a.library.samples.push({color,finish})
    if(a.library.samples.length>36)a.library.samples.shift()
    a.savePrefs();this.notice('Sample saved')
  }
  page_build(){
    const {a}=this,r=a.r,side=this.side
    const dim=(key,title)=>{
      const pos=['w','d','h'].indexOf(key)
      return [title,length(r[key],a.prefs),k=>{
        const values=[r.w,r.d,r.h]
        values[pos]=range(r[key],k,0.1,2,18)
        a.op('resize',...values)
      }]
    }
    this.pair(105,dim('w','Width'),dim('d','Depth'))
    this.pair(198,dim('h','Height'),['Room use',roles[r.use_id],k=>a.op('role',wrap(r.use_id+k,roles.length))])
    const current=r.sides[side].opening
    this.pair(291,['Wall',walls[side],k=>{this.side=wrap(side+k,4);a.wall=this.side}],['Opening',openings[current],k=>a.op('opening',side,wrap(current+k,openings.length))])
    this.pair(385,['New room',roles[this.role],k=>this.role=wrap(this.role+k,roles.length)],['Extension',length(this.extent,a.prefs),k=>this.extent=range(this.extent,k,0.25,2.5,12)])
    this.row(483,[['Add room',()=>{if(a.op('extend',side,this.role,this.extent))this.call(4)},true],['Clear furniture',()=>this.confirm('Clear this room?','Remove all unlocked pieces from this room. You can undo this change.','Clear room',()=>a.op('clear'))],['Remove room',()=>this.confirm('Remove room?','This removes the room and its contents. You can undo this change.','Remove',()=>a.op('demolish')),false,a.status.room===0]])
    this.row(561,[['Edit opening',()=>{
      openOpening(a,side)
      if(this.view===0)this.call(4)
      this.go('opening')
    }],['Fitted kitchen',()=>this.startFit(0)],['Fitted storage',()=>this.startFit(1)]],55)
  }
  page_opening(){
    const {a}=this,q=a.frame,trial=prepareOpening(a)
    const set=(key,value)=>updateOpening(a,key,value)
    const dim=(key,name)=>[name,length(q[key],a.prefs),k=>set(key,range(q[key],k,this.frameStep||.05,...limits(q)[key]))]
    this.pair(111,['Wall',walls[q.side],k=>{this.side=wrap(q.side+k,4);set('side',this.side)}],['Opening',openings[q.profile],k=>set('profile',wrap(q.profile+k,6))])
    if(adjustable(q)){
      this.pair(204,dim('span','Clear width'),dim('offset','Center offset'))
      this.pair(297,dim('head','Top height'),glazed(q)?dim('sill','Sill height'):['Mounting',q.shared?'Shared wall':'Exterior',()=>this.notice('Heights start at the floor')])
      this.step(32,391,463,'Step',length(this.frameStep||.05,a.prefs),this.choose(this.frameStep||.05,[.01,.05,.1,.25],x=>this.frameStep=x))
      this.button(518,395,220,72,'Automatic',()=>set('default'))
      this.button(750,395,242,72,'Turn model',()=>this.call(6,45),false,this.view!==3)
    }else this.paragraph('Choose a window, glazing, doorway or arch to set an exact width, height and offset.',276)
    const text=trial.message||((q.shared?'Shared wall':'Exterior')+'   ·   '+trial.area.toFixed(2)+' m² net'+(a.priced?'   ·   '+moneyDelta(trial.cost)+'   ·   '+trial.hours+' h':''))
    this.text(text,32,509,25,trial.message?'#9c3549':grey,'left',940)
    this.row(544,[['Back',()=>this.go('build')],['Preview',()=>this.call(2,0),false,!trial.shown],['Apply',()=>{if(installOpening(a))this.go('build')},true,!!trial.status]],66)
  }
  startFit(kind){
    openRun(this.a,this.side,kind)
    if(this.view===0)this.call(4)
    this.go('fitted')
  }
  fitControls(){
    const {a}=this,r=a.run
    const set=(key,next)=>updateRun(a,key,next)
    const choice=(title,key,options)=>[title,options[r[key]],k=>set(key,wrap(r[key]+k,options.length))]
    const dim=(title,key,min,max)=>[title,length(r[key],a.prefs),k=>set(key,range(r[key],k,0.05,min,max))]
    return {r,set,choice,dim}
  }
  fitFooter(){
    const {a}=this,q=prepareRun(a)
    this.text(q.message||q.pieces+' parts   ·   '+length(q.cell,a.prefs)+' per bay'+(a.priced?'   ·   '+q.hours+' h   ·   '+money(q.cost):''),32,491,26,q.status?wine:grey)
    this.row(537,[['Cancel',()=>this.go('build')],['Find space',()=>{if(!seekRun(a))this.notice('Move furniture to make room','error')}],['Install',()=>{if(installRun(a))this.go('inspect')},true,!!q.status]])
  }
  page_fitted(){
    const {r,set,choice,dim}=this.fitControls()
    this.pair(108,choice('Type','kind',runs),choice('Wall','side',walls.slice(0,4)))
    this.pair(200,dim('Total width','width',0.4,16),dim('Center offset','offset',-9,9))
    this.pair(292,['Bays',r.count,k=>set('count',r.count+k)],r.kind?dim('Height','height',0.7,this.a.r.h):['Upper cabinets',r.uppers?'With uppers':'Bases only',()=>set('uppers',!r.uppers)])
    this.row(387,[[r.kind?'Height & width':'Edit bays',()=>this.go('fitbays'),false,!!r.kind],['Finishes',()=>this.go('fitcolors')],['Link pieces',()=>set('linked',!r.linked),r.linked],['Turn model',()=>this.call(6,45),false,this.view!==3]])
    this.fitFooter()
  }
  page_fitbays(){
    const {r,set}=this.fitControls()
    this.pair(108,['Bay',r.index+1+' / '+r.count,k=>set('index',wrap(r.index+k,r.count))],['Unit',appliances[r.slots[r.index]],k=>set('slot',wrap(r.slots[r.index]+k,appliances.length))])
    this.text('Numbered left to right as you face the wall.',32,229,26,grey)
    const items=r.slots.slice(0,r.count)
    for(let i=0;i<items.length;i++){
      const j=i%6
      this.button(32+j*162,264+Math.floor(i/6)*68,150,61,(i+1)+' · '+appliances[items[i]],()=>set('index',i),i===r.index)
    }
    this.row(403,[['Back to layout',()=>this.go('fitted')],['Finishes',()=>this.go('fitcolors')]],61)
    this.fitFooter()
  }
  page_fitcolors(){
    const {r,set,choice}=this.fitControls()
    this.pair(107,['Collection',styles[r.style].name,k=>set('style',wrap(r.style+k,styles.length))],choice('Cabinets','finish',finishes))
    if(!r.kind)this.pair(199,['Worktop',finishes[r.stone-1],this.choose(r.stone,topChoices,n=>set('stone',n))],['Backsplash',r.tile?finishes[r.tile-1]:'None',k=>set('tile',wrap(r.tile+k,finishes.length+1))])
    const names=r.kind?['Finish','Hardware']:['Cabinets','Hardware','Worktop','Tile']
    const selected=clamp(this.fitChannel||0,0,names.length-1)
    const key=['paint','hardware','mineral','glaze'][selected]
    this.row(289,[...names.map((name,i)=>[name,()=>this.fitChannel=i,i===selected]),['Layout',()=>this.go('fitted')]],66)
    this.colors(374,r[key],col=>set(key,col))
    this.fitFooter()
  }
  page_projects(){
    const {a}=this,records=a.vault.list()
    this.row(108,[['New project',()=>this.go('modes'),true],['Remix current',()=>a.start({remix:a.plan,name:a.name+' · Remix'})],['Your firm',()=>this.go('firm')]])
    const page=this.paginate('projects',records,8,548,'Saved projects')
    page.forEach((r,i)=>{
      const x=32+i%2*486,y=198+Math.floor(i/2)*86
      this.button(x,y,474,75,r.name+(r.settlement?' · '+r.settlement.score+'/100':''),()=>r===a.record?this.go('home'):a.start({},r),a.record===r)
    })
  }
  page_modes(){
    this.text('New project',32,145,40,wine)
    const entries=modes.map(m=>[m.name,()=>{
      if(m.id===8)return this.reviewOffer(daily())
      this.mode=m.id
      const choices=propertiesFor(this.mode)
      this.address=Math.max(0,choices.findIndex(p=>!canStart(m.id,p,this.a.firm)))
      this.style=choices[this.address].style
      this.variant=[1,9,10].includes(m.id)?1:m.id===5?2:0
      this.seed=[1,5,9,10].includes(m.id)?0:newSeed()
      this.go('offer')
    }])
    entries.push(['Monthly theme',()=>this.a.start(competition().settings)])
    entries.forEach(([name,fn],i)=>this.button(32+(i%2)*486,188+Math.floor(i/2)*70,474,61,name,fn))
  }
  reviewOffer(options){
    this.offer=options
    this.proposal=this.a.g.offer(options)
    this.go('meeting')
  }
  page_meeting(){
    const {a,offer:o,proposal:b}=this,c=clients[b.client],site=properties[o.property]
    const daily=o.mode===8,flip=o.mode===2
    this.text(c.name+'    ·    '+site.name,32,135,34,wine)
    this.text(money(b.budget)+' budget    ·    '+b.days+' days    ·    '+styles[o.style].name,32,190,27)
    this.paragraph('“'+c.brief+'”',248,955,33,3)
    this.text(b.needs.map(q=>q.count+' × '+categories[q.tag]).join('    ·    '),32,353,25,wine)
    const condition=[4,8].includes(o.mode)?challenges[b.theme]:null
    this.paragraph(flip?'Purchase '+money(b.acquisition)+' with '+money(Math.floor(b.acquisition/8))+' from your studio.':condition?condition.title+' · '+condition.detail:c.detail,416,940,32,3)
    this.row(524,[['Back',()=>this.go(daily?'modes':'offer')],[flip?'Buy property':daily?'Open daily':'Accept brief',()=>daily?a.openDaily():a.start(o),true]])
  }
  page_offer(){
    const {a}=this,m=this.mode,homes=propertiesFor(m),p=homes[this.address]
    const reason=canStart(m,p,a.firm)
    this.text(modes[m].name,32,144,39,wine)
    this.step(32,197,960,p.place,p.name+' · '+p.type,k=>{
      this.address=wrap(this.address+k,homes.length);this.style=homes[this.address].style
    })
    this.pair(298,['Style',styles[this.style].name,k=>this.style=wrap(this.style+k,styles.length)],
      ['Starting point',['Needs work','Furnished','Empty'][this.variant],k=>{if([1,9].includes(m))this.variant=wrap(this.variant+k,3)}])
    const receipt=m===2?'Deposit '+money(Math.floor(Math.floor(p.value*0.72)/8))+' · Studio cash '+money(a.firm.cash):modes[m].description
    this.paragraph(reason||receipt,431)
    this.row(525,[['Change mode',()=>this.go('modes')],['Shuffle',()=>{this.seed=newSeed();this.style=wrap(this.style+1,styles.length)}],[[1,5,9,10].includes(m)?'Begin':'Review brief',()=>{
      const settings={mode:m,property:p.id,style:this.style,variant:this.variant,seed:this.seed}
      return [1,5,9,10].includes(m)?a.start(settings):this.reviewOffer(settings)
    },true,!!reason]])
  }
  page_brief(){
    const {a}=this,r=a.report,p=a.plan,c=clients[p.client]
    if(!a.priced)return this.page_modes()
    const {src,row,col}=portraitTile(c.id)
    if(c.id<24&&this.face?.getAttribute('src')!==src){
      this.face=new Image()
      this.face.onload=this.refresh
      this.face.src=src
    }
    if(c.id<24&&this.face?.naturalWidth){
      const image=this.face,w=image.naturalWidth/4,h=image.naturalHeight/3
      this.ctx.save()
      this.ctx.beginPath()
      this.ctx.arc(69,137,36,0,2*Math.PI)
      this.ctx.clip()
      this.ctx.drawImage(image,col*w,row*h,w,h,33,101,72,72)
      this.ctx.restore()
    }
    this.text(c.name+'    ·    '+styles[p.style].name,124,139,32,wine,'left',864)
    this.paragraph('“'+c.brief+'”',197,950,32,3)
    const requests=facts(p)
    requests.forEach((q,i)=>this.button(32+(i%2)*486,283+Math.floor(i/2)*77,474,66,categories[q.tag]+'    '+q.have+' / '+q.count,()=>{
      a.filter={category:q.tag,style:p.style,form:0,query:'',stars:false}
      this.groups.catalog=0
      this.go('catalog')
    },q.have>=q.count,!a.editable))
    this.text(money(r.cost)+' of '+money(p.budget)+'    ·    '+r.hours+' / '+p.days*8+' h    ·    '+r.score+'/100',32,468,28,ink)
    this.row(519,[[p.complete?'Results':'Design review',()=>this.go('review'),true],['Personal touch',()=>this.go('details')],['Inspiration',()=>this.go('board')]])
  }
  page_details(){
    const {a}=this,r=a.report,p=a.plan,c=clients[p.client],theme=challenge(p,r)
    this.text('Personal touch    ·    '+roles[p.rooms[0].use_id],32,139,35,wine)
    this.paragraph(c.detail+' '+(r.personal===100?'Complete.':'Use a new or restored piece. Measure center to center.'),200,950,33,3)
    if(theme){
      this.text(theme.title+'    ·    '+(theme.done?'Complete':theme.progress),32,310,31,wine)
      this.paragraph(theme.detail+' Worth 15% of your score.',363,950,31,3)
    }else{
      this.text(p.complete?c.name:'Studio notes',32,310,31,wine)
      this.paragraph(p.complete?response(p,r):suggestion(p,r),363)
    }
    this.row(517,[['Back to brief',()=>this.go('brief')],['Design review',()=>this.go('review'),true],['Studio',()=>this.go('home')]])
  }
  page_review(){
    const {a}=this,r=a.report,p=a.plan,c=clients[p.client],flip=p.mode===2
    this.text('Design review    ·    '+r.score+' / 100',32,143,38,wine)
    this.button(667,109,325,64,p.complete?'Client response':'Personal touch',()=>this.go('details'))
    const scores=[['Client requests',r.requirements],['Function',r.function],['Aesthetics',r.beauty],['Budget and time',r.economy],['Client satisfaction',r.delight]]
    scores.forEach(([key,value],i)=>{
      const y=211+45*i
      this.text(key,32,y,26)
      this.box(340,y-6,552,14,sand,6)
      if(value>0)this.box(340,y-6,5.52*value,14,wine,6)
      this.text(value,984,y,26,ink,'right')
    })
    const fee=flip?'Profit '+moneyDelta(r.value-p.acquisition-r.cost):'Fee '+money(r.fee)
    this.text(fee+'    ·    +'+r.rep+' reputation'+(r.award?'    ·    '+awards[r.award]:''),32,458,27,wine)
    if(p.complete)this.row(521,[[a.status.before?'After':'Before',()=>a.op('before',+!a.status.before)],['Portfolio',()=>this.go('projects')],['Next job',()=>this.go('modes'),true]])
    else this.row(522,[['Keep editing',()=>this.go('brief')],...(flip?[['Cancel deal',()=>this.confirm('Cancel the purchase?','Recover 95% of your deposit.','Cancel deal',()=>{if(a.withdraw())this.go('firm')})]]:[]),
      [flip?'Sell home':'Present',()=>this.confirm(flip?'Sell this home?':'Present this design?','The finished design will be saved to your portfolio. You can continue to edit a copy in Creative.',flip?'Sell home':'Present',()=>{
        if(a.portfolio()){this.go('review');if(!flip)a.sound.review(a.report)}
      },!flip&&!this.ar&&p.changes?['Invite '+c.name.split(' ')[0]+' in',()=>this.visits.present()]:null),true,!a.editable]])
  }
  page_firm(){
    const {a}=this,f=a.firm
    this.text(studioNames[f.studio]+'    ·    '+money(f.cash),32,143,39,wine)
    this.text(f.reputation+' reputation   ·   '+f.projects+' projects   ·   '+f.awards+' awards   ·   '+f.designs+' signatures',32,201,25,grey)
    const employed=teams.filter((_,i)=>f.team&(1<<i)).length
    teams.forEach(([name,reason,cost],i)=>{
      const hired=!!(f.team&(1<<i))
      const y=248+i*82
      this.text(name,32,y+31,26,ink,'left',227)
      this.text(reason,244,y+31,22,grey,'left',475)
      this.button(738,y,254,66,hired?'Hired':money(cost),()=>this.confirm('Hire '+name+'?',reason,'Hire · '+money(cost),()=>a.op('invest',i)),false,hired||employed>=f.studio+1||f.cash<cost)
    })
    const amount=expansionCosts[f.studio]
    this.row(516,[[amount?'Expand · '+money(amount):'Fully expanded',()=>this.confirm('Expand the studio?','Increase your fee and make room for another member of the team.','Expand · '+money(amount),()=>a.op('invest',3)),true,!amount||f.cash<amount],['Find work',()=>this.go('modes')],['Collection',()=>this.go('board')]])
  }
  keep(kind){
    const {a}=this,all=kind==='all',v=a.selected
    const layout=a.collectLayout(all),{pieces}=layout
    if(!pieces.length)return this.notice('No pieces to save','error')
    const group=pieces.length>1||all
    const name=group?a.name+' grouping':pieceName(a.plan,v)
    const save=()=>{
      a.library[group?'arrangements':'signatures'].push(documentFor(group?'arrangement':'piece',name,{...layout,link:!all&&group}))
      a.savePrefs()
      this.notice('Saved on your design board')
    }
    if(kind==='signature'){
      if(group)return this.notice('Ungroup to register one piece')
      return this.confirm('Register '+name+'?','Requires a studio. Each registered piece adds $90 to the base fee of future commissions.','Register · $850',()=>{if(a.op('invest',4))save()})
    }
    save()
  }
  page_scheme(){
    const {a}=this,q=a.scheme,r=tryScheme(a)
    const choices=sources(a),which=choices.findIndex(s=>s.id===q.source)
    const pick=(key,n)=>changeScheme(a,key,n)
    this.step(32,110,960,'Palette',choices[which].name,k=>pick('source',choices[wrap(which+k,choices.length)].id))
    q.samples.forEach((s,i)=>{
      const x=32+162*i
      this.button(x,203,150,79,['Fabric','Accent','Wood','Metal','Stone','Walls'][i],()=>{q.selected=i;this.go('schemeDetail')})
      this.box(x+5,207,140,16,color(s.color),8)
    })
    this.row(299,[[q.whole?'Whole home':'This room',()=>pick('whole',!q.whole),q.whole],[q.materials?'Materials':'Colors only',()=>pick('materials',!q.materials),q.materials],['Settings',()=>this.go('schemeDetail')]])
    this.row(382,[[q.show?'See original':'See preview',()=>pick('show',!q.show)],['Save palette',()=>{
      a.library.palettes.push(documentFor('palette',a.name+' · '+choices[which].name,{samples:structuredClone(q.samples)}))
      a.savePrefs();this.notice('Saved to board')
    }]])
    const ready=r.status===0||r.status===4
    const summary=ready?r.pieces+' pieces · '+r.surfaces+' surfaces'+(a.priced?' · '+moneyDelta(r.cost)+' · '+r.hours+' h':''):''
    this.text(r.message||summary,512,495,26,r.status?wine:ink,'center',940)
    this.row(541,[['Cancel',()=>this.go('board')],['Apply palette',()=>applyScheme(a),true,!!r.status||!r.shown]],68)
  }
  page_schemeDetail(){
    const {a}=this,q=a.scheme
    tryScheme(a)
    const apply=(key,k)=>changeScheme(a,key,k)
    const list=schemeSamples(a),c=q.samples[q.selected]
    const chip=list.findIndex(s=>s.finish===c.finish&&s.color===c.color)
    this.pair(108,['Palette slot',channels[q.selected],k=>apply('selected',wrap(q.selected+k,6))],['Sample',list[chip].name,k=>apply('sample',wrap(chip+k,list.length))])
    this.pair(200,['Accent wall',q.feature?walls[q.feature-1]:'None',k=>apply('feature',wrap(q.feature+k,5))],['Material',finishes[c.finish],k=>{q.materials=true;apply('finish',wrap(c.finish+k,finishes.length))}])
    this.colors(296,c.color,n=>apply('color',n))
    const rows=groups.map((group,i)=>[group,()=>apply('group-'+i),!!(q.mask&(1<<i))])
    this.row(380,rows.slice(0,3),68)
    this.row(460,rows.slice(3),68)
    this.row(541,[['Back',()=>this.go('scheme')],['Use current finish',()=>{
      q.samples[q.selected]={finish:a.brush.finish,color:a.brush.color};q.show=true;this.refresh()
    }]],68)
  }
  page_board(){
    const {a}=this,l=a.library
    this.row(109,[['Save arrangement',()=>this.keep('all')],['Saved pieces',()=>this.go('recipes')],['Inventory',()=>this.go('inventory')]])
    this.button(32,195,299,63,'Mood board',async()=>{
      const {ImmersiveMood}=await import('./xr-mood.js')
      if(this.page!=='board'||!this.a.xr)return
      this.mood=new ImmersiveMood(this)
      this.go('mood')
    })
    this.button(344,195,321,63,'Try a palette',()=>openScheme(a),false,!a.editable)
    this.button(678,195,314,63,'Workshop',()=>this.beginWorkshop(),true,!a.editable)
    this.colors(272,a.brush.color,c=>{a.brush.color=c;this.preferences();if(a.editable)this.go('surface')})
    this.text('Material samples',32,387,27,ink)
    const samples=this.paginate('samples',l.samples,4,546,'Board')
    if(!samples.length)this.text('Pin a finish to add it here.',32,460,26,grey)
    samples.forEach((s,i)=>{
      const x=32+243*i
      this.button(x,426,231,95,finishes[s.finish],()=>{Object.assign(a.brush,s);this.preferences();if(a.editable)this.go('surface')})
      this.box(x+6,429,219,18,color(s.color),8)
    })
  }
  page_recipes(){
    const {a}=this,l=a.library
    this.text('My collection',32,145,37,wine)
    const list=[...l.signatures,...l.arrangements,...l.favorites.map(id=>({name:productName(id),sku:id}))]
    if(!list.length)this.paragraph('Save a piece, a room arrangement or a signature design to use it in a new project.',240)
    this.paginate('recipes',list,8,540,'Collection').forEach((d,i)=>{
      this.button(32+i%2*486,176+Math.floor(i/2)*86,474,74,d.name,()=>{
        if(d.sku!==undefined){if(a.buy(d.sku))this.go('inspect')}
        else if(d.kind==='piece'){if(a.applyLayout(d))this.go('inspect')}
        else this.confirm('Replace furniture?','Install the saved arrangement at current catalog prices. Locked furniture stays.','Install',()=>{if(a.applyLayout(d,true))this.go('inspect')})
      },false,!a.editable)
    })
  }
  setting(key,value){
    const {a}=this
    a.prefs[key]=value
    if(audioPrefs.includes(key))a.sound.update()
    this.preferences()
    if(key==='xrScale')this.call(9)
    a.savePrefs()
  }
  page_comfort(){
    const {a,quality}=this,p=a.prefs
    const step=(key,values)=>this.choose(p[key],values,v=>this.setting(key,v))
    a.g.command('xr',26)
    const eye=a.g.args[2]
    this.pair(102,['Turning',p.turn?'Snap '+p.turn+'°':'Smooth',step('turn',[30,45,0])],['Walking',p.pace?p.pace+' m/s':'Teleport only',step('pace',[0,0.9,1.4,2,2.8])])
    this.pair(193,['Eye height',(p.eye?'':'Auto  ·  ')+length(p.eye||eye,p),k=>this.setting('eye',range(p.eye||Math.round(eye*20)/20,k,0.05,0.6,2.4))],['Arm reach',Math.round(p.arm*100)+'%',k=>this.setting('arm',range(p.arm,k,0.25,1,2.5))])
    this.pair(284,['Pointer length',p.reach+' m',k=>this.setting('reach',range(p.reach,k,2,2,30))],['Snap',p.snap?p.snap*100+' cm':'Free',step('snap',gridSteps)])
    this.pair(375,['Tablet size',Math.round(p.xrScale*100)+'%',k=>this.setting('xrScale',range(p.xrScale,k,0.05,0.75,1.3))],['View while walking',p.edges?'Soft edges':'Full',()=>this.setting('edges',!p.edges)])
    this.row(466,[['Auto height',()=>this.setting('eye',0),!p.eye],['Align edges',()=>this.setting('align',!p.align),p.align],['Sounds',()=>this.setting('sound',!p.sound),p.sound],['Atmosphere',()=>this.setting('air',!p.air),!!p.air],['Quick paint',()=>this.setting('quickPaint',!p.quickPaint),!!p.quickPaint]],66)
    this.text(Math.round(quality.fps)+' FPS    ·    '+(this.xr.refreshHz?Math.round(this.xr.refreshHz)+' Hz':'Auto refresh')+'    ·    '+Math.round(quality.scale*100)+'% resolution',33,560,26,wine)
    this.button(740,542,252,68,'Audio mix',()=>this.go('audio'))
  }
  page_audio(){
    const p=this.a.prefs
    const volume=(key,title)=>[title,p[key]?p[key]+'%':'Muted',k=>this.setting(key,range(p[key],k,5,0,100))]
    const toggle=(key,title)=>[title,()=>this.setting(key,!p[key]),p[key]]
    this.text('Audio mix',32,141,38,wine)
    this.pair(180,volume('music','Music'),volume('voice','Voices'))
    this.step(32,276,474,...volume('effects','Effects'))
    this.button(518,276,474,82,p.sound?'Mute all sound':'Enable sound',()=>this.setting('sound',!p.sound),p.sound)
    this.row(373,[toggle('ambient','Ambient soundscape'),toggle('air','Headset atmosphere')])
    this.text('Client and studio partner captions stay on.',32,494,28,grey)
    this.row(532,[['Back to comfort',()=>this.go('comfort')],['Studio',()=>this.go('home')]])
  }
  page_mixed(){
    const {a}=this
    const ok=!a.g.command('xr',11)
    const [w,d,n,samples,h,id]=a.g.args
    this.text('Your room    ·    '+n+' mapped surfaces',32,140,36,wine)
    const fits=ok&&w>=2&&w<=18&&d>=2&&d<=18
    const measure=use=>{
      this.dimensions={width:use?rounded(w):4.5,depth:use?rounded(d):4,height:h&&use?rounded(h):2.7,role:0,anchor:use?id:0,inferred:!!(h&&use)}
      this.increment=0.1
      this.go('space')
    }
    this.paragraph(ok?'Floor bounds '+length(w,a.prefs)+' × '+length(d,a.prefs)+'. '+(fits?'Check dimensions before saving.':'Enter a room between 2 and 18 m per side.'):'No floor found. Enter your dimensions or continue with manual placement.',195,957,33,2)
    this.row(264,[[fits?'Create from floor':'Create manually',()=>measure(fits),true],['Use floor',()=>{if(this.view!==4)this.call(5);this.call(12)},false,!ok],['Alignment',()=>{if(this.view!==4)this.call(5);this.go('alignment')}]])
    this.row(351,[['Paint real surface',()=>{if(this.view!==4)this.call(5);this.use(5)},false,this.planes===0],['Clear previews · '+samples,()=>this.call(8)],['Finishes',()=>this.go('surface'),false,!a.editable]])
    this.row(438,[['New furniture',()=>this.go('catalog'),false,!a.editable],['Select',()=>this.use(0)],['Dollhouse',()=>this.call(4)]])
    this.text('Tracked surfaces stay in this session. Keep the real space clear.',32,573,24,grey)
  }
  page_space(){
    const {a,dimensions:v}=this
    const side=(label,key,min=2,max=18)=>[label,length(v[key],a.prefs),k=>v[key]=range(v[key],k,this.increment,min,max)]
    this.text(v.anchor?'Review floor estimate':'Set your dimensions',32,141,37,wine)
    this.pair(183,side('Width','width'),side('Depth','depth'))
    this.pair(279,side(v.inferred?'Ceiling estimate':'Ceiling height','height',2.35,6),['Room type',roles[v.role],k=>v.role=wrap(v.role+k,roles.length)])
    this.row(374,[[this.increment===0.1?'Steps of 10 cm':'Steps of 1 cm',()=>this.increment=this.increment===0.1?0.01:0.1],[v.anchor?'Use manual origin':'Manual origin',()=>{v.anchor=0},false,!v.anchor]],64)
    this.paragraph('Save just these dimensions in a new rectangular Creative room. Your current project stays in the library.',465,939,32,2)
    this.row(542,[['Cancel',()=>this.go('mixed')],['Create room',()=>a.start({concept:v}).then(ok=>{if(ok)this.notice('Room created','ok')}),true]],66)
  }
  page_alignment(){
    const offset=(x,y,z,turn)=>this.a.g.command('xr',18,x,y,z,turn)
    this.text('Align your design',32,141,36,wine)
    this.paragraph('Move all furniture together at real scale. Adjustments apply to this session only.',199,938,34,2)
    this.row(268,[['Left 10 cm',()=>offset(-0.1,0,0,0)],['Right 10 cm',()=>offset(0.1,0,0,0)],['Nearer',()=>offset(0,0,0.1,0)],['Farther',()=>offset(0,0,-0.1,0)]])
    this.row(354,[['Turn left 5°',()=>offset(0,0,0,5)],['Turn right 5°',()=>offset(0,0,0,-5)],['Up 2 cm',()=>offset(0,0.02,0,0)],['Down 2 cm',()=>offset(0,-0.02,0,0)]])
    this.row(440,[['Quarter turn',()=>offset(0,0,0,-90)],['Center in front',()=>this.call(13)],['Reset',()=>this.call(1)]])
    this.row(527,[['Back to room',()=>this.go('mixed')],['Hide menu',()=>this.call(2,0),true]])
  }
}
