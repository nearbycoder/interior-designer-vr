import { families, styles, finishes } from '../../content/catalog.mjs'
import { properties } from '../../content/world.mjs'
import { features, competition } from '../../content/spotlight.mjs'
import { $, $$, modal, closeModal, confirmAction, clipboard, icon, ib, escape, pieceName, dots, color, piecePhoto, repository, saveJSON } from './ui.js'
import { documentFor, parseDesign, decodeDesign, shareURL, maxPayload } from './storage.js'
import { renderThumbnails } from './sample.js'
import { askName } from './projects.js'

const byKind={piece:'signatures',palette:'palettes',arrangement:'arrangements'}
const kindName={piece:'Furniture',palette:'Material palette',arrangement:'Arrangement',plan:'Project'}
function recipe(a,action) {
  if(action==='save-scheme')return documentFor('palette',a.name+' palette',{samples:structuredClone(a.scheme.samples)})
  if(action==='store-palette'||action==='share-palette')return documentFor('palette',styles[a.plan.style].range+' palette',{samples:a.library.samples.map(({finish,color})=>({finish,color}))})
  const all=action==='save-arrangement'
  const layout=a.collectLayout(all),{pieces}=layout
  if(!pieces.length)return null
  const group=pieces.length>1||all
  return documentFor(group?'arrangement':'piece',group?a.name+' arrangement':pieceName(layout,pieces[0]),{...layout,link:!all&&group})
}
function install(a,doc){
  const key=byKind[doc.kind]
  if(!key)return
  a.library[key].push(doc)
  a.savePrefs()
  a.alert('Saved to your design board','ok')
  a.draw()
}
export function saveRecipe(a,action){
  const doc=recipe(a,action)
  if(!doc)return a.alert('Place a piece first.','error')
  const signature=action==='register'
  if(signature&&(!a.firm.studio||a.firm.designs>=50))return a.alert('Expand your studio to register up to 50 designs.','error')
  if(signature&&doc.kind!=='piece')return a.alert('Ungroup the piece before registering a design.','error')
  askName(signature?'Register a signature':doc.kind==='piece'?'Save this piece':doc.kind==='palette'?'Name this palette':'Name this arrangement',doc.name,name=>{
    if(signature&&!a.op('invest',4))return
    doc.name=name
    install(a,doc)
  },signature?'Register · $850':'Save',signature?'<p>Each registered design adds $90 to your base fee for commissions.</p>':'')
}
export function exportRecipe(a,action,type,id){
  const doc=action==='download-recipe'?a.library[type][id]:recipe(a,action)
  if(doc)sharing(a,doc)
}
export function reuse(a,doc){
  if(doc.kind==='palette'){
    const list=a.library.samples
    for(const {color,finish} of doc.value.samples){
      if(!list.some(s=>s.color===color&&s.finish===finish))list.push({color,finish})
    }
    a.library.samples=list.slice(-36)
    a.savePrefs()
    a.tab='board'
    a.draw()
    a.alert('Palette added to your material samples','ok')
    return
  }
  if(!a.editable)return a.alert('Open an editable project first.','error')
  if(doc.kind==='piece')return a.applyLayout(doc)
  const el=modal('<div class="kicker">Arrangement</div><h2 id="dialog-heading">'+escape(doc.name)+'</h2><p>Place '+doc.value.pieces.length+' pieces at current catalog prices. Replace clears unlocked furniture first. If the arrangement won’t fit, the room stays as it is.</p><div class="actions"><button class="btn secondary" data-keep>Add to room</button><button class="btn wine" data-replace>Replace furniture</button></div>','confirm')
  $('[data-keep]',el).onclick=()=>{closeModal();a.applyLayout(doc)}
  $('[data-replace]',el).onclick=()=>{closeModal();a.applyLayout(doc,true)}
}
function pic(doc) {
  if(doc.kind==='plan')return '<img class="share-photo" loading="lazy" src="assets/rooms/'+doc.value.property+'.webp" alt="Property reference">'
  if(doc.kind==='palette')return '<div class="share-samples">'+dots(doc.value.samples.map(s=>s.color),16)+'</div>'
  return '<div class="share-samples">'+doc.value.pieces.slice(0,3).map((v,i)=>piecePhoto(v,i)).join('')+'</div>'
}
export function acceptDocument(a,doc) {
  const project=doc.kind==='plan'
  const v=doc.value
  const subtitle=project?escape(properties[v.property].name)+' · '+v.rooms.length+' rooms · '+v.pieces.length+' pieces':doc.kind==='palette'?v.samples.length+' material samples':doc.kind==='piece'?escape(pieceName(v,v.pieces[0])):v.pieces.length+' pieces'
  const el=modal(pic(doc)+'<div class="share-body"><div class="kicker">Shared '+kindName[doc.kind].toLowerCase()+'</div><h2 id="dialog-heading">'+escape(doc.name)+'</h2><p>'+subtitle+'</p><p>'+(project?'This opens a new Creative project. Your studio balance and current work are kept separately.':'Save it on your design board to use with this or any future project.')+'</p><div class="actions"><button class="btn secondary" data-close>Cancel</button><button class="btn wine" data-remix>'+icon(project?'copy':'bookmark')+(project?'Open a copy':'Save to board')+'</button></div></div>','shared-project')
  renderThumbnails(a,el,()=>doc)
  $('[data-remix]',el).onclick=async()=>{
    closeModal()
    if(project)await a.start({remix:v,name:doc.name})
    else{a.tab='board';install(a,doc)}
  }
}

