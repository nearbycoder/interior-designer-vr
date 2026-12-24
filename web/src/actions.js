import {openScheme,changeScheme,applyScheme} from './scheme.js'
import { openOpening, installOpening, updateOpening, viewOpening } from './openings.js'
import { align, spaceChange } from './spacing.js'
import { designOf, payload } from './models.js'
import { families, sku, unpack } from '../../content/catalog.mjs'
import { $, parseColor, confirmAction, money, closeModal, pieceName } from './ui.js'
import { defaultFinish } from './panels.js'
import { newProject, projects, present, help } from './projects.js'
import { sharing, saveRecipe, exportRecipe, reuse, importDesign, community } from './sharing.js'
import { photos } from './photography.js'
import { downloadPlan, planAdjust, switchDrawing, focusRoom } from './plan.js'
import { enterXR } from './xr-host.js'
import { expansionCosts, teams } from './workspace.js'
import { openRun, updateRun, installRun, faceWall, seekRun } from './fitted.js'

export function change(a,el){
  const k=el.dataset.change
  if(k.startsWith('hex-')){
    const hex=el.value.trim().replace(/^#/,'')
    const picker=$('input[type=color]',el.closest('.tone'))
    if(!/^[0-9a-f]{6}$/i.test(hex)){
      el.value=picker.value.toUpperCase()
      return a.alert('Enter six digits, such as #74253B.','error')
    }
    picker.value='#'+hex
    return change(a,picker)
  }
  if(el.value===''||el.type==='number'&&(!Number.isFinite(el.valueAsNumber)||el.validity.rangeOverflow||el.validity.rangeUnderflow)){
    a.alert('Enter a value between '+el.min+' and '+el.max+'.','error')
    a.draw()
    return
  }
  const n=Number(el.value)
  const v=el.type==='checkbox'?el.checked:el.type==='color'?parseColor(el.value):Number.isNaN(n)?el.value:n
  let ok=true
  if(k.startsWith('scheme-'))return changeScheme(a,k.slice(7),v)
  if(k.startsWith('frame-'))return updateOpening(a,k.slice(6),n)
  if(k.startsWith('space-'))return spaceChange(a,k.slice(6),n)
  if(k.startsWith('run-')){updateRun(a,k.slice(4),v);a.draw();return}
  switch(k){
    case 'category':case 'style':
      a.filter[k]=n;a.draw()
      $('[data-scroll]').scrollTop=0
      return
    case 'room':ok=a.op('room',n);break
    case 'angle':case 'x':case 'z':case 'y':case 'w':case 'h':case 'd':
      ok=a.move({[k]:v});break
    case 'mount':ok=a.move([{z:-a.r.d},{x:a.r.w},{z:a.r.d},{x:-a.r.w}][n]);break
    case 'transfer':ok=a.move({room:n,x:0,z:0});break
    case 'variantForm':case 'variantStyle':{
      const {family,style,form}=unpack(a.selected.sku)
      ok=a.op('substitute',sku(family,k==='variantStyle'?n:style,k==='variantForm'?n:form))
      break
    }
    case 'worktop':case 'finish':case 'color':case 'accent':case 'metal':case 'kelvin':case 'power':
      ok=a.finish({[k]:v});break
    case 'snap':return a.updatePref('snap',v?0.05:0)
    case 'grid-step':return a.updatePref('snap',n)
    case 'floor-layer':a.floorLayer=n;return a.draw()
    case 'depth-layer':a.cutDepth=n;return a.draw()
    case 'wall':
      if(n<4&&a.view==='plan'&&a.elevation>=0)return switchDrawing(a,n)
      a.wall=n
      if(n!==6)a.brush={...a.r.sides[n]}
      return a.draw()
    case 'material':a.brush.finish=n;return a.draw()
    case 'trim':a.brush.trim=n;return a.draw()
    case 'brush':a.brush.color=v;return a.draw()
    case 'role':ok=a.op('role',n);break
    case 'opening':ok=a.op('opening',Math.min(3,a.wall),n);break
    case 'extension':case 'extent':a[k]=n;return
    case 'build-wall':
      if(a.view==='plan'&&a.elevation>=0)return switchDrawing(a,n)
      a.wall=n;return a.draw()
    case 'time':return a.adjustTime(n)
    case 'width':case 'depth':case 'height':return
    default:
      if(Object.hasOwn(a.prefs,k))return a.updatePref(k,v)
      return
  }
  if(!ok)a.draw()
}

function toggle(a,key){
  return a.setTool(a.tool===key?'select':key)
}
function confirmInvestment(a,index) {
  const expand=index===3,f=a.firm
  const price=expand?expansionCosts[f.studio]:teams[index][2]
  const name=expand?'Expand studio':'Hire '+teams[index][0].toLowerCase()
  confirmAction({title:name+'?',copy:(expand?'Make room for another staff member.':teams[index][1])+' You’ll have '+money(f.cash-price)+' left.',yes:name+' · '+money(price),action:()=>{
    if(a.op('invest',index))a.alert(expand?'Studio expanded':'Welcome to the team','ok')
  }})
}

export async function action(a,name,d) {
  const id=Number(d.id)
  const {prefs:p,selected:v,library:l,status:s}=a
  const count=a.plan.rooms.length
  const tab=key=>a.setTab(key)
  const saveLibrary=()=>{a.savePrefs();a.draw()}
  const number=k=>Number($('[data-change="'+k+'"]').value)
  switch(name) {
    case 'spacing':
      if(!v)return
      a.reference=0
      if(a.view==='walk')a.setView('room',false)
      return tab('spacing')
    case 'inspect':return v&&tab('inspect')
    case 'align':return align(a,id,d.target)
    case 'home':return a.exit()
    case 'projects':return projects(a)
    case 'new':return newProject(a,a.modeChoice)
    case 'career':return newProject(a,0)
    case 'save':{
      const saved=await a.save()
      a.alert(saved?'Project saved on this device':'Stored in memory. Export a copy before leaving.',saved?'ok':'error')
      return
    }
    case 'before':{
      const room=s.room
      a.measure=null
      a.controls.cancel()
      if(a.op('before',+!s.before)&&(room>=a.record.start.rooms.length||a.view==='house'))a.setView(a.view)
      return
    }
    case 'view':
      a.pan=null
      if(d.view==='plan')a.elevation=-1
      return a.setView(d.view)
    case 'fit-room':return focusRoom(a)
    case 'projection':return switchDrawing(a,d.faceKey)
    case 'next-room':return a.op('room',(s.room+1)%count)
    case 'previous-room':return a.op('room',(s.room+count-1)%count)
    case 'zoom-in':case 'zoom-out':return a.controls.zoom(name==='zoom-in'?-0.19:0.19)
    case 'reset':return a.setView(a.view)
    case 'undo':case 'redo':case 'remove':case 'copy':case 'lock':case 'unlink':return a.op(name)
    case 'measure':case 'teleport':return toggle(a,name)
    case 'dismiss':a.showHelp=false;a.linkOrigin=0;return a.setTool('select')
    case 'time':return a.adjustTime(+d.hour)
    case 'snap':return a.updatePref('snap',p.snap?0:0.05)
    case 'grid':return a.updatePref('grid',!p.grid)
    case 'menu':case 'settings':case 'firm':case 'sun':case 'brief':return tab(name)
    case 'catalog':case 'surface':case 'build':case 'board':
      if(!a.editable)return a.alert('Edit a copy to make changes.')
      if(name==='build'&&a.wall>3)a.wall=0
      if(name==='surface'&&a.tab==='build')a.wall=Math.min(a.wall,3)
      return tab(name)
    case 'close':return tab(a.tab)
    case 'need':
      if(!a.editable)return a.alert('Edit a copy to make changes.')
      a.filter={category:id,form:0,query:'',style:a.plan.style,stars:false}
      return tab('catalog')
    case 'filter-reset':
      Object.assign(a.filter,{category:0,stars:false,query:''})
      return a.draw()
    case 'stars':a.filter.stars=!a.filter.stars;a.filter.category=0;a.filter.query='';return a.draw()
    case 'form':a.filter.form=id;return a.draw()
    case 'favorite':{
      const i=l.favorites.indexOf(id)
      if(i<0){l.favorites.push(id);a.sound.play('select');a.alert('Pinned to your design board','ok')}
      else l.favorites.splice(i,1)
      saveLibrary()
      return
    }
    case 'configure-opening':return openOpening(a,Math.min(a.wall,3))
    case 'frame-reset':return updateOpening(a,'default')
    case 'frame-install':return installOpening(a)
    case 'frame-see':viewOpening(a);a.draw();return
    case 'fitted':return openRun(a,undefined,id||0)
    case 'bay':a.run.index=id;return a.draw()
    case 'run-find':
      if(!seekRun(a))return a.alert('No open stretch found. Move some furniture or choose a different wall.','error')
      faceWall(a)
      return a.draw()
    case 'run-see':faceWall(a);return a.draw()
    case 'run-install':return installRun(a)
    case 'buy':return a.buy(id)
    case 'unlock':return tab('firm')
    case 'pick':return a.pick(id)
    case 'rotate-left':case 'rotate-right':case 'rotate-quarter':return a.move({angle:v.angle+(name==='rotate-left'?-15:name==='rotate-right'?15:90)})
    case 'smaller':case 'larger':{
      const scale=name==='smaller'?0.9:1.1
      return a.move({w:v.w*scale,h:v.h*scale,d:v.d*scale})
    }
    case 'reset-size':{
      if(v.model){
        const design=designOf(v,a.plan.models[v.model-1])
        const code=a.g.write({...payload(design),auto_size:true},7)
        if(code)return a.fail(code)
        const {w,h,d}=a.g.read(4)
        return a.move({w,h,d})
      }
      const {w,h,d}=a.g.info(v.sku)
      return a.move({w,h,d})
    }
    case 'link':
      a.tab='';a.linkOrigin=v.id;a.tool='select'
      return a.draw()
    case 'swatch':
      if(a.tab==='inspect')return a.finish({color:+d.color})
      a.brush.color=+d.color
      if(a.tab==='brief')a.tab='surface'
      return a.draw()
    case 'material':
      a.brush.finish=id
      a.brush.color=defaultFinish(id,a.plan.style)
      a.sound.play('select')
      return a.draw()
    case 'paint':return a.applyBrush()
    case 'eyedropper':return toggle(a,'eyedropper')
    case 'paint-mode':return toggle(a,'paint')
    case 'resize':return a.op('resize',number('width'),number('depth'),number('height'))
    case 'extend':
      if(a.op('extend',Math.min(a.wall,3),number('extension'),number('extent'))){
        a.setView(a.view==='plan'?'plan':'house')
        a.alert('New room connected','ok')
      }
      return
    case 'clear':return confirmAction({title:'Clear this room?',copy:'Unlocked furniture and accessories will be removed. You can undo this change.',yes:'Clear room',danger:true,action:()=>a.op('clear')})
    case 'demolish':return confirmAction({title:'Remove this room?',copy:'This will also remove everything inside it. You can undo the change.',yes:'Remove room',danger:true,action:()=>a.op('demolish')})
    case 'pin-finish':{
      const {color,finish}=a.tab==='inspect'?v:a.brush
      if(!l.samples.some(q=>q.color===color&&q.finish===finish))l.samples.push({color,finish})
      if(l.samples.length>36)l.samples.shift()
      saveLibrary()
      a.alert('Material saved to your design board','ok')
      return
    }
    case 'remove-sample':l.samples.splice(id,1);return saveLibrary()
    case 'apply-sample':{
      const sample=l.samples[id]
      if(v&&a.editable&&!v.locked){
        confirmAction({title:'Apply to this piece?',copy:'Use this material on the selected '+pieceName(a.plan,v)+'. To use the sample on a surface, deselect the piece first.',yes:'Apply material',action:()=>{a.tab='inspect';a.finish(sample)}})
      }else{a.tab='surface';Object.assign(a.brush,sample);a.draw()}
      return
    }
    case 'save-scheme':case 'store-palette':case 'save-piece':case 'save-arrangement':case 'register':return saveRecipe(a,name)
    case 'share-palette':case 'export-piece':case 'download-recipe':return exportRecipe(a,name,d.type,id)
    case 'delete-recipe':
      return confirmAction({title:'Remove from your board?',copy:'Saved projects won’t change.',yes:'Remove',danger:true,action:()=>{l[d.type].splice(id,1);saveLibrary()}})
    case 'workshop':return (await import('./workshop.js')).workshop(a,d.type==='installed'?v:l.signatures[id])
    case 'reuse':return reuse(a,l[d.type][id])
    case 'invest':return confirmInvestment(a,id)
    case 'withdraw':
      return confirmAction({title:'Cancel the purchase?',copy:'You’ll recover 95% of your deposit. The property will close without a sale.',yes:'Cancel purchase',danger:true,action:()=>a.withdraw()})
    case 'present':return present(a)
    case 'remix':return a.start({remix:a.plan,name:a.name+' · Remix'})
    case 'help':return help(a)
    case 'mood':{
      const record=a.record
      const {editMood}=await import('./mood-editor.js')
      if(a.active&&!a.xr&&a.record===record)editMood(a)
      return
    }
    case 'scheme':return openScheme(a)
    case 'scheme-slot':return changeScheme(a,'selected',id)
    case 'scheme-show':return changeScheme(a,'show',!a.scheme.show)
    case 'scheme-apply':return applyScheme(a)
    case 'report':{
      if(['opening','fitted','scheme'].includes(a.tab)){a.tab='';a.draw()}
      const record=a.record
      const {projectReport}=await import('./report.js')
      if(a.active&&!a.xr&&a.record===record)projectReport(a)
      return
    }
    case 'photos':
      if(['opening','fitted','scheme'].includes(a.tab)){a.tab='';a.draw()}
      return photos(a)
    case 'tour':closeModal();return a.controls.tourStart()
    case 'tour-stop':return a.controls.stopTour()
    case 'share':return sharing(a)
    case 'import':return importDesign(a)
    case 'community':return community(a)
    case 'xr':return enterXR(a)
    case 'download-plan':return downloadPlan(a)
    case 'plan-zoom':return planAdjust(a,Number(d.scale))
  }
}
