import {Collage,template,pickCard,sheet,labelForCard,newCard,position,constrain,boardSamples} from './mood.js'
import {mediaBank,paintBoard} from './mood-paint.js'
import {color} from './ui.js'

export class ImmersiveMood{
  constructor(ui){
    const {a}=ui
    this.ui=ui
    this.record=a.record
    this.pictures=new Map()
    this.state=new Collage(a.record.mood||template(a.record),board=>{
      if(a.record!==this.record)return
      a.record.mood=structuredClone(board)
      a.save()
    })
    this.moving=false
    this.bank=mediaBank(this.pictures,ui.refresh)
    this.canvas=document.createElement('canvas')
    this.canvas.width=1008;this.canvas.height=700
    if(this.state.board.cards.some(c=>c.kind==='photo')){
      a.vault.pictures().then(items=>{
        if(this.closed)return
        for(const p of items)this.pictures.set(p.id,p)
        this.bank.prune({cards:[]})
        ui.refresh()
      }).catch(()=>ui.notice('Photo unavailable'))
    }
  }
  close(){
    this.closed=true
    this.pictures.clear()
    this.bank.close()
  }
  get past(){return this.state.past}
  get future(){return this.state.future}
  history(redo){this.moving=false;this.state.step(redo)}
  select(x,y){
    const s=this.state
    if(s.card&&this.moving){
      s.change(c=>{c.x=x;c.y=y;position(c,s.board,s.index)})
      this.moving=false
    }else s.index=pickCard(s.board,x,y)
  }
  paint(){
    const {state:s,ui}=this,{a}=ui,c=s.card
    const x=28,y=114,w=700,h=w*sheet.h/sheet.w
    ui.box(x-5,y-5,w+10,h+10,'#d3c5b6',5)
    this.bank.prune(s.board)
    paintBoard(this.canvas,s.board,this.bank,s.index)
    ui.ctx.drawImage(this.canvas,x,y,w,h)
    ui.targets.push({x,y,w,h,label:'Mood board',hit:(u,v)=>this.select((u-x)/w*sheet.w,(v-y)/h*sheet.h)})
    const btn=(slot,title,fn,chosen=false,disabled=false)=>ui.button(746,109+slot*73,246,65,title,fn,chosen,disabled)
    if(!c){
      btn(0,'Back to board',()=>ui.go('board'))
      btn(1,'Pin finish',()=>s.add([newCard({kind:'sample',color:a.brush.color,finish:a.brush.finish},740,422,230)])||ui.notice('Board is full'))
      btn(2,'Pin piece',()=>s.add([newCard({kind:'piece',key:a.selected.sku},740,422,354)])||ui.notice('Board is full'),false,!a.selected||!!a.selected.model)
      btn(3,'Save colors',()=>{
        for(const chip of boardSamples(s.board)){
          if(!a.library.samples.some(p=>p.color===chip.color&&p.finish===chip.finish))a.library.samples.push(chip)
        }
        a.library.samples=a.library.samples.slice(-36)
        a.savePrefs()
        ui.notice('Material samples saved')
      },false,!boardSamples(s.board).length)
      btn(4,'Collection',()=>s.change(()=>s.board=template(a.record)))
      btn(5,'Collage',()=>s.change(()=>s.board=template(a.record,1)))
      ui.text('Select a card',869,580,25,'#75213c','center',230)
    }else{
      ui.text(labelForCard(c),869,139,28,'#75213c','center',235)
      btn(1,this.moving?'Choose position':'Move card',()=>this.moving=!this.moving,this.moving)
      for(const [i,label,field,by] of [[2,'Size','w',30],[3,'Angle','rotation',5]]){
        const change=n=>s.change(card=>{card[field]+=n*by;constrain(card)})
        const v=109+i*73
        ui.button(746,v,65,65,'−',()=>change(-1))
        ui.text(label,868,v+33,23,'#322920','center',98)
        ui.button(927,v,65,65,'+',()=>change(1))
      }
      if(c.kind==='piece')btn(4,'Place piece',()=>{if(a.buy(c.key))ui.go('inspect')},true,!a.editable)
      else if(c.kind==='sample'){
        btn(4,'Use '+color(c.color),()=>{a.brush.color=c.color;a.brush.finish=c.finish;ui.preferences();ui.go('surface')},true,!a.editable)
      }else btn(4,'Bring forward',()=>s.reorder(1),false,s.index===s.board.cards.length-1)
      btn(5,'Remove card',()=>{this.moving=false;s.remove()})
      btn(6,'Done',()=>{this.moving=false;s.index=-1})
    }
  }
}