export function importDesign(a) {
  const el=modal('<div class="kicker">File or link</div><h2 id="dialog-heading">Import a design</h2><p>Open an Interior Designer VR layout, custom piece, arrangement or color palette.</p><div class="drop-zone">'+icon('file-plus-2')+'<span>Choose a JSON file</span><input type="file" accept="application/json,.json" aria-label="Choose a JSON file"></div><textarea rows="3" aria-label="Design link" placeholder="Or paste a shared link or JSON"></textarea><div class="actions"><button class="btn wine" data-load>Open design'+icon('arrow-right')+'</button></div>','confirm')
  const open=value=>{
    try{
      const text=value.trim()
      acceptDocument(a,text.startsWith('{')?parseDesign(text):decodeDesign(text.split('#play=').pop()))
    }catch(e){a.alert(e.message,'error')}
  }
  $('[data-load]',el).onclick=()=>open($('textarea',el).value)
  $('input',el).onchange=async e=>{
    const file=e.target.files?.[0]
    if(!file)return
    if(file.size>maxPayload*3)return a.alert('Choose a smaller design file.','error')
    try{open(await file.text())}catch{a.alert('The file could not be read.','error')}
  }
}

function issueDraft(doc,url) {
  const c=competition()
  const daily=doc.kind==='plan'&&doc.value.mode===8,contest=doc.kind==='plan'&&doc.value.mode===4&&doc.value.seed===c.settings.seed
  const title='[Design] '+(contest?c.stamp+' · '+c.title+' · ':daily?'Daily '+doc.value.seed+' · ':'')+doc.name
  const body='[Open my '+kindName[doc.kind].toLowerCase()+']('+url+')\n\n'+(contest?'Monthly theme · '+c.title+'\n':daily?'Daily challenge · '+doc.value.seed+'\n':'')+'Add a few words about your design and attach a screenshot here.'
  return repository+'/issues/new?title='+encodeURIComponent(title)+'&body='+encodeURIComponent(body)
}
export function sharing(a,doc=a.sheet()){
  const url=shareURL(doc)
  const draft=issueDraft(doc,url)
  const long=draft.length>7500
  const el=modal('<div class="kicker">Export &amp; share</div><h2 id="dialog-heading">'+escape(doc.name)+'</h2><p>Anyone with the link can open a copy. Your studio balance, other projects and saved photos stay on this device.</p>'+
    '<div class="share-link"><input readonly aria-label="Share link" value="'+escape(url)+'">'+ib('copy','copy-url','Copy link')+'</div>'+
    '<div class="actions"><button class="btn wine" data-json>'+icon('download')+'Export JSON</button>'+(navigator.share&&url.length<8000?'<button class="btn secondary" data-native>'+icon('share-2')+'Share</button>':'')+'</div>'+
    '<div class="menu-list"><button data-import>'+icon('upload')+'Import a design or piece</button><button data-community>'+icon('earth')+'Browse the community</button>'+
    '<a href="'+escape(long?repository+'/issues/new?title='+encodeURIComponent('[Design] '+doc.name):draft)+'" target="_blank" rel="noopener noreferrer">'+icon('github')+'Prepare a public submission'+icon('arrow-up-right')+'</a></div>'+
    '<p class="fine-print">'+(long?'Copy the link above and paste it into the submission. ':'')+'Only submit designs you want to make public. You can review and post on GitHub.</p>','confirm sharing')
  $('[data-action=copy-url]',el).onclick=()=>clipboard(url)
  $('input',el).onfocus=e=>e.target.select()
  $('[data-json]',el).onclick=()=>saveJSON(doc,doc.name)
  $('[data-import]',el).onclick=()=>importDesign(a)
  $('[data-community]',el).onclick=()=>community(a)
  const native=$('[data-native]',el)
  if(native)native.onclick=()=>navigator.share({title:doc.name,url}).catch(e=>{if(e.name!=='AbortError')clipboard(url)})
}

