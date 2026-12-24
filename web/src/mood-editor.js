import {$,$$,modal,closeModal,download,escape,color,parseColor,options,photo,icon,money,toast} from './ui.js'
import {finishes,styles,forms,sku,families,unpack} from '../../content/catalog.mjs'
import {properties} from '../../content/world.mjs'
import {sheet,Collage,maxCards,boardSamples,template,ideas,measure,pickCard,swatchSet,constrain,newCard,position,pointInCard,labelForCard} from './mood.js'
import {mediaBank,paintBoard,imageColors,finishedBoard} from './mood-paint.js'
import {localId,documentFor} from './storage.js'
import {defaultFinish} from './panels.js'

const tabs=[['spaces','Spaces','images'],['pieces','Pieces','armchair'],['finishes','Finishes','swatch-book'],['personal','Photos','camera']]
const btn=(key,symbol,label,cls='ib')=>'<button class="'+cls+'" data-mood="'+key+'" title="'+label+'" aria-label="'+label+'">'+icon(symbol)+(cls.includes('ib')?'':'<span>'+label+'</span>')+'</button>'
const controls=()=>btn('back','layers','Send back')+btn('front','layers-2','Bring forward')+btn('copy','copy','Duplicate')+btn('delete','trash-2','Remove card')
const combine=(old,samples)=>{
  const result=old.slice()
  for(const s of samples){
    const at=result.findIndex(t=>s.color===t.color&&s.finish===t.finish)
    if(at!==-1)result.splice(at,1)
    result.push({color:s.color,finish:s.finish})
  }
  return result.slice(-36)
}
const encoded=(canvas,type,quality)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode this image.')),type,quality))
const capRatio=r=>Math.min(1.42,Math.max(.5,r))
async function localPhoto(a,file){
  if(!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)||file.size>25*1024*1024)throw Error('Choose a JPG, PNG, WebP or AVIF up to 25 MB.')
  const url=URL.createObjectURL(file)
  try{
    const img=new Image()
    img.src=url
    await img.decode()
    const {naturalWidth:w,naturalHeight:h}=img
    if(w*h>64000000)throw Error('Choose an image below 64 megapixels.')
    const k=Math.min(1,1600/Math.max(w,h)),c=document.createElement('canvas')
    c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k))
    const ctx=c.getContext('2d',{alpha:false})
    ctx.fillStyle='#faf7ef';ctx.fillRect(0,0,c.width,c.height)
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(img,0,0,c.width,c.height)
    const blob=await encoded(c,'image/jpeg',.92)
    const item={id:localId(),project:a.record.id,name:file.name.replace(/\.[^.]+$/,'').slice(0,48)||'Personal photo',kind:'reference',date:Date.now(),blob,ratio:capRatio(h/w)}
    await a.vault.photo(item)
    return item
  }finally{URL.revokeObjectURL(url)}
}

const markup=`
    <div class="mood-head">
      <div><div class="kicker" id="dialog-heading" tabindex="-1" autofocus>Mood board</div><input aria-label="Board title" data-m-title maxlength="48"></div>
      <div class="mood-history">${btn('undo','undo-2','Undo')}${btn('redo','redo-2','Redo')}</div>
      <div class="mood-publish">${btn('palette','bookmark','Save palette','btn secondary')}${btn('png','download','Export PNG','btn wine')}</div>
    </div>
    <div class="mood-grid">
      <div class="mood-studio">
        <div class="mood-sub">
          <select data-m-template aria-label="Board layout"><option value="">Layout</option><option value="0">Collection sheet</option><option value="1">Layered collage</option><option value="2">Blank page</option></select>
          <div class="mood-paper" aria-label="Paper color">${[0xfaf7ef,0xf5edea,0xebeee5,0xeeeff1,0xffffff].map(i=>'<button title="Paper '+color(i)+'" data-paper="'+i+'" style="--c:'+color(i)+'"></button>').join('')}</div>
          ${btn('note','pencil','Add note','mini')}
        </div>
        <div class="mood-pad"><canvas width="1440" height="1000" tabindex="0" aria-label="Mood board. Pick a card here or in the list below, then drag or use the arrow keys to move it."></canvas></div>
        <div class="mood-tools">
          <select data-m-card aria-label="Select a card"></select>
          <div>${controls()}</div>
          <span class="mood-count"></span>
        </div>
      </div>
      <div class="mood-panel">
        <div class="mood-adjust"></div>
        <div class="mood-tabs">${tabs.map(([id,label,mark])=>'<button data-m-tab="'+id+'">'+icon(mark)+'<span>'+label+'</span></button>').join('')}</div>
        <div class="mood-items"></div>
      </div>
    </div>`

