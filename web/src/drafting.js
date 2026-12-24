// Orthographic symbols from the same assembled parts that Blood XR renders.
// This is an illustration pass. Dimensions and movement use the actual piece
// extents, including rotation. No raster images or external references in SVG.
import { color } from './ui.js'

export const fix=x=>Math.round(x*1000)/1000
const rad=Math.PI/180
const drawings=new WeakMap()
const corners=[-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>[x/2,y/2,z/2])))
const circle=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)])
const radial=(...profile)=>profile.flatMap(([height,radius])=>circle.map(([x,z])=>[x*radius,height-.5,z*radius]))
const rod=radial([0,.5],[1,.5])
const round=radial(...Array.from({length:9},(_,i)=>[.5-.5*Math.cos(i*Math.PI/8),.5*Math.sin(i*Math.PI/8)]))
const leaf=Array.from({length:7},(_,i)=>{
  const w=Math.sin(i*Math.PI/6),y=i/6-.5
  return [[0,y,w*.4],[-w*.5,y,w*.16],[w*.5,y,w*.16]]
}).flat()
const shapes=[
  corners,corners,rod,rod,round,rod,corners,radial([0,.34],[.2,.47],[.44,.5],[.6,.44],[1,.2]),
  radial([0,.16],[.35,.38],[1,.5]),radial([0,.5],[1,.34]),radial([0,.36],[1,.5]),
  leaf,corners,leaf,corners.slice(0,4).map(([,x,y])=>[x,y,0]),radial([0,.34],[.22,.4],[1,.5]),corners,rod,
  radial([0,.4],[.23,.5],[1,.01]),rod
]

const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
function hull(points){
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const result=[]
  const add=(p,start)=>{
    let n=result.length
    while(n>start+1&&turn(result[n-2],result[n-1],p)<=1e-8){result.pop();n--}
    result.push(p)
  }
  for(const p of points)add(p,0)
  const pivot=result.length-1
  for(let i=points.length-2;i>=0;i--)add(points[i],pivot)
  result.pop()
  return result
}

function outline(q,radius) {
  if(!q.length)return ''
  if(radius<.006||q.length<3)return 'M'+q.map(p=>p.join(' ')).join('L')+(q.length>2?'Z':'')
  // Inset the ends of each straight run for a tangent quadratic corner.
  const toward=([x,y],[u,v])=>{
    const t=Math.min(.5,radius/(Math.hypot(u-x,v-y)||1))
    return fix(x+t*(u-x))+' '+fix(y+t*(v-y))
  }
  return q.map((p,i)=>(i?'L':'M')+toward(p,q[(i+q.length-1)%q.length])+'Q'+p.join(' ')+' '+toward(p,q[(i+1)%q.length])).join('')+'Z'
}

function projectPart(row,plan,c,s) {
  const [shape,finish,rgb,x,y,z,w,h,d,i,j,k,t,radius]=row
  const rotate=(x,y,z)=>{
    const a=2*(j*z-k*y),b=2*(k*x-i*z),e=2*(i*y-j*x)
    return [x+t*a+j*e-k*b,y+t*b+k*a-i*e,z+t*e+i*b-j*a]
  }
  const u=rotate(w,0,0),v=rotate(0,h,0),a=rotate(0,0,d)
  let near=-Infinity
  function point([p,q,r]){
    const X=x+p*u[0]+q*v[0]+r*a[0],Y=y+p*u[1]+q*v[1]+r*a[1],Z=z+p*u[2]+q*v[2]+r*a[2]
    const side=plan?Y:Z*c-X*s
    near=Math.max(side,near)
    return [fix(plan?X:X*c+Z*s),fix(plan?Z:-Y)]
  }
  const q=hull((shapes[shape]||corners).map(point))
  if(q.length<2)return null
  const center=plan?y:z*c-x*s
  let path=outline(q,shape===6||shape===16?Math.min(w,h,d)*.44:radius)
  if(shape===5||shape===17){
    const inner=hull(circle.map(([x,z])=>point([x*.454,0,z*.454])))
    if(inner.length>2)path+=outline(inner,0)
  }
  const glass=finish===10||finish===46
  const fill=finish===24?'#d8e3e3':glass?'#bed4d8':color(rgb)
  const alpha=glass?.68:1
  const edge=Math.min(.009,Math.max(.003,Math.min(w,h,d)*.4))
  return {path,fill,alpha,edge,rank:near*.64+center*.36}
}

/** Cache immutable views by the part arrays. A fresh survey follows each edit. */
export function symbol(rows,angle=0,plan=false,architectural=false){
  if(!rows?.length)return ''
  const key=plan?'top':String(angle)
  if(!drawings.has(rows))drawings.set(rows,{})
  const cache=drawings.get(rows)
  if(cache[key]!==undefined)return cache[key]
  const c=Math.cos(angle*rad),s=Math.sin(angle*rad)
  const parts=rows.map(row=>projectPart(row,plan,c,s)).filter(Boolean).sort((a,b)=>a.rank-b.rank)
  let result='',prev='',run=''
  const flush=()=>{if(run)result+='<path '+prev+' d="'+run+'"/>';run=''}
  for(const p of parts){
    const ink='fill="'+p.fill+'"'+(p.alpha<1?' fill-opacity="'+p.alpha+'"':'')+' stroke-width="'+fix(p.edge)+'"'
    // Only merge the lines of adjacent, flat trims. Overlapping silhouettes
    // need independent fills, even when they use the same paint.
    if(!architectural||prev!==ink)flush()
    prev=ink
    run+=p.path
  }
  flush()
  cache[key]='<g class="ink" stroke="'+(architectural?'#5c5147':'#3d3027')+'" stroke-opacity="'+(architectural?'.33':'.64')+'" stroke-linejoin="round" stroke-linecap="round"'+(architectural?'':' fill-rule="evenodd"')+'>'+result+'</g>'
  return cache[key]
}

const sheets=new WeakMap()
export const draftTab=a=>['opening','fitted','scheme'].includes(a.tab)
export function drawingSource(a,exporting=false) {
  const kind=a.status.before?1:!exporting&&draftTab(a)?5:0
  const key=kind===5?(a.wallPreview||a.runPreview||a.schemePreview||a.scope):a.scope
  const prev=sheets.get(a)
  if(prev?.key===key&&prev.kind===kind&&prev.scope===a.scope)return prev
  const next={kind,key,scope:a.scope,display:kind===5?a.g.read(5):a.scope,parts:a.g.survey(kind)}
  sheets.set(a,next)
  return next
}

