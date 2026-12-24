import {properties,clients} from '../../content/world.mjs'
import {styles,finishes,roles,sku} from '../../content/catalog.mjs'
import {productName} from './ui.js'

export const sheet={w:1440,h:1000,top:148,bottom:935}
export const maxCards=40
export const ideas=[
  ['hero','Lake Como light'],['paris','Paris apartment'],['kyoto','Garden retreat'],
  ['newyork','Manhattan loft'],['before','The original villa']
]
export const inspiration=style=>[4,9].includes(style)?0:[5,0,6].includes(style)?1:[3,2,11,15].includes(style)?2:3
export function swatchSet(i){
  const style=styles[i],material=[style.upholstery,2,5,8,6,0]
  return style.palette.map((color,j)=>({kind:'sample',color,finish:material[j]}))
}
export const labelForCard=c=>c.caption||(
  c.kind==='room'?properties[c.key].name:
  c.kind==='art'?ideas[c.key][1]:
  c.kind==='piece'?productName(c.key):
  c.kind==='sample'?finishes[c.finish]:c.kind==='note'?'Design note':'Personal photo')
export function newCard(details,x=720,y=520,w=320,rotation=0){
  return {x,y,w,rotation,caption:'',...details}
}
export function template(record,type=0) {
  const {plan}=record
  const style=styles[plan.style]
  const role=plan.rooms[0].use_id
  const family=[1,35,12,29,14,11,57,62,63,98,75][role]??1
  const note=plan.budget?clients[plan.client].detail:'A '+style.name.toLowerCase()+' '+roles[role].toLowerCase()+' inspired by '+properties[plan.property].place+'.'
  const idea={kind:'art',key:inspiration(plan.style)}
  const hero={kind:'room',key:plan.property}
  const detail={kind:'piece',key:sku(family,plan.style,1)}
  const text={kind:'note',body:note.slice(0,148),color:0x75223b}
  const samples=swatchSet(plan.style)
  let cards=[]
  if(type===0)cards=[
    newCard(hero,453,411,808),
    newCard(detail,1142,350,444),
    newCard(text,1142,610,481),
    ...samples.map((s,i)=>newCard(s,154+i*226,806,206))
  ]
  if(type===1)cards=[
    newCard(idea,509,413,791,-3),
    newCard(hero,1068,411,539,5),
    newCard(detail,792,741,418,-3),
    newCard(samples[2],1103,745,259,6),
    newCard(samples[1],1246,794,198,-7),
    newCard(samples[4],254,727,290,4),
    newCard(samples[0],454,785,214,-4)
  ]
  return {version:1,title:record.name.slice(0,48),paper:0xfaf7ef,style:plan.style,cards}
}
export function measure(c){
  const w=c.w
  const ratios={sample:.76,piece:.75,room:.575,art:.575,photo:c.ratio??.7,note:.258}
  const art=w*ratios[c.kind]
  const foot=c.kind==='note'?0:Math.max(22,Math.min(46,w*.153))
  return {w,h:art+foot,art,foot}
}
export function constrain(c){
  c.w=Math.round(Math.max(106,Math.min(c.kind==='sample'?510:c.kind==='note'?880:1115,c.w)))
  c.rotation=Math.round(Math.max(-35,Math.min(35,c.rotation)))
  const {w,h}=measure(c)
  const keep=Math.min(w*.36,117)
  c.x=Math.round(Math.max(keep,Math.min(sheet.w-keep,c.x)))
  c.y=Math.round(Math.max(sheet.top+Math.min(42,h*.3),Math.min(sheet.bottom-Math.min(42,h*.3),c.y)))
  return c
}
export function pointInCard(c,x,y){
  const angle=c.rotation*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle)
  const {w,h}=measure(c)
  return [(x-c.x)*co+(y-c.y)*si+w/2,(y-c.y)*co-(x-c.x)*si+h/2]
}
export function pickCard(board,x,y){
  if(y<sheet.top||y>sheet.bottom)return -1
  for(let i=board.cards.length-1;i>=0;i--){
    const c=board.cards[i],{w,h}=measure(c)
    const [u,v]=pointInCard(c,x,y)
    if(u>=0&&v>=0&&u<=w&&v<=h)return i
  }
  return -1
}
export function position(c,board,index,snap=7){
  const guides=[]
  for(const [k,limit] of [['x',sheet.w/2],['y',(sheet.top+sheet.bottom)/2]]){
    let best=snap,line=null
    const offsets=t=>{
      const {w,h}=measure(t),q=k==='x'?w:h
      return t.rotation?[0]:[0,-q/2,q/2]
    }
    const marks=[limit,...(k==='x'?[50,sheet.w-50]:[155,922])]
    for(const [i,card] of board.cards.entries()){
      if(i===index)continue
      for(const offset of offsets(card))marks.push(card[k]+offset)
    }
    let delta=0
    for(const off of offsets(c))for(const mark of marks){
      const d=mark-c[k]-off
      if(Math.abs(d)<best){best=Math.abs(d);line=mark;delta=d}
    }
    if(line!==null){c[k]+=delta;guides.push([k,line])}
  }
  constrain(c)
  return guides
}
export function boardSamples(board){
  const list=[]
  for(const {kind,finish,color} of board.cards){
    if(kind==='sample'&&!list.some(s=>s.finish===finish&&s.color===color))list.push({finish,color})
  }
  return list
}

