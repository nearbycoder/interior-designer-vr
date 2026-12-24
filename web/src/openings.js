import { clamp } from './camera.js'
import { messages } from './studio.js'
import { faceWall } from './fitted.js'

// Portable plans can be printed without instantiating the 3D scene. Old
// documents leave the four optional dimensions unset.
export function aperture(r,i){
  const s=r.sides[i]
  const w=i%2?r.d:r.w
  const profile=s.opening
  if(s.span>0)return {profile,span:s.span,offset:s.offset||0,sill:s.sill||0,head:s.head}
  const span=[0,1,w-.38,w,1.6,w*.654][profile]
  const head=[0,Math.min(2.3,r.h*.896),r.h-.211,r.h,Math.min(2.3,r.h*.896),r.h-.211][profile]
  return {profile,span,head,sill:profile===5?.851:profile===2?.062:0,offset:0}
}

export const adjustable=q=>[1,2,4,5].includes(q.profile)
export const glazed=q=>[2,5].includes(q.profile)
export function limits(q){
  const arch=q.profile===4
  const width=Math.min(q.w-.24-2*Math.abs(q.offset),arch?2*(q.head-1):16)
  const max=(q.w-.24-q.span)*.5
  return {
    span:[glazed(q)?.36:.7,Math.max(width,0)],
    offset:[-max,max],
    head:[glazed(q)?q.sill+.36:arch?Math.max(2,q.span/2+1):2,q.limit-.12],
    sill:[q.profile===5?.20:.04,q.head-.36]
  }
}
const trim=n=>+n.toFixed(4)
export function readOpening(a,side,profile=-1){
  const code=a.g.command('aperture',side,profile+1)
  if(code)throw Error(messages[code])
  const [kind,span,offset,sill,head,w,h,limit,shared,auto]=a.g.args
  return {side,profile:kind,span:trim(span),offset:trim(offset),sill:trim(sill),head:trim(head),w:trim(w),h:trim(h),limit:trim(limit),shared:!!shared,auto:!!auto}
}
export function openingArgs(q){
  return [q.side,q.profile,...(q.auto||!adjustable(q)?[0,0,0,0]:[q.span,q.offset,q.sill,q.head])]
}
export function prepareOpening(a){
  const q=a.frame
  const args=openingArgs(q)
  const hash=[a.status.revision,a.status.room,...args].join(',')
  if(a.wallPreview?.hash===hash)return a.wallPreview
  const status=a.g.command('frame',...args)
  const [cost,area,hours]=a.g.args
  const shown=[0,4,11].includes(status)
  return a.wallPreview={hash,status,shown,cost,area,hours,message:status===11?'':messages[status]}
}
export function closeOpening(a){
  if(!a.wallPreview)return
  a.g.command('endFitting')
  a.wallPreview=null
}
export function updateOpening(a,key,n){
  let q=a.frame
  if(key==='side'){
    a.wall=n
    q=a.frame=readOpening(a,n)
  }else if(key==='profile'||key==='default'){
    q=a.frame=readOpening(a,q.side,key==='profile'?n:q.profile)
  }else{
    q.auto=false
    const [lo,hi]=limits(q)[key]
    q[key]=trim(clamp(n,lo,hi))
    q.head=Math.min(q.head,trim(q.limit-.12))
    if(q.profile===4)q.span=Math.min(q.span,trim(2*(q.head-1)))
  }
  prepareOpening(a)
  if(!a.xr){
    if(key==='side'||key==='profile')viewOpening(a)
    a.draw()
  }
}
export function viewOpening(a){
  const q=a.frame
  faceWall(a,{side:q.side,width:q.w,offset:0,kind:1,height:q.h})
  a.controls.request()
}
export function openOpening(a,side){
  a.frame=readOpening(a,side)
  a.showHelp=false
  a.tool='select'
  if(!a.xr){
    a.tab='opening'
    if(a.view==='plan'&&a.elevation>=0){
      viewOpening(a)
      a.draw()
      return
    }
    a.setView('walk',false)
    a.draw()
    viewOpening(a)
  }
}
export function installOpening(a){
  const code=a.g.command('opening',...openingArgs(a.frame))
  if(code)return a.fail(code)
  a.wallPreview=null
  a.tab='build'
  a.wall=a.frame.side
  a.sync('opening')
  a.alert('Opening updated','ok')
  return true
}

export function elevation(q){
  const wide=300,high=148,unit=Math.min((wide-28)/q.w,(high-38)/q.h)
  const w=q.w*unit,h=q.h*unit,x=(wide-w)/2,y=high-h-25
  const span=q.span*unit,left=wide/2+q.offset*unit-span/2,right=left+span
  const bottom=y+h-q.sill*unit,top=y+h-q.head*unit
  const round=q.profile===4?span/2:0
  const cut=q.profile===4?'A'+round+' '+round+' 0 0 1 '+right+' '+(top+round):'H'+right
  const fill=glazed(q)?'#c0d5d8':'#fffdf8'
  const dimension=(l,r)=>r-l>23?'<text x="'+((l+r)/2)+'" y="140">'+((r-l)/unit).toFixed(2)+'</text>':''
  return '<svg class="elevation" viewBox="0 0 300 148" role="img" aria-label="Inside elevation with opening dimensions in metres">'+
    '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#e2d7c8" stroke="#836f5f"/>'+
    (span?'<path d="M'+left+' '+bottom+'V'+(top+round)+cut+'V'+bottom+'Z" stroke="#784835" fill="'+fill+'"/>'+
      (glazed(q)?'<path d="M'+((left+right)/2)+' '+top+'V'+bottom+'M'+left+' '+((top+bottom)/2)+'H'+right+'" stroke="#fffdf8"/>':'')+
      '<path d="M'+left+' '+bottom+'V131 M'+right+' '+bottom+'V131" stroke="#957b6a" stroke-dasharray="2 2"/>'+dimension(x,left)+dimension(left,right)+dimension(right,x+w):'')+
    '<path d="M'+(x-5)+' 123H'+(x+w+5)+'" stroke="#605043"/></svg>'
}
