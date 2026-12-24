import { families, finishes, unpack, sku } from '../../content/catalog.mjs'
import { templates, channels, shapes, blankPart } from '../../content/workshop.mjs'
import { money } from './ui.js'
import { messages } from './studio.js'
import { customDocument, attributes, designOf, duplicatePart, templateDesign, payload } from './models.js'

const cycle=(k,n)=>(k%n+n)%n
const cm=n=>+(n*100).toFixed(1)+' cm'
const limited=(x,min,max)=>Math.min(max,Math.max(min,+x.toFixed(4)))

// The preview lives in Blood. The panel only holds the editable recipe and
// drafts. A trial never reserves a catalog item or spends a client's budget.
export class ImmersiveWorkshop {
  constructor(a,installed=false){
    this.a=a
    this.past=[]
    this.future=[]
    this.increment=0.01
    this.show=false
    const v=installed&&a.selected
    this.state={template:v?-1:0,index:0,design:v?designOf(v,a.plan.models[v.model-1]):templateDesign(a.g,0),target:v?.id||0}
    this.preview()
  }
  get design(){return this.state.design}
  get part(){return this.design.parts[this.state.index]}
  get replacing(){return !!this.state.target}
  preview(){
    if(this.replacing&&(this.a.selected?.id!==this.state.target||this.a.selected.locked))return this.code=6
    this.code=this.a.g.write({...payload(this.design),selected:this.show?this.state.index+1:0,find:!this.replacing},this.replacing?10:9)
    return this.code
  }
  edit(change,measure=true){
    const next=structuredClone(this.state)
    change(next.design.parts[next.index],next)
    if(measure){
      const code=this.a.g.write({...payload(next.design),auto_size:true},7)
      if(code){this.a.fail(code);return false}
      next.design.piece=attributes(this.a.g.read(4))
    }
    this.past.push(this.state)
    if(this.past.length>64)this.past.shift()
    this.future.length=0
    this.state=next
    this.preview()
    return true
  }
  history(redo=false){
    const from=redo?this.future:this.past,to=redo?this.past:this.future
    if(!from.length)return
    to.push(this.state)
    this.state=from.pop()
    this.preview()
  }
  setTemplate(k){
    this.show=false
    this.edit((p,n)=>{
      n.template=cycle(n.template+k,templates.length)
      n.index=n.target=0
      n.design=templateDesign(this.a.g,n.template)
    },false)
  }
  select(k){
    this.state.index=cycle(this.state.index+k,this.design.parts.length)
    this.show=true
    this.preview()
  }
  save(){
    this.a.library.signatures.push(customDocument(this.design))
    this.a.savePrefs()
  }
  install(){
    if(this.preview())return this.a.fail(this.code)
    const code=this.a.g.write({...payload(this.design),find:!this.replacing},this.replacing?8:4)
    if(code)return this.a.fail(code)
    this.a.sync('arrange')
    return true
  }
  close(){this.a.g.command('endFitting')}
}

