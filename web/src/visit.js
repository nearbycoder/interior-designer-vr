import { clients, properties, modes } from '../../content/world.mjs'
import { categories, families, finishes, unpack } from '../../content/catalog.mjs'
import { visits, praise, wallLines, paperLines, floorLines, kept, restored, gone, missing, overspent, thrifty } from '../../content/visits.mjs'
import { newSeed } from './storage.js'
import { SURFACE, facts, canStart } from './workspace.js'
import { requestHint } from './advice.js'
import { briefLine, reviewLine } from './recordings.js'

// The poses in figure.blood.
export const POSE=Object.freeze({still:0,wave:1,cover:2,gasp:3,clap:4,point:5,think:6,heart:7,cheer:8,explain:9,shrug:10})
export const SCENE=Object.freeze({none:0,hello:1,work:2,before:3,cover:4,react:5,verdict:6,offers:7})

const hues=[['cream',0xeee4d2],['white',0xf6f3ee],['sand',0xd9c2a0],['stone',0xc4b8a8],['gray',0x8f8c88],['charcoal',0x3c3a39],['black',0x1d1b1b],['caramel',0xb97a45],['walnut',0x6b4730],['chocolate',0x442c20],
  ['terracotta',0xb5593c],['rust',0x93432a],['red',0xb02a30],['burgundy',0x6e2438],['blush',0xdcaea1],['pink',0xcf6f8d],['plum',0x5f3350],['lilac',0xa795bd],['mustard',0xd39c2e],['golden',0xc9a05c],
  ['sage',0x9ba88b],['olive',0x6b6b3c],['forest green',0x2f4a38],['emerald',0x1f6b53],['teal',0x33696b],['sky blue',0x93b6c9],['blue',0x44688f],['navy',0x26324d]]
/** The nearest name a person would use. Lightness counts a little less than hue. */
export function colorName(rgb){
  const split=c=>[c>>16&255,c>>8&255,c&255]
  const a=split(rgb),light=v=>(v[0]*3+v[1]*6+v[2])/10
  let best='',least=1e9
  for(const [name,c] of hues){
    const b=split(c),la=light(a),lb=light(b)
    const d=a.reduce((n,v,i)=>n+((v-la)-(b[i]-lb))**2,0)*1.5+(la-lb)**2*.8
    if(d<least){least=d;best=name}
  }
  return best
}
const lower=s=>s[0].toLowerCase()+s.slice(1)
const upper=s=>s[0].toUpperCase()+s.slice(1)
const fill=(line,words)=>upper(line.replace(/\{(\w)\w*\}/g,(_,k)=>words[k]))
const nameOf=sku=>lower(families[unpack(sku).family].name)
const first=name=>name.split(' ')[0]
/** How long a line stays up, at an easy reading pace. */
const seconds=text=>Math.min(9,1.5+text.split(' ').length*.3)

/** The piece a client would hate to lose, and what became of it. */
export function heirloom(g){
  if(g.command('heirloom'))return null
  const [id,sku,,state,tip]=g.args
  return id?{id,sku,name:nameOf(sku),state,tip}:null
}

export function helloLines(plan,dear){
  const c=clients[plan.client],v=visits[plan.client],pair=c.name.includes('&')
  const lines=[{text:v.hi,pose:POSE.wave},{text:c.brief,pose:POSE.explain}]
  if(dear)lines.push({text:fill(v.dear,{i:dear.name}),pose:POSE.point,target:dear.id,who:pair?1:0})
  lines.push({text:'Ring the bell when you want '+(pair?'us':'me')+' to see it. Good luck!',pose:POSE.heart})
  return lines
}

export function starsFor(score){return score>=92?5:score>=80?4:score>=65?3:score>=48?2:1}

/** What a client says once the sheets are off. Every line but the first and last is about something the
 * player really did, or left out. */
