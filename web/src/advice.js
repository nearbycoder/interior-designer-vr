import { challenges } from '../../content/commissions.mjs'
import { clients } from '../../content/world.mjs'
import { categories, roles } from '../../content/catalog.mjs'
import { money } from './ui.js'
import { facts, typeOf } from './workspace.js'

export function portraitTile(id){
  return {src:'assets/art/clients'+(id>=12?'-'+(Math.floor(id/12)+1):'')+'.webp',row:Math.floor(id%12/4),col:id%4}
}
export function portrait(id){
  if(id>=24)return ''
  const {src,row,col}=portraitTile(id)
  return '<i class="portrait" aria-hidden="true" style="background-image:url('+src+');background-position:'+col*100/3+'% '+row*50+'%"></i>'
}

export function challenge(plan,report){
  if(![4,8].includes(plan.mode))return null
  const c=challenges[report.theme]
  if(!c)return null
  const progress=c.metric==='speed'?report.hours+' / '+report.target+' h':
    c.metric==='reserve'?(report.requirements<100?'Finish requests':money(plan.budget-report.cost)+' left'):
    Math.min(report.target,report.progress)+' / '+report.target
  return {...c,progress,done:report.condition===100}
}

export function requestHint(plan,report){
  const need=facts(plan).find(q=>q.have<q.count)
  if(need){
    const matching=plan.pieces.filter(v=>typeOf(v).tag===need.tag)
    if(need.tag===3&&matching.some(v=>!v.original&&!v.power))return 'Switch on a new or refinished light.'
    const old=matching.find(v=>v.original&&!v.locked)
    return categories[need.tag]+' · '+(old?'Refinish the '+typeOf(old).name.toLowerCase()+'.':'Add or refinish '+(need.count-need.have)+' more.')
  }
  return report.personal<100?clients[plan.client].detail:''
}

export function suggestion(plan,report){
  const c=clients[plan.client]
  const room=roles[plan.rooms[0].use_id].toLowerCase()
  const theme=challenge(plan,report)
  if(plan.changes===0)return 'Select a client request to open the matching collection, or give an existing piece a new finish.'
  if(report.hours>plan.days*8)return 'You’re over the schedule. Undo recent work or submit now with a time penalty.'
  if(report.requirements<100)return requestHint(plan,report)
  if(report.personal<100)return 'In the '+room+', '+c.detail[0].toLowerCase()+c.detail.slice(1)
  if(theme&&!theme.done)return theme.detail
  if(report.coverage<100)return 'Carry the design into a second room. A new finish or piece counts.'
  if(report.coordination<85)return 'Use more of the client’s chosen collection or its palette to tie the pieces together.'
  if(report.circulation<83)return 'Leave a clear route from the doorway through the main room. Try moving a large piece away from the center.'
  if(report.surfaces<2)return 'Try a new wall or floor finish. Two refinished surfaces help tie the room together.'
  if(report.beauty<90)return 'Check the lighting and add a different type of piece to the main room.'
  return 'The room is ready to present. Take a last look in the evening light or save a photograph.'
}

export function response(plan,r) {
  const client=clients[plan.client]
  if(r.score>=70&&r.personal===100)return client.thanks
  if(r.score>=82)return 'The colors feel right and I can see us using this space.'
  if(r.requirements===100&&r.personal<100)return 'You found the pieces I wanted. I’d still like to try a different arrangement.'
  if(r.requirements<60)return 'There are a few things on my wish list that I still need.'
  if(r.economy<90)return 'I like where this went. I wish we’d been able to finish sooner.'
  if(r.personal===100)return 'You picked up on the little detail I cared about most.'
  return 'It’s starting to feel familiar. I’d like one more pass on the details.'
}
