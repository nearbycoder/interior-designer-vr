import {styles,unpack,families} from '../../content/catalog.mjs'
import {color} from './ui.js'
import {sheet,measure,ideas,labelForCard,extractPalette} from './mood.js'

const ink='#302621',wine='#78223a',muted='#73685a'
const imageKind=c=>['photo','piece','room','art'].includes(c.kind)
const keyFor=c=>c.kind+':'+c.key
const make=(w,h)=>{
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
function sourceFor(c,pictures){
  if(c.kind==='piece'){
    const {style,form}=unpack(c.key)
    return 'assets/catalog/'+style+'-'+form+'.webp'
  }
  if(c.kind==='photo'){
    const pic=pictures.get(c.key)
    return pic?URL.createObjectURL(pic.blob):null
  }
  if(c.kind==='room')return 'assets/rooms/'+Number(c.key)+'.webp'
  if(c.kind==='art')return 'assets/art/'+ideas[c.key][0]+'.webp'
}
export function mediaBank(pictures,onload=()=>{}){
  // Keep just the cropped catalog tile for each piece after decoding a sheet.
  const cache=new Map()
  let closed=false
  async function read(c){
    const url=sourceFor(c,pictures)
    if(!url)return null
    try{
      const img=new Image()
      img.src=url
      await img.decode()
      if(closed)return null
      if(c.kind==='piece'){
        const {family}=unpack(c.key)
        const w=img.naturalWidth/10,h=img.naturalHeight/Math.ceil(families.length/10)
        const crop=make(w,h)
        crop.getContext('2d').drawImage(img,(family%10)*w,Math.floor(family/10)*h,w,h,0,0,w,h)
        return crop
      }
      if(img.naturalWidth>1920||img.naturalHeight>1920){
        const k=1920/Math.max(img.naturalWidth,img.naturalHeight)
        const small=make(Math.round(k*img.naturalWidth),Math.round(k*img.naturalHeight))
        small.getContext('2d').drawImage(img,0,0,small.width,small.height)
        return small
      }
      return img
    }catch{return null}
    finally{if(c.kind==='photo')URL.revokeObjectURL(url)}
  }
  function get(c){
    const key=keyFor(c)
    if(!cache.has(key)&&!closed){
      const entry={data:null,ready:false}
      cache.set(key,entry)
      entry.loaded=read(c).then(img=>{
        if(!closed){entry.data=img;entry.ready=true;onload()}
        return img
      })
    }
    return cache.get(key)
  }
  return {get,wait:async board=>{
    const jobs=board.cards.filter(imageKind).map(c=>get(c)?.loaded)
    return (await Promise.all(jobs)).every(Boolean)
  },prune:board=>{
    const current=new Set(board.cards.map(keyFor))
    for(const key of cache.keys())if(!current.has(key))cache.delete(key)
  },close:()=>{closed=true;cache.clear()}}
}

const paintText=(ctx,text,x,y,font,fill=ink,max=1400,align='left',spacing=0)=>{
  ctx.font=font;ctx.fillStyle=fill;ctx.textAlign=align;ctx.textBaseline='alphabetic'
  ctx.letterSpacing=spacing+'px'
  let label=String(text)
  if(ctx.measureText(label).width>max){
    while(label.length>1&&ctx.measureText(label+'…').width>max)label=label.slice(0,-1)
    label+='…'
  }
  ctx.fillText(label,x,y,max)
  ctx.letterSpacing='0px'
}
function note(ctx,c,w,h){
  const font=(c.body.length>91?0.049:c.body.length>62?.055:.064)*w
  const type='italic '+font+'px Instrument,Georgia,serif'
  ctx.font=type
  const lines=[]
  let row=''
  for(const word of c.body.trim().split(/\s+/)){
    const line=(row?row+' ':'')+word
    if(row&&ctx.measureText(line).width>w-12){lines.push(row);row=word}
    else row=line
  }
  if(row)lines.push(row)
  const n=Math.min(lines.length,4),line=font*1.1
  for(let i=0;i<n;i++)paintText(ctx,lines[i]+(i===n-1&&n<lines.length?'…':''),w/2,h/2+(i-(n-1)/2)*line+font*.32,type,color(c.color),w-12,'center')
}
function chip(ctx,c,w,h){
  ctx.fillStyle=color(c.color)
  ctx.fillRect(0,0,w,h)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,0,w,h);ctx.clip()
  const f=c.finish
  let seed=247
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const shade=(alpha=.17)=>rand()<.5?'rgba(46,17,10,'+rand()*alpha+')':'rgba(255,248,245,'+rand()*alpha+')'
  if([4,5,12,13,18,37].includes(f)){
    for(let i=0;i<127;i++){
      const y=h*rand(),d=(.5-rand())*h*.17
      ctx.strokeStyle=shade(.38);ctx.lineWidth=rand()*2.8
      ctx.beginPath();ctx.moveTo(-1,y)
      ctx.bezierCurveTo(w*.4,y-d,w*.7,y+d,w+1,y+d*.39)
      ctx.stroke()
    }
  }else if([6,7,19,26,29].includes(f)){
    for(let i=0;i<65;i++){
      let x=rand()*w*1.67
      ctx.beginPath();ctx.moveTo(x,0)
      ctx.lineWidth=rand()**3*9;ctx.strokeStyle=shade(.31)
      for(let j=1;j<=36;j++){x-=h*(rand()-.28)*.0833;ctx.lineTo(x,j*h/36)}
      ctx.stroke()
    }
  }else if([8,23,24,47,10,21].includes(f)){
    const gradient=ctx.createLinearGradient(0,0,w,h*.33)
    for(const [n,v] of [[0,'#381a1255'],[.34,'#fff7dfae'],[.63,'#5129323a'],[1,'#ffe9c87c']])gradient.addColorStop(n,v)
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h)
  }else if([1,2,11,25,27,30,34,39].includes(f)){
    const size=f===30?3:2
    for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
      ctx.fillStyle=shade(f===30?.28:.18)
      ctx.fillRect(x,y,size,size-rand())
    }
  }else if([9,14,15,36,45].includes(f)){
    const size=w/6
    for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
      ctx.fillStyle=shade(.35);ctx.fillRect(x+1,y+1,size-2,size-2)
      ctx.strokeStyle='#f7eee5a8';ctx.strokeRect(x+1,y+1,size-2,size-2)
    }
  }
  ctx.restore()
}
function picture(ctx,img,w,h){
  const s=Math.max(w/img.width,h/img.height),sw=w/s,sh=h/s
  ctx.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,0,0,w,h)
}