export function reactLines(plan,report,dear=null,room=0){
  const c=clients[plan.client],v=visits[plan.client],stars=starsFor(report.score),pair=c.name.includes('&')
  const pick=(list,salt)=>list[(plan.seed*7+salt*13+plan.pieces.length)%list.length]
  const lines=[{text:stars>=4?v.wow:stars===3?v.fine:v.hm,pose:stars>=4?POSE.gasp:stars===3?POSE.heart:POSE.think}]
  const fresh=plan.pieces.filter(p=>!p.original&&p.room===room&&p.id!==dear?.id)
  const wanted=new Set(plan.needs.map(n=>n.tag))
  const tagOf=p=>families[unpack(p.sku).family].tag
  const styled=p=>unpack(p.sku).style===plan.style
  const ranked=fresh.filter(p=>praise[tagOf(p)]).sort((a,b)=>(wanted.has(tagOf(b))*900+styled(b)*500+b.price)-(wanted.has(tagOf(a))*900+styled(a)*500+a.price))
  const notes=[]
  const about=(p,salt)=>({text:fill(pick(praise[tagOf(p)],salt),{c:colorName(p.color),n:nameOf(p.sku)}),pose:POSE.point,target:p.id,who:pair&&salt%2?1:0})
  if(ranked[0]&&stars>1)notes.push(about(ranked[0],1))
  const sides=plan.rooms[room].sides
  const wall=[0,1,2,3].filter(i=>sides[i].cost>0&&sides[i].opening!==3).sort((a,b)=>sides[b].cost-sides[a].cost)[0]
  if(wall!==undefined&&stars>1){
    const s=sides[wall],plain=s.finish===0||s.finish===28
    notes.push({text:fill(pick(plain?wallLines:paperLines,2),{c:colorName(s.color),f:finishes[s.finish]}),pose:POSE.point,target:SURFACE+room*8+wall})
  }else if(sides[4].cost>0&&stars>1)notes.push({text:fill(pick(floorLines,2),{f:finishes[sides[4].finish]}),pose:POSE.explain,target:SURFACE+room*8+4})
  if(dear){
    const text=fill(pick([,kept,restored,gone][dear.state],3),{i:dear.name})
    notes.push({text,pose:dear.state===3?POSE.shrug:POSE.heart,target:dear.state===3?0:dear.id,who:pair?1:0})
  }
  const short=facts(plan).find(q=>q.have<q.count)
  if(short)notes.push({text:missing[short.tag],pose:POSE.shrug})
  else if(report.personal<100&&stars<5)notes.push({text:'One small thing. '+c.detail,pose:POSE.think})
  else{
    const second=ranked.find(p=>tagOf(p)!==tagOf(ranked[0]))
    if(second&&notes.length<3)notes.push(about(second,4))
  }
  if(plan.budget&&report.cost>plan.budget)notes.push({text:overspent,pose:POSE.shrug})
  else if(notes.length<4&&plan.budget&&report.cost<plan.budget*.6&&stars>=4)notes.push({text:thrifty,pose:POSE.heart})
  lines.push(...notes.slice(0,4))
  lines.push(report.personal===100&&stars>=3?{text:c.thanks+(stars>=4?' '+v.bye:''),pose:POSE.heart}:{text:stars>=4?v.bye:stars===3?'Thank you. I mean it.':'Thank you for trying. Really.',pose:stars>=3?POSE.heart:POSE.explain})
  return lines
}

/** Three jobs a player could start right now, each with a different client and a reason to take it. */
export function offers(g,firm,last,seeds=newSeed){
  const out=[],seen=new Set([last])
  const homes=properties.filter(p=>!canStart(0,p,firm)).sort((a,b)=>b.value-a.value)
  const add=(mode,choices,tag)=>{
    for(let i=0;i<24;i++){
      const site=choices[Math.floor(i/3)%choices.length]
      const options={mode,property:site.id,style:(site.style+i)%16,variant:0,seed:seeds()}
      const deal=g.offer(options)
      if(seen.has(deal.client)&&i<23)continue
      seen.add(deal.client)
      const prestige=mode===3?14000:mode===7?8000:3400
      const fee=mode===6?0:Math.floor(prestige+deal.budget/6+firm.studio*650+firm.designs*90)
      out.push({options,deal,site,client:clients[deal.client],fee,tag})
      return
    }
  }
  const fresh=homes.slice(0,Math.max(3,Math.ceil(homes.length/2)))
  const rest=homes.filter(p=>!fresh.includes(p))
  add(0,fresh,'Best fee')
  add(0,rest.length?rest:homes,firm.reputation<45?'Unlocks level 2':'Good neighbors')
  const grand=properties.filter(p=>p.value>=1500000)
  if(firm.reputation>=175&&firm.studio)add(3,grand,'A grand house')
  else add(6,homes,'One room, quick')
  return out
}

