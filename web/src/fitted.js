import { styles, families } from '../../content/catalog.mjs'
import { clamp } from './camera.js'
import { messages } from './studio.js'

export const runs=['Kitchen','Bookcases','Wardrobes','Built-ins','Wall shelves','Display cases']
export const appliances=['Cabinet','Sink','Range','Dishwasher','Fridge']
export const topChoices=[7,8,27,5,6,10,15,24,34,37,38,46]
export const hasWorktop=v=>v&&!v.model&&[20,23,29].includes(Math.floor(v.sku/64))

// Width and offset are measured from the viewer's left when facing the wall.
export function wallSize(room,side){return side%2?room.d:room.w}

export function newRun(a,side=0,kind=0,size=null) {
  const style=a.plan.style,p=styles[style].palette
  const width=size??+Math.min(kind?3.3:3.6,wallSize(a.r,side)-0.12).toFixed(2)
  const count=clamp(Math.round(width/(kind?1.1:0.73)),1,12)
  const slots=Array(12).fill(0)
  if(count>1)slots[Math.floor((count-1)/2)]=1
  if(count>=3)slots[count-1]=2
  return {kind,side,width,offset:0,style,finish:kind?4:28,paint:kind?p[2]:p[0],hardware:p[3],
    stone:a.plan.mode===0&&!a.status.tier?5:7,mineral:p[4],tile:16,glaze:p[5],uppers:true,count,height:+Math.min(2.4,a.r.h-0.05).toFixed(2),
    linked:true,slots,index:0}
}

export function fittingArguments(r){
  return [r.kind,r.side,r.width,r.offset,r.style,r.finish,r.paint,r.hardware,
    r.stone-1,r.mineral,r.tile,r.glaze,+r.uppers,r.count,r.height,+r.linked,...r.slots]
}

export function prepareRun(a){
  const r=a.run
  const hash=[a.status.revision,...fittingArguments(r)].join(',')
  if(a.runPreview?.hash===hash)return a.runPreview
  const status=a.g.command('fitted',...fittingArguments(r))
  const shown=status===0||status===4
  const [cost,hours,pieces,cell,left,right]=a.g.args
  return a.runPreview={status,message:messages[status],shown,cost,hours,pieces,cell,left,right,hash}
}

export function closeRun(a){
  if(!a.runPreview)return
  a.g.command('endFitting')
  a.runPreview=null
}

export function updateRun(a,key,value){
  const r=a.run
  if(key==='slot')r.slots[r.index]=value
  else r[key]=value
  if(key==='index')return
  if(key==='kind'){
    r.count=clamp(Math.round(r.width/(value?1.1:0.73)),1,12)
    r.finish=value?4:28
    r.paint=styles[r.style].palette[value?2:0]
  }
  if(key==='style'){
    const p=styles[value].palette
    r.paint=p[r.kind?2:0]
    r.mineral=p[4]
    r.hardware=p[3]
    r.glaze=p[5]
  }
  r.count=clamp(Math.round(r.count),1,12)
  r.index=Math.min(r.index,r.count-1)
  if(key==='side'){
    r.width=+Math.min(r.width,wallSize(a.r,r.side)-0.06).toFixed(2)
    r.offset=0
  }
  if(key==='width')r.width=+clamp(r.width,0.4,Math.min(16,wallSize(a.r,r.side)-0.04)).toFixed(2)
  const gap=Math.max(0,(wallSize(a.r,r.side)-r.width)*0.5-0.01)
  r.offset=+clamp(r.offset,-gap,gap).toFixed(3)
  if(!a.xr&&['side','offset','width','kind'].includes(key))faceWall(a)
}