export function editMood(a){
  const record=a.record
  const state=new Collage(record.mood||template(record),board=>{
    record.mood=structuredClone(board)
    if(a.record===record)a.save()
  })
  const pictures=new Map(),urls=new Map()
  let frame=0,move=null,preview=null,colors=[],guides=[],picking=false
  let section='spaces',collection=a.plan.style,form=0,query='',filter=0
  const ui=modal(markup,'mood-modal',()=>{
    cancelAnimationFrame(frame)
    bank.close()
    urls.forEach(u=>URL.revokeObjectURL(u))
    a.draw()
  })
  const signal=ui.session.signal
  const find=s=>$(s,ui),on=(k,fn)=>ui.addEventListener(k,fn,{signal})
  const canvas=find('canvas'),adjust=find('.mood-adjust'),items=find('.mood-items')
  const control=k=>find('[data-mood="'+k+'"]')
  const bank=mediaBank(pictures,refresh)
  const title=find('[data-m-title]')
  const menu=find('[data-m-card]')
  const panel=find('.mood-panel')
  function refresh(){
    if(!signal.aborted&&!frame)frame=requestAnimationFrame(()=>{
      frame=0
      paintBoard(canvas,state.board,bank,state.index,guides)
    })
  }
  function update(keepInspector=false){
    preview=null
    picking=false
    canvas.classList.remove('picking')
    control('undo').disabled=!state.past.length
    control('redo').disabled=!state.future.length
    control('palette').disabled=!boardSamples(state.board).length
    for(const key of ['delete','copy','front','back'])control(key).disabled=!state.card
    if(state.card){
      control('front').disabled=state.index===state.board.cards.length-1
      control('back').disabled=state.index===0
    }
    title.value=state.board.title
    menu.innerHTML=options(state.board.cards.map((c,i)=>({id:i,name:String(i+1).padStart(2,'0')+'   '+labelForCard(c)})),state.index,'Select a card')
    menu.value=String(state.index)
    find('.mood-count').textContent=state.board.cards.length+' / '+maxCards
    for(const b of $$('[data-paper]',ui))b.setAttribute('aria-pressed',String(+b.dataset.paper===state.board.paper))
    bank.prune(state.board)
    if(!keepInspector)inspector()
    refresh()
  }
  const limits=(field,name,v,min,max,step,unit)=>'<label class="mood-size"><span>'+name+' <output>'+v+unit+'</output></span><input type="range" data-m-edit="'+field+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></label>'
  function inspector(){
    const c=state.card
    if(!c){
      adjust.innerHTML='<h3>Make it yours</h3><p>Drag cards into place. Select one to adjust it, sample a color or try a piece in the room.</p>'
      return
    }
    const note=c.kind==='note',sample=c.kind==='sample',piece=c.kind==='piece'
    const label=note?'<textarea maxlength="148" data-m-edit="body" rows="2" aria-label="Design note">'+escape(c.body)+'</textarea>':
      '<input type="text" data-m-edit="caption" aria-label="Card label" maxlength="52" value="'+escape(c.caption)+'" placeholder="'+escape(labelForCard(c))+'">'
    const tools=sample||note?
      '<div class="mood-swatch"><input aria-label="Custom color" type="color" value="'+color(c.color)+'" data-m-edit="color">'+
      '<input type="text" data-m-edit="hex" aria-label="Hex color" value="'+color(c.color).toUpperCase()+'" maxlength="7">'+
      (sample?'<select data-m-edit="finish" aria-label="Material">'+options(finishes,c.finish)+'</select>':'')+'</div>':
      '<div class="mood-pair">'+btn('pipette','pipette','Pick color','mini')+btn('extract','palette','Extract palette','mini')+'</div>'
    let button=''
    if(piece&&a.editable){
      const q=a.g.info(c.key)
      button=a.plan.mode===0&&q.tier>a.status.tier?'<p>Unlock collection level '+q.tier+' to place this piece.</p>':
        btn('buy','plus','Place piece'+(a.priced?' · '+money(q.price):''),'btn wine')
    }
    if(sample&&a.editable)button=btn('brush','paint-roller','Use this finish','btn wine')
    adjust.innerHTML='<div class="mood-choice">'+label+'</div>'+tools+
      '<div class="mood-pair">'+limits('w','Size',c.w,106,sample?510:note?880:1115,1,'')+
      limits('rotation','Angle',c.rotation,-35,35,1,'°')+'</div>'+button
  }
  function renderItems(){
    items.replaceChildren()
    for(const b of $$('[data-m-tab]',ui))b.setAttribute('aria-pressed',String(b.dataset.mTab===section))
    if(section==='spaces'){
      items.innerHTML='<h4>Editorial inspiration</h4><div class="mood-thumbs">'+ideas.map(([src,label],i)=>'<button data-m-art="'+i+'"><img src="assets/art/'+src+'.webp" alt="">'+label+'</button>').join('')+'</div>'+
        '<h4>Furnished spaces</h4><div class="mood-thumbs">'+properties.map(p=>'<button data-m-room="'+p.id+'"><img loading="lazy" src="assets/rooms/'+p.id+'.webp" alt="">'+p.name+'</button>').join('')+'</div>'
    }
    if(section==='pieces'||section==='finishes'){
      items.innerHTML='<div class="mood-pair"><select data-m-style aria-label="Style">'+options(styles,collection)+'</select>'+
        (section==='pieces'?'<select data-m-form aria-label="Form">'+options(forms,form)+'</select>':btn('set','palette','Add collection','mini'))+'</div>'
      if(section==='pieces'){
        items.insertAdjacentHTML('beforeend','<div class="mood-pair"><input data-m-search type="search" aria-label="Find furniture" placeholder="Find furniture" value="'+escape(query)+'"><button data-m-favorites aria-pressed="'+!!filter+'" class="mini">'+icon('heart')+'Pinned</button></div><div class="mood-thumbs"></div>')
        products()
      }else{
        const row=(s,i)=>'<button data-m-sample="'+i+'" title="'+finishes[s.finish]+' '+color(s.color)+'"><i class="mat-'+s.finish+'" style="--c:'+color(s.color)+'"></i><span>'+finishes[s.finish]+'</span></button>'
        const entries=samples()
        const n=6+a.library.samples.length
        items.insertAdjacentHTML('beforeend','<h4>Palette &amp; saved samples</h4><div class="mood-chips">'+entries.slice(0,n).map(row).join('')+'</div><h4>Material library</h4><div class="mood-chips">'+entries.slice(n).map((c,i)=>row(c,n+i)).join('')+'</div>')
      }
    }
    if(section==='personal'){
      items.innerHTML='<label class="mood-import btn secondary">'+icon('upload')+'Import a photo<input type="file" data-m-file accept="image/jpeg,image/png,image/webp,image/avif"></label>'+
        '<p>Reference photos stay on this device. They appear in your photo library and any board image you export.</p><div class="mood-thumbs">'+[...pictures.values()].map(p=>{
          if(!urls.has(p.id))urls.set(p.id,URL.createObjectURL(p.blob))
          return '<button data-m-photo="'+escape(p.id)+'"><img loading="lazy" src="'+urls.get(p.id)+'" alt="">'+escape(p.name)+'</button>'
        }).join('')+'</div>'
    }
  }
  function samples(){
    return [...swatchSet(collection),...a.library.samples.map(s=>({...s,kind:'sample'})),...finishes.map((_,finish)=>({kind:'sample',finish,color:defaultFinish(finish,collection)}))]
  }
  function products(){
    const list=filter?a.library.favorites:families.map(p=>sku(p.id,collection,form))
    const match=list.filter(key=>families[unpack(key).family].name.toLowerCase().includes(query.trim().toLowerCase()))
    find('.mood-thumbs').innerHTML=match.map(id=>'<button data-m-piece="'+id+'">'+photo(id)+families[unpack(id).family].name+'</button>').join('')||'<p>No matching pieces.</p>'
  }
  function insert(cards){
    if(!state.add(cards))return toast('Make room on your board. It holds up to '+maxCards+' cards.','error')
    a.sound.play('select')
    update()
    panel.scrollTop=0
  }
  function insertOne(details,w=310){
    const shift=(state.board.cards.length%7-3)*22
    insert([newCard(details,720+shift,538+shift,w)])
  }
  function insertSamples(chips){
    const w=Math.min(211,(sheet.w-96)/chips.length-14)
    insert(chips.map((s,i)=>newCard(s,720+(i-(chips.length-1)*.5)*(w+14),803,w)))
  }
  function batch(action,keepScroll=false){
    action()
    update()
    if(!keepScroll)panel.scrollTop=0
  }

  function choose(i){
    state.index=i
    update();panel.scrollTop=0
  }
  const colorSample=value=>({kind:'sample',finish:28,color:value})
  async function act(key){
    const card=state.card
    if(key==='undo'||key==='redo')return batch(()=>state.step(key==='redo'))
    if(key==='delete')return batch(()=>state.remove())
    if(key==='copy'&&card)return insert([{...card,x:card.x+32,y:card.y+31}])
    if(key==='back'||key==='front')return batch(()=>state.reorder(key==='front'?1:-1))
    if(key==='set')return insertSamples(swatchSet(collection))
    if(key==='note'){
      insertOne({kind:'note',body:'A note for this space',color:0x78223a},410)
      find('textarea')?.select()
    }
    if(key==='buy'&&card?.kind==='piece'){
      if(a.buy(card.key))closeModal()
    }
    if(key==='brush'&&card?.kind==='sample'){
      a.brush={...a.brush,color:card.color,finish:card.finish}
      a.tab='surface'
      a.tool='select'
      closeModal()
    }
    if(key==='extract'&&card){
      const img=await bank.get(card).loaded
      if(signal.aborted||state.card!==card)return
      if(!img)return toast('The image is unavailable.','error')
      colors=imageColors(img)
      if(!colors.length)return toast('No opaque colors found.','error')
      find('.mood-palette')?.remove()
      adjust.insertAdjacentHTML('beforeend','<div class="mood-palette">'+colors.map((n,i)=>'<button data-m-color="'+i+'" title="Add '+color(n)+'" aria-label="Add '+color(n)+'" style="--c:'+color(n)+'"></button>').join('')+'<button class="mini" data-mood="all-colors">Add all</button></div>')
    }
    if(key==='all-colors')return insertSamples(colors.map(colorSample))
    if(key==='pipette'){
      picking=!picking
      control('pipette').setAttribute('aria-pressed',String(picking))
      canvas.classList.toggle('picking',picking)
      if(picking)toast('Touch a point on the board to make a paint chip.')
    }
    if(key==='palette'){
      const list=boardSamples(state.board).slice(0,36)
      if(!list.length)return
      const name=state.board.title||record.name
      const recipe=documentFor('palette',name,{samples:list})
      const existing=a.library.palettes.findIndex(d=>JSON.stringify(d)===JSON.stringify(recipe))
      if(existing===-1)a.library.palettes.push(recipe)
      a.library.samples=combine(a.library.samples,list)
      a.savePrefs()
      if(section==='finishes')renderItems()
      a.sound.play('select')
      toast(list.length+' material samples saved to your design board.','ok')
    }
    if(key==='png'){
      const exportButton=control('png')
      exportButton.disabled=true
      try{
        const board=structuredClone(state.board)
        const {paper,ready}=await finishedBoard(board,pictures)
        if(signal.aborted)return
        if(!ready)return toast('A photo is missing. Replace it before exporting.','error')
        const blob=await encoded(paper,'image/png')
        if(!signal.aborted)download(blob,(board.title||record.name)+' - mood board.png')
      }finally{exportButton.disabled=false}
    }
  }

  function applyField(input){
    const k=input.dataset.mEdit,c=state.card
    if(!k||!c)return
    const v=input.value
    if(k==='color'||k==='hex'){
      const digits=v.replace(/^#/,'')
      if(!/^[\da-f]{6}$/i.test(digits))return
      c.color=parseColor('#'+digits)
      find('[data-m-edit="'+(k==='hex'?'color':'hex')+'"]').value=color(c.color)
    }else if(k==='caption'||k==='body')c[k]=v
    else{
      c[k]=Number(v)
      constrain(c)
      if(input.type==='range')input.parentElement.querySelector('output').textContent=c[k]+(k==='rotation'?'°':'')
    }
    refresh()
  }
  // Input events update the paper live. A full slider gesture or text edit
  // produces a single history entry on change.
  on('input',e=>{
    const input=e.target
    if(input.hasAttribute('data-m-search')){query=input.value;return products()}
    if(input.dataset.mEdit||input===title){
      if(!preview)preview=state.remember()
      if(input===title){state.board.title=input.value;refresh()}
      else applyField(input)
    }
  })
  on('change',async e=>{
    const field=e.target,d=field.dataset,v=field.value
    if(field===title||d.mEdit){
      if(d.mEdit==='hex'&&!/^#?[\da-f]{6}$/i.test(v))toast('Use six digits, such as #6C2939.','error')
      if(field===title)state.board.title=v.trim()||record.name.slice(0,48)
      if(preview)state.commit(preview)
      // Preserve focus and the button under a pointer during blur. Replacing
      // the inspector here would drop the click that ended the input edit.
      if(d.mEdit==='hex')field.value=color(state.card.color).toUpperCase()
      update(true)
      return
    }
    if(field===menu)return choose(Number(v))
    if('mTemplate'in d&&v){
      const oldTitle=state.board.title
      state.change(()=>{state.board=template(record,Number(v));state.board.title=oldTitle;state.index=-1})
      field.value=''
      update()
    }
    if('mStyle'in d){collection=Number(v);renderItems()}
    if('mForm'in d){form=Number(v);products()}
    if('mFile'in d&&field.files?.length){
      field.disabled=true
      try{
        const p=await localPhoto(a,field.files[0])
        if(signal.aborted)return
        pictures.set(p.id,p)
        renderItems()
        insertOne({kind:'photo',key:p.id,caption:p.name,ratio:p.ratio},395)
      }catch(error){
        if(!signal.aborted)toast(error.message||'This image could not be read.','error')
      }finally{field.disabled=false;field.value=''}
    }
  })
  on('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    const d=button.dataset
    if(d.mood)return act(d.mood).catch(err=>toast(err.message,'error'))
    if(d.mTab){section=d.mTab;renderItems();panel.scrollTop=0;return}
    if('mFavorites'in d){
      filter=!filter
      button.setAttribute('aria-pressed',String(filter));products();return
    }
    if('paper'in d)return batch(()=>state.change((_,board)=>board.paper=Number(d.paper)),true)
    if('mRoom'in d)return insertOne({kind:'room',key:Number(d.mRoom)},500)
    if('mArt'in d)return insertOne({kind:'art',key:Number(d.mArt)},500)
    if('mPiece'in d)return insertOne({kind:'piece',key:Number(d.mPiece)},331)
    if('mSample'in d)return insertOne(samples()[Number(d.mSample)],214)
    if('mColor'in d)return insertOne(colorSample(colors[Number(d.mColor)]),215)
    if('mPhoto'in d){
      const p=pictures.get(d.mPhoto)
      const img=$('img',button)
      insertOne({kind:'photo',key:p.id,caption:p.name,ratio:p.ratio||capRatio(img.naturalHeight/img.naturalWidth)||.68},394)
    }
  })
  on('keydown',e=>{
    if(e.key==='Escape'&&preview)state.commit(preview)
    if(e.target.matches('input,select,textarea,[contenteditable=true]'))return
    let handled=true
    const key=e.key.toLowerCase()
    if((e.ctrlKey||e.metaKey)&&['z','y'].includes(key))batch(()=>state.step(key==='y'||e.shiftKey))
    else if(e.key==='Delete'||e.key==='Backspace')batch(()=>state.remove())
    else if(e.key.startsWith('Arrow')&&state.card){
      const d=e.shiftKey?20:3
      batch(()=>state.change(c=>{
        if(['ArrowLeft','ArrowRight'].includes(e.key))c.x+=e.key==='ArrowLeft'?-d:d
        else c.y+=e.key==='ArrowUp'?-d:d
        constrain(c)
      }),true)
    }else handled=false
    if(handled)e.preventDefault()
  })
  function point(e){
    const rect=canvas.getBoundingClientRect()
    return [(e.clientX-rect.left)/rect.width*sheet.w,(e.clientY-rect.top)/rect.height*sheet.h]
  }
  canvas.onpointerdown=e=>{
    if(move||e.button!==0)return
    canvas.focus({preventScroll:true})
    const [x,y]=point(e)
    if(picking){
      paintBoard(canvas,state.board,bank)
      const [r,g,b]=canvas.getContext('2d').getImageData(Math.floor(x),Math.floor(y),1,1).data
      return insertOne(colorSample((r<<16)+(g<<8)+b),214)
    }
    const current=state.card
    let resize=false
    if(current){
      const [u,v]=pointInCard(current,x,y),{w,h}=measure(current)
      resize=Math.hypot(w-u,h-v)<Math.min(72,Math.max(24,17*sheet.w/canvas.clientWidth))
    }
    if(!resize)choose(pickCard(state.board,x,y))
    if(!state.card)return
    const card=state.card
    move={start:state.remember(),id:e.pointerId,x,y,card:{...card},resize,d:Math.hypot(x-card.x,y-card.y)}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(move?.id!==e.pointerId)return
    const [x,y]=point(e),c=state.card
    if(move.resize){
      c.w=move.card.w*Math.hypot(x-c.x,y-c.y)/Math.max(1,move.d)
      constrain(c)
    }else{
      c.x=move.card.x+x-move.x;c.y=move.card.y+y-move.y
      guides=position(c,state.board,state.index,e.altKey?0:6)
    }
    refresh()
  }
  canvas.onlostpointercapture=e=>{
    if(move?.id!==e.pointerId)return
    state.commit(move.start)
    guides=[]
    move=null
    update()
  }
  canvas.onpointercancel=e=>{
    if(move?.id===e.pointerId){
      Object.assign(state,move.start)
      guides=[];move=null;update()
    }
  }
  const loadPictures=async()=>{
    try{
      const all=await a.vault.pictures()
      if(signal.aborted)return
      for(const p of all)if(p.blob.type.startsWith('image/')&&p.kind!=='panorama')pictures.set(p.id,p)
      if(section==='personal')renderItems()
    }catch{if(!signal.aborted)toast('Photo library unavailable.','error')}
  }
  update()
  renderItems()
  // A reference photo may arrive after the first canvas draw.
  loadPictures().then(()=>{if(!signal.aborted){bank.prune({cards:[]});refresh()}})
  document.fonts.ready.then(refresh)
}
