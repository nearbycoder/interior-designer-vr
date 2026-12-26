import { categories, families, finishes, styles, unpack } from '../../content/catalog.mjs'
import { money } from './ui.js'
import { clock, length, awards } from './workspace.js'
import { lessonText, steps, hints } from './lesson-text.js'
import { portraitTile } from './advice.js'
import { SCENE, describeOffer } from './visit.js'
import { facts } from './workspace.js'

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
  /** A client's portrait in a circle. It appears as soon as its sheet has loaded. */
  portrait(id,x,y,r){
    const c=this.ctx,{src,row,col}=portraitTile(id)
    this.faces??={}
    let image=this.faces[src]
    if(!image){
      image=this.faces[src]=new Image()
      image.onload=()=>{this.parts.delete('card');this.menu.urgent=true}
      image.src=src
    }
    c.save()
    c.beginPath();c.arc(x,y,r,0,7);c.fillStyle='#d9c3a2';c.fill();c.clip()
    if(image.naturalWidth){
      const w=image.naturalWidth/4,h=image.naturalHeight/3
      c.drawImage(image,col*w,row*h,w,h,x-r,y-r,2*r,2*r)
    }
    c.restore()
    c.beginPath();c.arc(x,y,r+1,0,7);c.lineWidth=5;c.strokeStyle=gold;c.stroke()
  }
  /** Everything a visit prints: what is said, the client's list, the verdict and the next jobs. */
  visit(state){
    const {visits,a}=this.menu,{scene,line,client,lines}=visits,id=client.id,name=client.name
    const loaded=!!this.faces?.[portraitTile(id).src]?.naturalWidth
    const said=(scene===SCENE.hello||scene===SCENE.react)&&lines[line]
    if(said)return this.part('card',['said',id,said.text,loaded].join(),0,0,1024,420,c=>{
      this.plate(6,6,1012,408,34,paper,'#d8bd92')
      this.portrait(id,158,196,122)
      this.text(name,320,58,33,wine,560,{weight:750})
      // The largest letters that leave room for the name above and the dots below.
      let size=54,rows
      do rows=this.lines(said.text,size-=2,656)
      while(size>34&&rows.length*size*1.22>258)
      const step=size*1.22,top=215-(rows.length-1)*step/2
      rows.slice(0,6).forEach((s,i)=>this.text(s,320,top+i*step,size,ink,670,{weight:600}))
      for(let i=0;i<lines.length;i++){c.beginPath();c.arc(326+i*30,376,i===line?9:6,0,7);c.fillStyle=i<=line?wine:'#dccbb2';c.fill()}
      this.text(state.hands?'Pinch to go on':'Trigger to go on',984,376,31,grey,340,{align:'right',weight:650})
    })
    if(scene===SCENE.before||scene===SCENE.cover)return this.part('card',['stage',scene,id,state.hands,loaded].join(),0,0,1024,420,()=>{
      this.plate(6,6,1012,408,34,scene===SCENE.before?paper:deep,'#d8bd92')
      const dark=scene===SCENE.cover,pair=name.includes('&')
      this.text(dark?name.split(' ')[0]+(pair?' and '+name.split(' ')[2]+' aren’t':' isn’t')+' peeking':'Before',512,96,31,dark?gold:wine,900,{align:'center',weight:750})
      this.text(dark?'Pull the sheets off!':'This is where you started',512,196,86,dark?paper:ink,930,{align:'center',font:serif,weight:400})
      this.text(dark?(state.hands?'Pinch a sheet, near or far, and pull.':'Hold the trigger on a sheet, near or far, and pull.'):'Take a last look around.',512,312,36,dark?'#f0dfc6':grey,900,{align:'center',weight:600})
    })
    if(scene===SCENE.verdict&&visits.result){
      const r=visits.result,next=r.before<45?45:175,goal=Math.max(next,1)
      return this.part('card',['verdict',r.score,r.fee,r.after,id,loaded,r.comment].join(),0,0,1024,420,c=>{
        this.plate(6,6,1012,408,34,paper,'#d8bd92')
        this.portrait(id,146,150,96)
        this.text(name,146,282,28,wine,250,{align:'center',weight:750})
        this.text(r.score,290,128,130,ink,240,{font:serif,weight:400})
        this.text('out of 100',292,218,30,grey,200)
        const rows=[r.fee?['Fee',money(r.fee)]:null,r.tip?['Tip for the '+visits.dear.name,'+'+money(r.tip)]:null,r.rep?['Reputation','+'+r.rep]:null,r.award?[awards[r.award],'Award']:null].filter(Boolean)
        if(!rows.length)rows.push(['Saved to your portfolio',''])
        rows.forEach(([k,v],i)=>{
          this.text(k,512,84+i*50,32,grey,330)
          this.text(v,976,84+i*50,34,ink,200,{align:'right',weight:750})
        })
        if(r.comment)this.text('Studio partner · '+r.comment,290,286,30,wine,680,{weight:650})
        if(r.rep||r.after<175){
          const top=r.after>=175&&a.firm.studio?'Every collection is open to you':r.after>=goal?'New furniture unlocked!':goal-r.after+' reputation to the next level'
          this.text(top,44,340,31,r.after>=goal?'#476249':grey,700,{weight:700})
          this.plate(44,366,936,17,8,'#e8dcc8')
          this.plate(44,366,Math.max(17,936*Math.min(1,r.after/goal)),17,8,gold)
          this.plate(44,366,Math.max(17,936*Math.min(1,r.before/goal)),17,8,wine)
        }
      })
    }
    if(scene===SCENE.offers)return this.part('card',['offers',visits.offers.map(o=>o.options.seed),visits.offers.map(o=>!!this.faces?.[portraitTile(o.client.id).src]?.naturalWidth)].join(),0,0,1024,420,c=>{
      visits.offers.forEach((o,i)=>{
        const x=i*342,d=describeOffer(o)
        c.fillStyle=paper;c.fillRect(x,0,341,420)
        c.fillStyle=wine;c.fillRect(x,0,341,58)
        this.text(o.tag,x+170,31,27,'#fff4e2',310,{align:'center',weight:750})
        this.portrait(o.client.id,x+170,134,62)
        this.text(d.name,x+170,224,31,wine,310,{align:'center',weight:750})
        this.text(d.title,x+170,270,43,ink,316,{align:'center',font:serif,weight:400})
        this.text(d.place,x+170,312,27,grey,310,{align:'center'})
        c.fillStyle='#e2d2b8';c.fillRect(x+28,336,285,2)
        this.text(o.fee?'Up to '+money(o.fee):d.mode,x+170,361,32,ink,300,{align:'center',weight:750})
        this.text(money(o.deal.budget)+' budget  ·  '+o.deal.days+' days',x+170,396,26,grey,316,{align:'center'})
      })
    })
    if(scene!==SCENE.work||!visits.job)return
    const {plan,report}=a,dear=visits.dear,wishes=facts(plan)
    this.part('card',['job',id,loaded,wishes.map(q=>q.have+'/'+q.count),report.cost,report.personal===100,dear?.state].join(),0,0,1024,420,c=>{
      c.fillStyle=paper;c.fillRect(0,0,1024,420)
      this.portrait(id,86,82,58)
      this.text(client.title,168,58,54,ink,540,{font:serif,weight:400})
      this.text(name,170,112,28,wine,500,{weight:750})
      const over=report.cost>plan.budget
      this.text(money(plan.budget-report.cost)+(over?' over':' left'),984,56,34,over?'#a02438':ink,300,{align:'right',weight:750})
      this.plate(720,92,264,14,7,'#e8dcc8')
      this.plate(720,92,Math.max(14,264*Math.min(1,report.cost/plan.budget)),14,7,over?'#a02438':wine)
      const row=(x,y,done,text,max)=>{
        c.beginPath();c.arc(x+17,y,17,0,7);c.fillStyle=done?'#476249':'#e8dcc8';c.fill()
        if(done){c.beginPath();c.moveTo(x+9,y+1);c.lineTo(x+15,y+8);c.lineTo(x+26,y-7);c.lineWidth=5;c.lineCap=c.lineJoin='round';c.strokeStyle='white';c.stroke()}
        this.text(text,x+50,y+1,30,done?'#6d6a5c':ink,max,{weight:done?600:700})
      }
      wishes.forEach((q,i)=>row(40+(i%2)*486,188+Math.floor(i/2)*56,q.have>=q.count,categories[q.tag]+(q.count>1?'  '+Math.min(q.have,q.count)+' of '+q.count:''),400))
      const y=188+Math.ceil(wishes.length/2)*56+8
      row(40,y,report.personal===100,client.detail,890)
      if(dear)row(40,y+54,dear.state<3,dear.state===3?'The '+dear.name+' is gone':'Keep the '+dear.name+(dear.state===2?' (restored)':' for a bigger tip'),890)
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
    else this.visit(state)
    const tip=menu.tip&&!menu.visible?menu.tip:''
    this.part('toast',tip&&tip+menu.error,0,420,1024,92,()=>{
      this.plate(12,428,1000,76,38,menu.error?'#8d2540':'#41563f','#f3dcb2')
      const lines=this.lines(tip,37,930,sans,700)
      if(lines.length<2)this.text(tip,512,467,39,'#fffaf0',930,{align:'center',weight:700})
      else{
        this.text(lines[0],512,450,31,'#fffaf0',930,{align:'center',weight:700})
        this.text(lines.slice(1).join(' '),512,483,31,'#fffaf0',930,{align:'center',weight:700})
      }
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
    const v=menu.visits,free=!state.on&&!menu.ar
    this.label(28,!free?'':v.job?'Show '+v.client.name.split(' ')[0]:'Find a job')
    this.label(29,v.scene===SCENE.offers?'Stay here':'')
    if(state.shelf){
      a.g.command('xr',20)
      const [,category,page,pages,style,,,,...skus]=a.g.args
      this.label(11,categories[category])
      this.label(12,pages>1?(page+1)+' of '+pages:'One page')
      this.label(13,styles[style].name)
      for(let i=0;i<8;i++){
        const id=skus[i]
        if(id<0){this.label(14+i);continue}
        const info=a.g.info(id),locked=a.plan.mode===0&&a.status.tier<info.tier
        this.label(14+i,families[unpack(id).family].name,locked?'Level '+(info.tier+1):a.priced?money(info.price):length(info.w,a.prefs),true)
      }
    }
    if(state.tool===1||state.tool===5){
      a.g.command('xr',22)
      const [collection,,painted,,,,,,side]=a.g.args
      menu.painted=painted
      this.label(22,styles[collection].name+(state.on?'':'   ›'))
      const progress=Math.min(100,Math.floor(painted/(side<4?.56:.4)*20)*5)
      const surface=side===4?'Floor':side===5?'Ceiling':'Wall'
      this.label(23,finishes[a.brush.finish],painted>0?surface+' · '+progress+'%':'',true)
    }
    if(state.tool===2)this.label(31,length(state.distance,a.prefs),'',true)
    if(this.dirty){
      this.dirty=false
      a.scene.renderer.setTexture(4,this.canvas)
    }
  }
}
