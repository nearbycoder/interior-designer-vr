import { features, competition } from '../../content/spotlight.mjs'
import { projects, modes, properties } from '../../content/world.mjs'
import { styles, families, sku, forms } from '../../content/catalog.mjs'
import { $, $$, brand, arrow, icon, repository, num, color, photo, modal, closeModal, productName, dots, escape, toast } from './ui.js'

const nav=[['Overview','overview'],['Game modes','modes'],['Collections','collections'],['Gallery','gallery'],['Community','community']]
const repoLink='<a class="git-link" href="'+repository+'" target="_blank" rel="noopener">'+icon('github')+'<span>GitHub</span>'+arrow+'</a>'
const playButton='<button class="btn wine" data-play>'+icon('start')+'Play now</button>'
const arrows=(data,prev,next)=>'<div class="arrows"><button data-'+data+'="-1" aria-label="'+prev+'">'+icon('arrow-left')+'</button><button data-'+data+'="1" aria-label="'+next+'">'+icon('arrow-right')+'</button></div>'
const sectionLink=(name,id)=>'<a href="#'+id+'">'+name+'</a>'
const image=(file,alt,cls='')=>'<img class="'+cls+'" loading="lazy" decoding="async" src="assets/'+file+'.webp" alt="'+escape(alt)+'">'
const labels=['Meta Quest','Android XR','WebXR']
const getHero=()=>`
<section class="hero" id="overview" aria-label="Featured interiors">
  <div class="hero-stage">
    <img src="assets/art/hero.webp" fetchpriority="high" alt="Sunlit lake house with an ivory sectional, marble table and walnut shelving overlooking Lake Como" class="hero-art">
  </div>
  <header class="mast">
    <a class="brand-link" href="#overview" aria-label="Blood XR home">${brand}</a>
    <nav aria-label="Main navigation">${nav.map(([name,id])=>sectionLink(name,id)).join('')}</nav>
    <div class="head-actions">${repoLink}<button class="btn ivory" data-play>Play now ${icon('arrow-up-right')}</button>
      <button class="ib mobile-nav" aria-label="Navigation menu" aria-expanded="false">${icon('menu')}</button>
    </div>
  </header>
  <div class="hero-centre">
    <div class="hero-copy">
      <div class="hero-eyebrow"><i></i> A virtual reality design game</div>
      <h1>Interior<br><em>Designer</em><sup>VR</sup></h1>
      <p>Build your design studio. Transform extraordinary homes. Step inside every space you create.</p>
      <div class="hero-buttons">${playButton}<button class="btn glass" data-watch>${icon('circle-play')}Watch trailer</button></div>
    </div>
  </div>
  <div id="hotspots"></div>
  <div class="hero-bottom">
    <div class="devices">${labels.map((label,i)=>'<span>'+icon(['meta','android','headset'][i])+label+'</span>').join('')}</div>
    <a class="scroll-down" href="#modes" aria-label="Explore the game">${icon('arrow-down')}</a>
    <div class="feature-pager">
      <div class="feature-name" aria-live="polite"></div>
      <div class="slide-count"></div>
      ${arrows('slide','Previous property','Next property')}
    </div>
  </div>
</section>`

const collections=[4,3,9,1,13,2,6,10,11,12,0,5,7,8,14,15]
const designs=[ [32,2,18,1], [12,13,7,38], [1,8,19,10], [0,14,9,36],
  [1,8,40,6],[0,13,20,5], [32,24,16,35], [1,44,66,5] ]