// Split each wall at the openings and the footprints that could obstruct a bay.
// These are suggestions. Blood validates the exact fit before a run can be used.
export function wallGaps(a,side){
  const w=wallSize(a.r,side),surface=a.r.sides[side],opening=surface.opening
  if(opening===3||opening===2&&!surface.span)return []
  let spans=[[-w/2+0.065,w/2-0.065]]
  const split=(center,rad)=>{
    const start=center-rad-0.058,end=center+rad+0.058
    spans=spans.flatMap(([a,b])=>b<=start||a>=end?[[a,b]]:[[a,Math.min(start,b)],[Math.max(end,a),b]].filter(([l,r])=>r-l>=0.55))
  }
  if(opening)split(surface.offset||0,surface.span?surface.span/2:opening===1?0.5:opening===4?0.8:w*0.327)
  const sign=side>=2?-1:1
  const deep=wallSize(a.r,side+1)/2
  for(const v of a.plan.pieces){
    if(v.room!==a.status.room||v.y>=2.5||families[Math.floor(v.sku/64)].mount===1)continue
    const t=v.angle*Math.PI/180,x=Math.abs(Math.cos(t)),z=Math.abs(Math.sin(t))
    const dx=0.5*(x*v.w+z*v.d),dz=0.5*(z*v.w+x*v.d)
    const distance=deep+(side%2?-v.x:v.z)*sign-(side%2?dx:dz)
    if(distance<0.82)split(sign*(side%2?v.z:v.x),side%2?dz:dx)
  }
  return spans.map(([l,r])=>({side,l,r,span:r-l}))
}
export function seekRun(a,initial=false){
  const start=a.run
  const gaps=[0,1,2,3].flatMap(s=>wallGaps(a,(start.side+s)%4))
  const want=start.kind?3.3:3.6
  const target=initial?want:start.width
  const score=g=>Math.min(g.span,target)+Number(g.side===start.side)*0.12
  for(const gap of gaps.sort((a,b)=>score(b)-score(a))){
    const width=Math.floor(Math.min(gap.span,target)*100)/100
    if(width<0.55)continue
    const offset=+clamp(0,gap.l+width/2,gap.r-width/2).toFixed(3)
    const run=newRun(a,gap.side,start.kind,width)
    a.run=initial?{...run,offset}:{...start,width,side:gap.side,offset}
    if(!initial&&width<start.width){
      a.run.index=Math.min(run.count-1,start.index)
      a.run.count=run.count
    }
    if(prepareRun(a).shown)return true
  }
  a.run=start
  prepareRun(a)
  return false
}
export function openRun(a,side,kind=0){
  const choice=side??Math.min(a.wall,3)
  a.run=newRun(a,choice,kind)
  if(!prepareRun(a).shown)seekRun(a,true)
  a.tool='select'
  a.showHelp=false
  if(!a.xr){
    a.tab='fitted'
    if(a.view==='plan'&&a.elevation>=0){
      faceWall(a)
      a.draw()
      return
    }
    a.setView('walk',false)
    a.draw()
    faceWall(a)
    a.controls.request()
  }
}

export function faceWall(a,f=a.run){
  if(a.view==='plan'&&a.elevation>=0){
    if(a.elevation!==f.side){a.pan=null;a.measure=null}
    a.elevation=f.side
    a.wall=f.side
    return
  }
  const c=a.camera,r=a.r
  const [x,z]=[[0,-1],[1,0],[0,1],[-1,0]][f.side]
  const extent=wallSize(r,f.side+1)*0.5
  const w=wallSize(r,f.side)
  const center=clamp(f.offset,-w*0.38,w*0.38)
  const distance=Math.min(extent*2-0.36,Math.max(3.12,f.width*0.87))
  const pos=[r.x-x*(distance-extent)-z*center,Math.min(1.46,r.h/2+0.23),r.z-z*(distance-extent)+x*center]
  const target=[r.x+x*extent-z*f.offset,(f.kind?f.height:2.28)*0.52,r.z+z*extent+x*f.offset]
  const need=Math.max((f.width+0.38)/(c.aspect*c.fitWidth),(r.h*0.94)/c.fitHeight)
  c.mode=0
  a.view='walk'
  c.face(pos,target,clamp(2*Math.atan2(need*0.5,Math.max(distance-0.58,0.2))*180/Math.PI,48,105))
}

export function installRun(a){
  const status=a.g.command('install',...fittingArguments(a.run))
  if(status)return a.fail(status)
  a.runPreview=null
  a.tab='inspect'
  a.sync('install')
  a.alert(runs[a.run.kind]+' installed','ok')
  return true
}

