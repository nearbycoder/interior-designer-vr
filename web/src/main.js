import './styles/base.css'
import './styles/site.css'
import "./styles/studio.css"
import "./styles/panels.css"
import "./styles/modals.css"
import "./styles/mobile.css"
import "./styles/workshop.css"
import './styles/mood.css'
import './styles/drawings.css'
import { mount } from './magazine.js'
import { $, closeModal, toast, modal, escape, icon } from './ui.js'

let app,opening=false
async function launch(options={},gesture=false){
  if(opening)return
  opening=true
  closeModal()
  const progress=$('#progress')
  progress.hidden=false
  try {
    if(!app)app=await (await import('./editor.js')).studioApp(exit)
    $('#magazine').hidden=true
    $('#game').hidden=false
    document.body.classList.add('playing')
    await app.open(options,gesture)
    if(!location.hash.startsWith('#play')) history.pushState({studio:true},'','#play')
    document.title='Studio · Interior Designer VR'
  }catch(error) {
    console.error(error)
    if(app)app.pause?.()
    showSite()
    modal('<div class="kicker">Interior Designer VR</div><h2 id="dialog-heading">Couldn’t open the studio</h2><p>'+escape(error.message)+'</p><button class="btn dark" data-close>Return to gallery</button>','confirm')
  }finally{
    opening=false
    progress.hidden=true
  }
}
function ensureMagazine(){
  if(!$('#magazine').firstElementChild)mount(options=>launch(options,navigator.userActivation?.isActive))
}
function showSite(){
  ensureMagazine()
  $('#magazine').hidden=false
  $('#game').hidden=true
  document.body.classList.remove('playing')
  document.title='Interior Designer VR — Blood XR'
}
function exit(){
  closeModal()
  app?.pause?.()
  showSite()
  if(history.state?.studio)history.back()
  else history.replaceState({},'',location.pathname+location.search)
}
// Room links and returning players can load the studio without downloading gallery media.
if(!location.hash.startsWith('#play'))ensureMagazine()
const route=()=>{
  if(location.hash.startsWith('#play')){
    if($('#game').hidden)launch(location.hash.startsWith('#play=')?{share:location.hash.slice(6)}:{})
  }else if(!$('#game').hidden) {
    closeModal()
    app?.pause?.()
    showSite()
  }
}
window.addEventListener('popstate',route)
window.addEventListener('hashchange',route)
route()