const demos=[0,1,2,5,3,4,6,7,8,9,10]
const visit=[
  ['meet','Meet the client','They walk in, tell you what the room should become and point at the piece you must not touch.'],
  ['hammer','Clear the way','Take the hammer from your tray. Furniture cracks, splits and breaks apart where you hit it.'],
  ['paint','Paint the walls','Dip the roller and sweep. Wet paint goes on where your hand goes, and dries as you work.'],
  ['sheets','Pull off the sheets','Their eyes are covered. Grab a corner, near or far, and pull.'],
  ['gasp','See their face','They notice what you chose, tip you for what you kept and leave you three new jobs.'],
]
const homes=[0,5,14,3,6,7,13,16,18,4,9]
function sections(){
  return `
  <main>
    <section class="paper section ways" id="modes">
      <div class="section-heading">
        <div><div class="kicker">The game</div><h2>Make a space <em>your own.</em></h2></div>
        <p>Take on a client brief or leave the budget behind. Play on a headset, a computer or a phone, straight from your browser.</p>
      </div>
      <div class="ways-layout">
        <div class="ways-image"></div>
        <div class="way-details"></div>
      </div>
      <div class="ways-list" aria-label="Game modes">${demos.map(id=>'<button data-mode="'+id+'">'+icon(modes[id].icon)+modes[id].name+'</button>').join('')}</div>
    </section>
    <section class="section visit" id="headset" aria-label="A job in the headset">
      <div class="section-heading"><div><div class="kicker">In the headset</div><h2>Use your <em>hands.</em></h2></div>
        <p>A guided first day teaches you one tool at a time. Play with controllers or bare hands, seated or standing, left or right-handed.</p></div>
      <ol class="visit-list">${visit.map(([file,title,text])=>'<li>'+image('headset/'+file,title+', as seen in the headset')+'<strong>'+title+'</strong><span>'+text+'</span></li>').join('')}</ol>
      <div class="visit-foot"><button class="btn ivory" data-watch>${icon('circle-play')}Watch the trailer</button><small>Captured in the game through an emulated headset.</small></div>
    </section>
    <section class="reveal-section" aria-label="Villa Aurelia before and after">
      <div class="before-after">
        ${image('art/hero','Villa Aurelia, redesigned in brass, ivory and walnut')}
        <div class="before">${image('art/before','Villa Aurelia before renovation')}</div>
        <span class="label-before">Before</span><span class="label-after">After</span>
        <span class="divider">${icon('chevrons-left-right')}</span>
        <input aria-label="Reveal the renovation" type="range" min="0" max="100" value="42">
      </div>
      <div class="reveal-caption"><div><div class="kicker">Before &amp; after · Concept study</div><h2>A new life for <em>Villa Aurelia.</em></h2></div>
        <div class="reveal-actions"><button class="btn" data-panorama>${icon('globe')}Explore in 360°</button><button class="btn ivory" data-study="5">Renovate this home ${arrow}</button></div></div>
    </section>
    <section class="paper section collections" id="collections">
      <div class="section-heading"><div><div class="kicker">The design library</div><h2>Find your <em>signature.</em></h2></div>
        <p>Explore ${styles.length} collections and ${(styles.length*families.length*forms.length).toLocaleString("en-US")} furniture and décor variations. Customize dimensions, finishes, fabrics and hardware as you go.</p></div>
      <div class="selection"><div id="range-name"></div>${arrows('range','Previous collection','Next collection')}</div>
      <div class="collection-display"></div>
      <div class="selection range-footer"><div class="range-colors"></div><button class="text-link" data-collection>Browse in the studio ${icon('arrow-right')}</button></div>
    </section>
    <section class="section site-gallery" id="gallery">
      <div class="section-heading"><div><div class="kicker">The property gallery</div><h2>Step <em>inside.</em></h2></div>
      <p>Choose a home for an interactive 3D tour. Walk through each room at full scale or rotate the whole property in dollhouse view.</p></div>
      <div class="gallery-list">${projects.map(p=>`<button class="gallery-entry" data-tour="${p.property}">
        ${image('rooms/'+p.property,p.room+' in '+p.title)}<span class="gallery-label"><span><strong>${p.title}</strong><small>${p.location}</small></span><i>${icon('box')} 3D tour</i></span>
      </button>`).join('')}</div>
    </section>
    <section class="section paper community" id="community">
      <div class="section-heading"><div><div class="kicker">The community</div><h2>Share your <em>point of view.</em></h2></div>
        <p>Send friends a playable room, join the daily design brief or contribute a collection. The game and its design tools are open source.</p></div>
      <div class="community-actions"><button class="btn wine" data-start="8">${icon('calendar-days')}Daily challenge</button><button class="btn secondary" data-community>${icon('gallery-horizontal-end')}Community gallery</button>
      <a class="text-link" href="${repository}" target="_blank" rel="noopener">${icon('github')}View source ${arrow}</a></div>
      <div class="community-feed">${features.map((f,i)=>`<button data-feature="${i}">${image('rooms/'+f.property,f.title)}<strong>${escape(f.title)} ${arrow}</strong><small>${escape(f.author)} · ${escape(f.tag)}</small></button>`).join('')}</div>
      <button class="theme-link" data-theme><span>${icon('trophy')} Monthly theme</span><strong>${escape(competition().title)}</strong><b>Take part ${arrow}</b></button>
    </section>
    <section class="cta">${image('art/kyoto','A serene retreat in the trees')}<div><h2>The keys <em>are yours.</em></h2>${playButton}</div></section>
  </main>
  <footer class="site-footer"><a href="#overview" class="brand-link">${brand}</a><span>Interior Designer VR · An open-source game</span>
    <a href="${repository}/blob/main/docs/PLAYING.md" target="_blank" rel="noopener">Player guide ${arrow}</a>${repoLink}
    <a href="https://buymeacoffee.com/nearbycoder" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:inline;width:1em;height:1em;vertical-align:-.125em;"><path d="M4 9h13v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM17 10h1a3 3 0 0 1 0 6h-1M8 3v2M13 3v2"/></svg>Buy me a coffee</a></footer>`
}