/** Runs the visits of a headset session. The simulation moves everyone; this decides what they say. */
export class Visits {
  constructor(menu){
    this.menu=menu
    this.lines=[]
    this.scene=0
    this.line=0
    this.asked=0
    this.met=null
    this.offers=[]
  }
  get a(){return this.menu.a}
  get client(){return clients[this.a.plan.client]}
  get job(){return this.a.priced&&!this.a.plan.complete&&this.a.plan.mode!==2}
  cue(lines){
    this.lines=lines
    lines.forEach((l,i)=>this.a.g.command('xr',28,i,l.who||0,l.pose,seconds(l.text),l.target||0))
  }
  play(scene,stars=0){
    if(this.a.g.command('xr',27,scene,this.lines.length,this.a.plan.client,stars))return false
    this.a.sound?.dialogue?.(scene===SCENE.hello||scene===SCENE.before)
    if(scene===SCENE.before||scene===SCENE.offers){
      this.menu.tip=''
      this.menu.tool=0
      this.menu.measuring=false
    }
    return true
  }
  /** A project opened. A new job starts with its client at the door. */
  open(fresh){
    this.asked=0
    this.line=0
    this.lines=[]
    this.offers=[]
    this.result=null
    this.met=null
    this.dear=null
    this.scene=0
    if(this.menu.ar||!this.job){this.a.g.command('xr',27,0);return false}
    this.dear=heirloom(this.a.g)
    this.count()
    if(!fresh){this.play(SCENE.work);this.scene=SCENE.work;return false}
    this.cue(helloLines(this.a.plan,this.dear))
    return this.play(SCENE.hello)
  }
  count(){
    const now=facts(this.a.plan).map(q=>q.have>=q.count)
    now.push((this.a.report||this.a.g.read(3)).personal===100)
    const last=this.met
    this.met=now
    return last?now.findIndex((v,i)=>v&&!last[i]):-1
  }
  /** After every edit: a wish that just came true is worth a moment. */
  edited(){
    if(!this.job||this.menu.ar)return
    this.asked=0
    this.dear=heirloom(this.a.g)
    const i=this.count()
    if(i<0)return
    const {a}=this,need=a.plan.needs[i]
    const tag=need?.tag??this.client.nearby
    const fresh=a.plan.pieces.findLast(p=>!p.original&&families[unpack(p.sku).family].tag===tag&&(tag!==3||p.power>0))
    if(fresh)a.g.command('xr',29,fresh.id)
    const left=this.met.filter(v=>!v).length
    this.menu.notice(left?(need?categories[tag]:'Personal touch')+' done. '+left+(left>1?' wishes':' wish')+' to go.':'That’s everything on the list. Ring the bell!','ok')
  }
  /** The seconds left to ring again pass with the game, so a stutter or a pause never spends them. */
  pass(dt){
    if(this.asked>0)this.asked-=dt
    // Count the stars and fanfare in simulation time, including slow frames.
    if(this.scene===SCENE.verdict&&this.reviewIn>0){
      this.reviewIn-=dt
      if(this.reviewIn<=0)this.a.sound.say(reviewLine(this.a.report))
    }
  }
  /** The bell, a folder, or the plaque under the folders. */
  answer(choice){
    if(choice===4){this.scene=0;return}
    if(choice>0){
      const o=this.offers[choice-1]
      if(o)return this.a.start({...o.options,name:o.site.name})
      return
    }
    const {a,menu}=this
    if(a.plan.mode===2&&!a.plan.complete)return menu.notice('Sell the home from the tablet when you’re ready.')
    if(!this.job)return this.browse()
    a.g.command('xr',22)
    const wet=a.g.args[2]>0
    if(!a.plan.changes)return menu.notice(wet?'Finish the coat before ringing again.':'Change something first, then ring again.','error')
    if(this.asked<=0){
      this.asked=15
      if(wet)return menu.notice('Finish the wet paint, or ring again to discard it and present.')
      const hint=requestHint(a.plan,a.report||a.g.read(3))
      return menu.notice(hint?hint+' Ring again to show anyway.':'Ready? Ring again to show '+first(this.client.name)+'.','ok')
    }
    this.asked=0
    this.present()
  }
  present(){
    const r=this.a.report
    this.lines=[]
    this.dear=heirloom(this.a.g)
    this.play(SCENE.before,starsFor(r.score))
  }
  browse(){
    const {a}=this
    this.offers=offers(a.g,a.firm,a.plan.client)
    this.play(SCENE.offers)
  }
  /** The simulation reached a scene or a line. */
  reach(scene,line){
    const {a}=this
    const previous=this.scene
    this.scene=scene
    this.line=line
    if(scene!==previous){
      if(scene===SCENE.work){
        a.sound?.dialogue?.(false)
        if(previous===SCENE.hello&&!a.plan.changes)a.sound?.say?.(briefLine(a.plan))
      }
      if(scene===SCENE.verdict){
        // Let the client finish speaking and the stars ring out first.
        a.sound?.dialogue?.(false)
        this.reviewIn=starsFor(a.report.score)>=4?3.55:2.4
      }
      if(scene===SCENE.offers)a.sound?.dialogue?.(false)
    }
    if(scene===SCENE.cover){
      // The curtain is down: the job is finished, and what they say depends on what they will see.
      const firm={...a.firm},r=a.report,dear=this.dear
      if(!a.portfolio())return a.g.command('xr',27,SCENE.work)
      this.result={score:r.score,fee:r.fee,tip:a.record.settlement.tip,rep:r.rep,award:r.award,before:firm.reputation,after:a.firm.reputation}
      this.cue(reactLines(a.plan,r,dear,a.status.room))
      a.g.command('xr',30,this.lines.length)
    }
    if(scene===SCENE.offers&&!this.offers.length)this.offers=offers(a.g,a.firm,a.plan.client)
  }
}
export const describeOffer=o=>({name:o.client.name,title:o.client.title,place:o.site.name,mode:modes[o.options.mode].name,needs:o.deal.needs.map(q=>categories[q.tag])})