// Keep project-level reference decisions separate from renovation undo, so
// rearranging a photograph never adds labor or displaces an actual purchase.
export class Collage{
  constructor(board,persist=()=>{}){
    this.board=structuredClone(board)
    this.past=[]
    this.future=[]
    this.index=-1
    this.persist=persist
  }
  get card(){return this.board.cards[this.index]}
  remember(){return {board:structuredClone(this.board),index:this.index}}
  commit(old){
    if(JSON.stringify(this.board)===JSON.stringify(old.board))return false
    this.past.push(old)
    if(this.past.length>64)this.past.shift()
    this.future.length=0
    this.persist(this.board)
    return true
  }
  change(fn){
    const old=this.remember()
    fn(this.card,this.board)
    return this.commit(old)
  }
  step(forward){
    const from=forward?this.future:this.past,to=forward?this.past:this.future
    if(!from.length)return false
    to.push(this.remember())
    Object.assign(this,from.pop())
    this.persist(this.board)
    return true
  }
  add(cards){
    if(!cards.length||this.board.cards.length+cards.length>maxCards)return false
    return this.change((_,board)=>{
      for(const c of cards)board.cards.push(constrain(c))
      this.index=board.cards.length-1
    })
  }
  remove(){
    if(!this.card)return false
    return this.change((_,b)=>{b.cards.splice(this.index,1);this.index=-1})
  }
  reorder(direction){
    const next=this.index+direction
    if(!this.card||!this.board.cards[next])return false
    return this.change((card,b)=>{
      b.cards.splice(this.index,1)
      b.cards.splice(next,0,card)
      this.index=next
    })
  }
}

// Perceptual distance for small photo samples. Centroids are converted back
// to the nearest real image pixel so the resulting paint chip can be sampled.
const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
function lab(red,green,blue){
  const r=linear[red],g=linear[green],b=linear[blue]
  const l=Math.cbrt(.41222147*r+.53633254*g+.05144599*b)
  const m=Math.cbrt(.2119035*r+.68069955*g+.10739696*b)
  const s=Math.cbrt(.08830246*r+.28171884*g+.6299787*b)
  return [.21045426*l+.79361779*m-.00407205*s,1.9779985*l-2.42859221*m+.45059371*s,.02590404*l+.78277177*m-.80867577*s]
}
const distance=(a,b)=>.66*(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2
export function extractPalette(pixels,count=5){
  const bins=new Map()
  for(let i=0;i<pixels.length-3;i+=4){
    if(pixels[i+3]<208)continue
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
    const code=(r>>3)*1024+(g>>3)*32+(b>>3)
    let entry=bins.get(code)
    if(!entry)bins.set(code,entry={rgb:(r<<16)+(g<<8)+b,point:lab(r,g,b),weight:0})
    entry.weight++
  }
  const samples=[...bins.values()].sort((a,b)=>b.weight-a.weight||a.rgb-b.rgb)
  if(!samples.length||count<1)return []
  const centers=[samples[0].point]
  while(centers.length<Math.min(8,count,samples.length)){
    let best,score=0
    for(const v of samples){
      const d=Math.min(...centers.map(c=>distance(c,v.point)))
      if(d<.0018)continue
      const weight=d*Math.sqrt(v.weight)
      if(weight>score){score=weight;best=v.point}
    }
    if(!best)break
    centers.push(best)
  }
  for(let step=0;step<10;step++){
    const sums=centers.map(()=>[0,0,0,0])
    for(const v of samples){
      let best=Infinity
      for(const [i,c] of centers.entries()){
        const d=distance(v.point,c)
        if(d<best){best=d;v.cluster=i}
      }
      const s=sums[v.cluster]
      for(let j=0;j<3;j++)s[j]+=v.point[j]*v.weight
      s[3]+=v.weight
    }
    for(const [i,s] of sums.entries())if(s[3])centers[i]=s.slice(0,3).map(n=>n/s[3])
  }
  return centers.map((c,i)=>samples.filter(v=>v.cluster===i).sort((a,b)=>distance(a.point,c)-distance(b.point,c))[0])
    .filter(Boolean).sort((a,b)=>b.point[0]-a.point[0]).map(v=>v.rgb)
}