export function mount(launch){
  const root=$('#magazine')
  root.innerHTML=getHero()+sections()
  let featured=0,activeMode=0,collection=0
  const hero=$('.hero'),heroArt=$('.hero-art')
  function showHotspots(){
    const p=projects[featured]
    const frame=$('.hero-stage')
    const proportion=(heroArt.naturalWidth||16)/(heroArt.naturalHeight||9)
    const w=frame.clientWidth,h=frame.clientHeight
    const iw=Math.max(w,h*proportion),ih=iw/proportion
    const phone=w<=700
    const tx=(w-iw)*(phone?0.621:0.5)
    $('#hotspots').innerHTML=p.spots.map(([x,y,f],i)=>{
      const left=iw*x/100+tx,top=ih*y/100+(h-ih)*0.5
      if(left<w*0.397||left>w-28||top<114||top>h-105||(phone&&(i!==1||left<w*0.71)))return ''
      return '<button class="spot" aria-label="Explore '+families[f].name.toLowerCase()+'" style="left:'+left+'px;top:'+top+'px" data-spot="'+i+'">'+icon('plus')+'</button>'
    }).join('')
  }
  new ResizeObserver(showHotspots).observe(hero)
  heroArt.onload=showHotspots
  function feature(n){
    featured=(n+projects.length)%projects.length
    const p=projects[featured]
    const src='assets/art/'+p.art+'.webp'
    if(heroArt.getAttribute('src')!==src){
      const previous=heroArt.cloneNode()
      previous.alt=''
      previous.classList.add('old-art')
      heroArt.after(previous)
      heroArt.src=src
      heroArt.alt=p.room+' at '+p.title+', '+p.location
      heroArt.decode().catch(()=>{}).finally(()=>{
        const a=previous.animate([{opacity:1},{opacity:0}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:520,fill:'forwards'})
        a.finished.then(()=>previous.remove())
      })
    }
    $('.feature-name').innerHTML='<button data-tour="'+p.property+'"><strong>'+p.title+'</strong><small>'+icon('map-pin')+p.location+'</small></button>'
    $('.slide-count').innerHTML=num(featured+1)+'<span><i style="width:'+100*(featured+1)/projects.length+'%"></i></span><b>'+num(projects.length)+'</b>'
    showHotspots()
  }
  function showMode(id) {
    activeMode=id
    const m=modes[id],p=properties[homes[id]]
    const art=id===1||id===2||id===10?'rooms/'+p.id:id===0?'art/hero':id===9?'art/kyoto':id===3?'art/newyork':id===7?'art/paris':'rooms/'+p.id
    $('.ways-image').innerHTML=image(art,p.name)+'<button data-watch aria-label="Play the walkthrough">'+icon('start')+'</button>'
    $('.way-details').innerHTML='<div class="chapter">'+icon(m.icon)+'<span>'+num(demos.indexOf(id)+1)+' / 11</span></div><h3>'+m.name+'</h3><p>'+m.description+'</p><button class="text-link" data-start="'+id+'">Play '+(id===8?'today’s brief':m.name)+' '+icon('arrow-right')+'</button>'
    $$('.ways-list [data-mode]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.mode)===id))
  }
  function showCollection(i){
    collection=(i+collections.length)%collections.length
    const style=collections[collection],s=styles[style]
    $('#range-name').innerHTML='<span>'+num(collection+1)+'</span><strong>'+s.range+'</strong><em>'+s.name+'</em>'
    $('.collection-display').innerHTML=designs[collection%designs.length].map(f=>{
      const id=sku(f,style,f===2||f===1?1:0)
      return '<button class="site-product" data-product="'+id+'">'+photo(id)+'<span>'+productName(id)+icon('plus')+'</span></button>'
    }).join('')
    $('.range-colors').innerHTML=dots(s.palette)+'<span>Collection palette</span>'
  }
  function inspect(id,property=5){
    const style=Math.floor(id/4)%16,s=styles[style],f=families[Math.floor(id/64)]
    const el=modal(`<div class="site-detail-photo">${photo(id)}</div>
      <div class="site-detail-content"><div class="kicker">${s.name}</div>
      <h2 id="dialog-heading">${productName(id)}</h2>
      <p>${forms[id%4]} silhouette · ${f.w.toFixed(2)} m base width</p>${dots(s.palette)}
      <button class="btn wine" data-add>Try in the studio ${arrow}</button></div>`,'site-detail')
    $('[data-add]',el).onclick=()=>launch({property,style,focus:id,variant:1,mode:1})
  }
  function watch(){
    const el=modal(`<h2 id="dialog-heading" class="sr">The trailer of Interior Designer VR</h2>
      <video preload="auto" controls playsinline poster="assets/rooms/5.webp" aria-label="A 34-second trailer captured in the game. A client says hello, a table is broken up, a wall is painted, the sheets come off and the client reacts. Then a kitchen, a dining room at dusk, a dollhouse and a lake house at night.">
        <source src="assets/film/rooms-mobile.mp4" media="(max-width: 780px)" type="video/mp4"><source src="assets/film/rooms.mp4" type="video/mp4"></video>
      <div class="film-bar"><span>Captured in Blood XR</span>${playButton}</div>`,'film',()=>$('#modal video')?.pause())
    $('video',el).play().catch(()=>{})
    $('[data-play]',el).onclick=()=>launch({})
  }
  const mainNav=$('.mast nav')
  const toggleMenu=open=>{
    $('.mobile-nav').setAttribute('aria-expanded',String(open))
    $('.mobile-nav').innerHTML=icon(open?'x':'menu')
    mainNav.classList.toggle('open',open)
  }
  root.onclick=event=>{
    const b=event.target.closest('button,a')
    if(b?.matches('.mobile-nav')) {toggleMenu(!mainNav.classList.contains('open'));return}
    toggleMenu(false)
    if(!b)return
    const d=b.dataset
    if('slide'in d)feature(featured+Number(d.slide))
    if('spot'in d){
      const p=projects[featured],f=p.spots[Number(d.spot)][2]
      inspect(sku(f,p.style,f===2?1:f===18?3:0),p.property)
    }
    if('mode'in d)showMode(Number(d.mode))
    if('range'in d)showCollection(collection+Number(d.range))
    if('product'in d)inspect(Number(d.product))
    if('watch'in d)watch()
    if('panorama'in d)import('./panorama.js').then(({villaTour})=>{if(!root.hidden)villaTour(launch)}).catch(()=>toast('The tour could not load. Check your connection.','error'))
    if('play'in d)launch(featured?{property:projects[featured].property,mode:1,variant:1}:{})
    if('start'in d)launch({choose:Number(d.start)})
    if('tour'in d)launch({mode:10,property:Number(d.tour),variant:1,tour:true})
    if('study'in d)launch({mode:1,property:Number(d.study),variant:0})
    if('collection'in d)launch({catalog:collections[collection]})
    if('feature'in d){
      const entry=features[+d.feature]
      launch({mode:1,property:entry.property,style:entry.style,variant:1,name:entry.title})
    }
    if('theme'in d)launch(competition().settings)
    if('community'in d)launch({community:true})
    if('share'in d)launch({share:d.share})
  }
  window.addEventListener('keydown',e=>{
    if(root.hidden||$('#modal').open)return
    if(e.key==='Escape')toggleMenu(false)
    if(e.target instanceof HTMLInputElement||scrollY>hero.clientHeight/2)return
    if(e.key==='ArrowRight'||e.key==='ArrowLeft')feature(featured+(e.key==='ArrowRight'?1:-1))
  })
  const comparison=$('.before-after')
  $('input',comparison).oninput=e=>comparison.style.setProperty('--split',e.target.value+'%')
  feature(0)
  showMode(0)
  showCollection(0)
}