export function submissions(issues) {
  const result=[]
  if(!Array.isArray(issues))return result
  for(const item of issues){
    if(!item||item.pull_request||!Number.isInteger(item.number)||!/^\[Design\]/i.test(item.title))continue
    const token=item.body?.match(/#play=([A-Za-z0-9_-]+)/)?.[1]
    if(!token)continue
    try {
      const doc=decodeDesign(token)
      result.push({doc,id:item.number,author:String(item.user?.login||'Community member'),likes:Number(item.reactions?.['+1']||0)})
    }catch{}
    if(result.length>=24)break
  }
  return result
}
export function community(a){
  const c=competition()
  const cards=features.map((p,i)=>'<button class="feature-card" data-feature="'+i+'"><img src="assets/rooms/'+p.property+'.webp" loading="lazy" alt=""><strong>'+escape(p.title)+'</strong><small>'+escape(p.author)+' · '+p.tag+'</small></button>').join('')
  const el=modal('<div class="kicker">Open studio</div><h2 id="dialog-heading">Community gallery</h2>'+
    '<div class="competition"><div><small>Monthly theme · '+c.stamp+'</small><h3>'+c.title+'</h3><p>'+c.description+'</p><p>Share your entry on GitHub. Vote for favorites with a thumbs up.</p></div><button class="btn ivory" data-join>'+icon('trophy')+'Enter the theme</button></div>'+
    '<div class="feature-cards">'+cards+'</div><div class="feed-heading"><h3>Open submissions</h3><button class="btn secondary" data-share>'+icon('share-2')+'Share mine</button></div><div id="open-shares"><p>Loading public designs from GitHub…</p></div>'+
    '<a class="text-link" href="'+repository+'/issues?q=is%3Aissue+is%3Aopen+%22%5BDesign%5D%22" rel="noopener noreferrer" target="_blank">All entries on GitHub '+icon('arrow-up-right')+'</a>','library community-modal')
  $('[data-join]',el).onclick=()=>{closeModal();a.start(c.settings)}
  $('[data-share]',el).onclick=()=>sharing(a)
  for(const b of $$('[data-feature]',el))b.onclick=()=>{
    const p=features[+b.dataset.feature]
    closeModal()
    a.start({property:p.property,style:p.style,variant:1,mode:1,name:p.title})
  }
  const feed=$('#open-shares',el)
  const signal=el.session.signal
  const api='https://api.github.com/repos/nearbycoder/interior-designer-vr/issues?state=open&per_page=50'
  fetch(api,{signal,credentials:'omit',referrerPolicy:'no-referrer'}).then(async res=>{
    if(!res.ok)throw Error()
    const rows=submissions(await res.json()).sort((a,b)=>b.likes-a.likes)
    if(signal.aborted)return
    feed.innerHTML=rows.length?rows.map(({doc,author,id,likes},i)=>'<div class="entry"><button data-row="'+i+'">'+pic(doc)+'<span><strong>'+escape(doc.name)+'</strong><small>'+kindName[doc.kind]+' by '+escape(author)+'</small></span></button><a class="chip" href="'+repository+'/issues/'+id+'" target="_blank" rel="noopener noreferrer">'+icon('heart')+likes+' · Vote '+icon('arrow-up-right')+'</a></div>').join(''):'<p>No open submissions yet. Share a room, a piece or a palette to get the gallery started.</p>'
    renderThumbnails(a,feed,node=>rows[Number(node.closest('[data-row]').dataset.row)].doc)
    for(const b of $$('[data-row]',feed))b.onclick=()=>acceptDocument(a,rows[+b.dataset.row].doc)
  }).catch(()=>{if(!signal.aborted)feed.innerHTML='<p>The public feed is unavailable. You can still play the featured rooms or import a link.</p>'})
}