function card(ctx,c,bank,selected,scale){
  const {w,h,art,foot}=measure(c)
  ctx.save()
  ctx.translate(c.x,c.y)
  ctx.rotate(c.rotation*Math.PI/180)
  ctx.translate(-w/2,-h/2)
  if(c.kind==='note')note(ctx,c,w,h)
  else{
    ctx.shadowColor='#3920092b';ctx.shadowOffsetY=4*scale;ctx.shadowBlur=12*scale
    ctx.fillStyle='#fffdf9'
    ctx.fillRect(0,0,w,h)
    ctx.shadowColor='transparent'
    if(c.kind==='sample')chip(ctx,c,w,art)
    else {
      const entry=bank.get(c)
      if(entry?.data)picture(ctx,entry.data,w,art)
      else{
        ctx.fillStyle='#eadfd5'
        ctx.fillRect(0,0,w,art)
        paintText(ctx,entry?.ready?'Photo unavailable':'Loading…',w/2,art/2,'500 19px Manrope,Arial',muted,w-20,'center')
      }
    }
    const small=c.kind==='sample',k=small?.47:.52
    const type='600 '+Math.min(20,foot*k)+'px Manrope,Arial'
    const hex=small&&w>175
    paintText(ctx,labelForCard(c),11,h-foot*.32,type,ink,w-(hex?95:22))
    if(hex)paintText(ctx,color(c.color).toUpperCase(),w-9,h-foot*.32,'540 13px Manrope,Arial',muted,73,'right')
  }
  if(selected){
    ctx.strokeStyle=wine;ctx.lineWidth=3
    ctx.setLineDash([])
    ctx.strokeRect(-4,-4,w+8,h+8)
    for(const [x,y] of [[0,0],[w,0],[0,h],[w,h]]){
      ctx.fillStyle=x&&y?wine:'#fff'
      ctx.beginPath();ctx.arc(x,y,x&&y?14:7,0,Math.PI*2);ctx.fill();ctx.stroke()
    }
  }
  ctx.restore()
}

export function paintBoard(canvas,board,bank,index=-1,guides=[]){
  const ctx=canvas.getContext('2d')
  const k=canvas.width/sheet.w,style=styles[board.style]
  ctx.save()
  ctx.scale(k,k)
  ctx.imageSmoothingQuality='high'
  ctx.fillStyle=color(board.paper)
  ctx.fillRect(0,0,sheet.w,sheet.h)
  const serif='Instrument,Georgia,serif'
  paintText(ctx,'DESIGN DIRECTION',50,47,'720 15px Manrope,Arial',wine,420,'left',4.1)
  paintText(ctx,board.title||'Untitled',48,115,'62px '+serif,ink,934)
  paintText(ctx,style.name,1390,77,'italic 37px '+serif,wine,402,'right')
  paintText(ctx,style.range.toUpperCase()+' COLLECTION',1390,111,'670 15px Manrope,Arial',muted,405,'right',2.5)
  ctx.fillStyle='#ba9d76'
  ctx.fillRect(50,139,1340,1.8)
  ctx.fillRect(50,944,1340,1.8)
  ctx.save()
  ctx.beginPath();ctx.rect(0,sheet.top,sheet.w,sheet.bottom-sheet.top);ctx.clip()
  board.cards.forEach((item,i)=>card(ctx,item,bank,i===index,k))
  if(guides.length){
    ctx.fillStyle='#853752a6'
    for(const [axis,pos] of guides)axis==='x'?ctx.fillRect(pos-1,0,2,sheet.h):ctx.fillRect(0,pos-1,sheet.w,2)
  }
  ctx.restore()
  paintText(ctx,'BLOOD XR',50,978,'bold 17px Georgia',wine,180,'left',1)
  paintText(ctx,'Interior Designer VR',1390,978,'560 16px Manrope,Arial',muted,370,'right',.65)
  ctx.restore()
}
export function imageColors(img){
  const c=make(92,72),ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(img,0,0,92,72)
  return extractPalette(ctx.getImageData(0,0,92,72).data)
}
export async function finishedBoard(board,pictures,width=2880){
  const bank=mediaBank(pictures)
  try{
    const ready=await bank.wait(board)
    const paper=make(width,Math.round(width*sheet.h/sheet.w))
    paintBoard(paper,board,bank)
    return {paper,ready}
  }finally{bank.close()}
}