export function workshopPanel(m,page){
  const b=m.bench,d=b.design,v=d.piece,p=b.part,s=b.state
  const count=d.parts.length,full=count>=48
  const tabs=[['workshop','Design'],['workshape','Part'],['workmove','Position'],['workfinish','Material']]
  const move=(k,key,amount=b.increment,min=-12,max=12)=>b.edit(q=>q[key]=limited(q[key]+k*amount,min,max))
  const dim=(name,key,limit=16)=>[name,cm(p[key]),k=>move(k,key,b.increment,0.002,limit)]
  const slot=['Editing part',s.index+1+' / '+count,k=>b.select(k)]
  const turn=(name,key)=>[name,p[key]+'°',k=>move(k,key,5,-360,360)]
  m.row(108,tabs.map(([to,label])=>[label,()=>{b.show=to!=='workshop';b.preview();m.go(to)},page===to]),61)
  if(page==='workshop'){
    const type=unpack(v.sku)
    const info=m.a.g.info(v.sku)
    const status=b.code?messages[b.code]:[v.w,v.h,v.d].map(cm).join(' × ')+(m.a.priced?'    ·    '+money(info.price):'')
    if(b.replacing)m.text(d.name,32,222,33,'#812842','left',940)
    else m.step(32,181,960,'Starting design',templates[s.template].name,k=>b.setTemplate(k))
    m.text(status,32,297,27,b.code?'#942c35':'#706257','left',945)
    m.pair(335,slot,b.replacing?['Collection finish',finishes[v.finish],k=>b.edit((p,n)=>n.design.piece.finish=cycle(v.finish+k,finishes.length),false)]:
      ['Furniture type',families[type.family].name,k=>b.edit((p,n)=>n.design.piece.sku=sku(cycle(type.family+k,families.length),type.style,type.form),false)])
    m.row(439,[['Save to board',()=>{b.save();m.notice('Saved to your board')}],[m.view===3?'Life size':'Dollhouse',()=>{m.call(m.view===3?m.ar?5:3:4);b.preview()}],['Cancel',()=>m.go('board')]],66)
  }else if(page==='workshape'){
    m.pair(181,slot,['Shape',shapes[p.shape],k=>b.edit(q=>{q.shape=cycle(p.shape+k,shapes.length);if(q.shape===1&&!q.radius)q.radius=0.01})])
    m.pair(272,dim('Width','w'),dim('Depth','d'))
    m.pair(363,dim('Height','h',6),['Edge radius',cm(p.radius),k=>move(k,'radius',0.002,0,2)])
    const add=kind=>b.edit((q,n)=>{
      n.design.parts.push(kind==='new'?{...blankPart(),x:q.x,z:q.z,y:q.y+q.h/2+0.1}:duplicatePart(q,kind==='mirror'))
      n.index=n.design.parts.length-1
    })
    m.row(453,[['Add',()=>add('new'),false,full],['Copy',()=>add('copy'),false,full],['Mirror',()=>add('mirror'),false,full],
      ['Delete',()=>b.edit((q,n)=>{n.design.parts.splice(n.index,1);n.index=Math.max(0,n.index-1)}),false,count<2]],62)
  }else if(page==='workmove'){
    const location=(name,key)=>[name,cm(p[key]),k=>move(k,key)]
    const steps=[0.001,0.005,0.01,0.05,0.1,0.25]
    m.pair(180,slot,['Step',cm(b.increment),m.choose(b.increment,steps,x=>b.increment=x)])
    m.pair(268,location('Across','x'),location('Depth','z'))
    m.pair(356,location('Up','y'),turn('Yaw','yaw'))
    m.pair(444,turn('Pitch','pitch'),turn('Roll','roll'))
  }else{
    const all=[99,...finishes.keys()]
    m.pair(181,slot,['Colour channel',channels[p.channel],k=>b.edit(q=>q.channel=cycle(p.channel+k,channels.length),false)])
    m.pair(272,['Part finish',finishes[p.finish]||'Main',m.choose(p.finish,all,x=>b.edit(q=>q.finish=x,false))],
      ['Main finish',finishes[v.finish],k=>b.edit((q,n)=>n.design.piece.finish=cycle(v.finish+k,finishes.length),false)])
    if(p.channel===4)m.pair(387,['Power',v.power+'%',k=>b.edit((q,n)=>n.design.piece.power=limited(v.power+k*5,0,100),false)],['Temperature',v.kelvin+' K',k=>b.edit((q,n)=>n.design.piece.kelvin=limited(v.kelvin+k*200,1800,7000),false)])
    else{
      const key=['color','accent','metal'][p.channel]
      m.text(channels[p.channel]+' colour',32,393,24)
      m.colors(424,key?v[key]:p.color,value=>b.edit((q,n)=>{if(key)n.design.piece[key]=value;else q.color=value},false))
    }
  }
  m.row(542,[[b.show?'Hide highlight':'Highlight',()=>{b.show=!b.show;b.preview()},b.show],
    [b.code?'Check fit':'Preview',()=>{b.preview();if(b.code)m.notice(messages[b.code],'error');else m.call(2,0)}],
    [b.replacing?'Update piece':'Add to room',()=>{if(b.install())m.go('inspect')},true,!!b.code||!m.a.editable]],66)
}
