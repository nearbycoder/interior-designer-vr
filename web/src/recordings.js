// Offsets and lengths in seconds. A little silence either side of each cut
// keeps an MP3 decoder's frame padding out of the next line.
export const lines={
  brief:[.1,4.2,'Here’s the brief. Start with the piece they’ll use most.'],
  toys:[4.6,3.7,'Let’s keep the toy storage close to the sofa.'],
  dining:[9.1,3.6,'Pull two dining chairs up to the table.'],
  drink:[13.6,3.9,'Leave room for a drink beside the seat.'],
  bedside:[18.1,3.5,'A light by the bed would be lovely.'],
  desk:[22.6,3.5,'Let’s get some light on that desk.'],
  detail:[27.1,3.3,'That’s the detail they asked for.'],
  list:[31.6,3.1,'Every piece on their list is here.'],
  delighted:[36.1,4.3,'Oh, look at that. You’ve made it their room.'],
  review:[40.6,3.7,'Let’s take a look at what changed.']
}
export const tools={
  roller:[[.1,.78],[1,.8]],
  snap:[[2,.23],[2.4,.23]],
  shutter:[[2.8,.38]]
}
export const effects={select:.22,paint:.4,place:.4,reveal:.42,roller:.8,snap:.64,shutter:.75}
export const effectTracks=['finishing','select','paint','place','reveal']
export const tracks=['window-seat','partner','ambience',...effectTracks]
export const audioPrefs=['sound','effects','music','voice','ambient','air']

// Advice comes from the designer beside you. Clients keep their own dialogue.
const request={0:'toys',1:'dining',2:'bedside',3:'dining',4:'desk',5:'drink',17:'bedside',21:'drink',22:'desk'}
export function briefLine(p){
  if(!p.budget||p.mode===2||p.complete||!p.needs.length)return
  return request[p.client]||'brief'
}
export function matchLine(p,was,now,op){
  if(!was||!briefLine(p)||op==='undo'||op==='redo')return
  if(was.personal<100&&now.personal===100)return 'detail'
  if(was.requirements<100&&now.requirements===100)return 'list'
}
export function reviewLine(report){
  return report.score>=80&&report.personal===100&&report.requirements===100?'delighted':'review'
}
export function editSound(op,prefs,quiet){
  if(op==='paint')return 'roller'
  if(quiet)return 'select'
  if(op==='present')return 'reveal'
  if(op==='finish'||op==='opening')return 'paint'
  if((op==='drop'||op==='buy')&&(prefs?.snap||prefs?.align))return 'snap'
  return 'place'
}
