import { categories, families, finishes, styles, unpack } from '../../content/catalog.mjs'
import { money } from './ui.js'
import { clock, length } from './workspace.js'
import { lessonText, steps, hints } from './lesson-text.js'

const wine='#73243a',deep='#4f1727',ink='#322920',paper='#fffaf1',gold='#e6bd7c',grey='#6b5d52'
const serif='Instrument, serif',sans='Manrope, sans-serif'

const FITTING=1,PAINTING=7

/** The printed parts of the room: lesson cards, notices, price tags and nameplates. One sheet of
 * 1024 pixels holds them all and is sent to the GPU only when a word on it changes. */
export class Signs {
  constructor(menu){
    this.menu=menu
    this.canvas=document.createElement('canvas')
    this.canvas.width=this.canvas.height=1024
    this.ctx=this.canvas.getContext('2d')
    this.parts=new Map()
    this.next=0
  }
  text(value,x,y,size,fill,max,{align='left',font=sans,weight=650}={}){
    const c=this.ctx
    c.font=weight+' '+size+'px '+font
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=fill
    c.fillText(value,x,y,max)
  }
  lines(value,size,width,font=sans,weight=600){
    const c=this.ctx
    c.font=weight+' '+size+'px '+font
    const out=['']
    for(const word of value.split(' ')){
      const last=out[out.length-1],next=last?last+' '+word:word
      if(last&&c.measureText(next).width>width)out.push(word)
      else out[out.length-1]=next
    }
    return out
  }
  plate(x,y,w,h,r,fill,edge){
    const c=this.ctx
    c.beginPath();c.roundRect(x,y,w,h,r)
    c.fillStyle=fill;c.fill()
    if(edge){c.lineWidth=3;c.strokeStyle=edge;c.stroke()}
  }
  /** Redraws one rectangle of the sheet if its words are new. */
  part(name,key,x,y,w,h,draw){
    if(this.parts.get(name)===key)return
    this.parts.set(name,key)
    const c=this.ctx
    c.clearRect(x,y,w,h)
    if(key){
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
      draw(c)
      c.restore()
    }
    this.dirty=true
  }
  label(i,first='',second='',light=false){
    const x=i%4*256,y=512+Math.floor(i/4)*64
    this.part(i,first?first+'|'+second+'|'+light:'',x,y,256,64,()=>{
      this.plate(x+5,y+5,246,54,13,light?paper:wine,light?'#d9c3a2':gold)
      const fill=light?ink:'#fff4e2'
      if(second){
        this.text(first,x+128,y+23,23,fill,228,{align:'center',weight:750})
        this.text(second,x+128,y+45,19,light?wine:gold,228,{align:'center',weight:750})
      }else this.text(first,x+128,y+33,28,fill,226,{align:'center',weight:750})
    })
  }
  card(state,time){
    const {menu}=this,{a}=menu
    const {on,step,phase,hands,skip}=state
    const t=on?lessonText(step,phase,hands):null
    const share=step===PAINTING?Math.min(1,(menu.painted||0)/0.56):0
    const hint=t&&time>14?hints[step]:''
    this.part('card',t?[step,phase,hands,skip,Math.round(share*20),hint].join():'',0,0,1024,420,c=>{
      this.plate(6,6,1012,408,34,paper,'#d8bd92')
      c.save();c.beginPath();c.roundRect(6,6,286,408,[34,0,0,34]);c.clip()
      c.fillStyle=wine;c.fillRect(0,0,292,420)
      this.art(t.art,hands,149,205)
      c.restore()
      this.text('Your first day   ·   '+(step+1)+' of '+steps.length,334,57,27,wine,650,{weight:750})
      this.text(t.title,331,122,71,ink,660,{font:serif,weight:400})
      this.lines(t.body,36,640).slice(0,3).forEach((s,i)=>this.text(s,334,194+i*46,36,grey,650,{weight:600}))
      if(step===PAINTING){
        this.plate(334,338,640,17,8,'#e8dcc8')
        if(share>0)this.plate(334,338,Math.max(17,640*share),17,8,wine)
      }else if(hint)this.text(hint,334,337,27,wine,640,{weight:650})
      for(let i=0;i<steps.length;i++){
        c.beginPath();c.arc(343+i*46,383,i===step?9:6,0,7)
        c.fillStyle=i<=step?wine:'#dccbb2';c.fill()
      }
    })
  }
  /** The gesture of a step, drawn rather than described. */
  art(kind,hands,x,y){
    const c=this.ctx
    c.save();c.translate(x,y)
    c.lineCap=c.lineJoin='round'
    const line=(points,width,stroke)=>{c.beginPath();points.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
    const arc=(r,from,to,flip)=>{
      c.beginPath();c.arc(0,0,r,from,to);c.lineWidth=9;c.strokeStyle=gold;c.stroke()
      const end=flip?from:to,d=flip?-1:1,px=r*Math.cos(end),py=r*Math.sin(end),q=end+d*Math.PI/2
      for(const k of [-.62,.62])line([[px,py],[px-25*Math.cos(q+k),py-25*Math.sin(q+k)]],9,gold)
    }
    if(hands){
      // A pinching hand from the side.
      c.save();c.rotate(-.18)
      line([[42,74],[30,22],[-8,-24],[-52,-20],[-68,8]],29,paper)
      line([[28,60],[-12,42],[-52,26]],29,paper)
      line([[64,66],[70,4],[38,-34]],25,'#ecdcc3')
      line([[82,70],[96,12],[74,-22]],23,'#dfcbab')
      line([[56,122],[58,78]],74,paper)
      line([[42,128],[78,128]],20,gold)
      c.beginPath();c.arc(-76,19,15,0,7);c.fillStyle=gold;c.fill()
      c.restore()
    }else{
      c.save();c.rotate(.24)
      c.beginPath();c.ellipse(0,-42,62,49,0,0,7);c.fillStyle=paper;c.fill()
      line([[4,-6],[16,96]],50,paper)
      c.beginPath();c.arc(-17,-56,16,0,7);c.fillStyle=deep;c.fill()
      for(const [a,b] of [[20,-68],[31,-41]]){c.beginPath();c.arc(a,b,8,0,7);c.fillStyle='#cdb692';c.fill()}
      line([[-55,-30],[-66,-4],[-55,16]],22,gold)
      c.restore()
      if(kind==='trigger'){line([[-124,-14],[-95,-14]],9,gold);line([[-118,-50],[-96,-38]],9,gold);line([[-118,22],[-96,10]],9,gold)}
    }
    if(kind==='twist')arc(116,-2.6,-.55)
    if(kind==='stick'){line([[0,-164],[0,-112]],9,gold);line([[-18,-146],[0,-164],[18,-146]],9,gold)}
    if(kind==='swing')arc(118,-2.75,-1.2,true)
    if(kind==='sweep'){line([[-92,-134],[92,-134]],9,gold);line([[70,-152],[92,-134],[70,-116]],9,gold);line([[-70,-152],[-92,-134],[-70,-116]],9,gold)}
    if(kind==='dip'){line([[0,-162],[0,-112]],9,gold);line([[-18,-130],[0,-112],[18,-130]],9,gold)}
    if(kind==='arc')arc(122,-2.5,-.5)
    c.restore()
  }
  frame(state,now){
    const {menu}=this,{a}=menu
    // The sun and the tape measure change every frame. Print them a few times a second.
    if(now<this.next&&!menu.urgent)return
    this.next=now+140
    menu.urgent=false
    if(state.on||menu.lessonStep!==undefined){
      a.g.command('xr',21)
      this.card(state,a.g.args[3])
    }
    const tip=menu.tip&&!menu.visible?menu.tip:''
    this.part('toast',tip&&tip+menu.error,0,420,1024,92,()=>{
      this.plate(12,428,1000,76,38,menu.error?'#8d2540':'#41563f','#f3dcb2')
      this.text(tip,512,467,35,'#fffaf0',930,{align:'center',weight:700})
    })
    const lean=state.on
    this.label(0,state.view===3?'Step inside':'Dollhouse')
    this.label(1,state.shelf?'Close':'Catalogue')
    this.label(2,'Hammer');this.label(3,'Paint')
    this.label(4,'Measure');this.label(5,'Tablet')
    if(state.view!==3){a.g.command('status');this.label(9,clock(a.g.args[8]),'',true)}
    this.label(10,lean?(state.skip?'Press again to skip':'Skip tutorial'):'')
    if(state.on&&state.step===FITTING){
      a.g.command('xr',26)
      const [,arm,eye]=a.g.args
      this.label(25,'Eye height',length(eye,a.prefs))
      this.label(26,'Arm reach',Math.round(arm*100)+'%')
      this.label(27,'It fits')
    }
    if(state.shelf){
      a.g.command('xr',20)
      const v=[...a.g.args]
      this.label(11,categories[v[1]])
      this.label(12,v[3]>1?(v[2]+1)+' of '+v[3]:'One page')
      this.label(13,styles[v[4]].name)
      for(let i=0;i<8;i++){
        const id=v[8+i]
        if(id<0){this.label(14+i);continue}
        const info=a.g.info(id),locked=a.plan.mode===0&&a.status.tier<info.tier
        this.label(14+i,families[unpack(id).family].name,locked?'Level '+(info.tier+1):a.priced?money(info.price):length(info.w,a.prefs),true)
      }
    }
    if(state.tool===1||state.tool===5){
      a.g.command('xr',22)
      const [collection,,painted]=a.g.args
      menu.painted=painted
      this.label(22,styles[collection].name)
      this.label(23,finishes[a.brush.finish],'',true)
    }
    if(state.tool===2)this.label(31,length(state.distance,a.prefs),'',true)
    if(this.dirty){
      this.dirty=false
      a.scene.renderer.setTexture(4,this.canvas)
    }
  }
}
