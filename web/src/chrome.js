import {roles} from '../../content/catalog.mjs'
import {icon,ib,escape,money,options,brand,productName} from './ui.js'
import {viewNames,viewIcons,briefFor,length,clock} from './workspace.js'

export function button(action,name,sign='',cls='',extra=''){
  return '<button type="button" data-action="'+action+'" class="'+cls+'" '+extra+'>'+(sign?icon(sign):'')+'<span>'+escape(name)+'</span></button>'
}
export function badgeButton(action,name,sign,chosen=false,extra=''){
  return button(action,name,sign,'tool'+(chosen?' chosen':''),'aria-pressed="'+chosen+'" '+extra)
}
const sep='<i class="sep"></i>'
export function topBar(a){
  const {status:s,plan:p,view}=a
  const views=Object.keys(viewNames).map(k=>badgeButton('view',viewNames[k],viewIcons[k],k===view,'data-view="'+k+'" title="'+viewNames[k]+' view"')).join('')
  return `<div class="top-line">
    <div class="project-label">
      <button class="game-logo" data-action="home" aria-label="Return to website" title="Return to website">${icon('mark')}</button>
      <button class="project-button" data-action="projects" title="Projects and portfolio"><strong><span>${escape(a.name)}</span>${icon('chevron-down')}</strong>
      <small>${escape(a.mode.name)} <i>·</i> <span class="save-state">${a.vault.label}</span></small></button>
    </div>
    <div class="view-switch">${views}</div>
    <div class="top-controls">
      <div class="history-group">${ib('undo-2','undo','Undo (Ctrl Z)',!s.undo||!a.editable?'disabled':'')}${ib('redo-2','redo','Redo (Ctrl Shift Z)',!s.redo||!a.editable?'disabled':'')}</div>
      ${sep}
      ${ib('columns-2','before',s.before?'Return to design':'Before and after (B)','aria-pressed="'+s.before+'"')}
      ${ib('camera','photos','Photography and tours (P)')}
      ${ib('share-2','share','Save and share')}
      ${button('xr','Enter XR','headset','btn wine','aria-label="Enter XR"')}
      ${ib('menu','menu','Studio menu')}
    </div>
  </div>`
}
export function roomBar(a){
  const {rooms}=a.scope
  const s=a.status,r=a.viewRoom,index=Math.min(s.room,rooms.length-1)
  const roomOptions=rooms.map((b,i)=>({id:i,name:roles[b.use_id]+(rooms.filter(r=>r.use_id===b.use_id).length>1?' '+(i+1):'')}))
  const multiple=rooms.length>1&&!s.before
  const current=roomOptions[index]
  const size=length(r.w,a.prefs)+' × '+length(r.d,a.prefs)
  return `<div class="room-bar">
    ${multiple?ib('chevron-left','previous-room','Previous room'):''}
    <label class="room-name"><span>${current.name}${multiple?icon('chevron-down'):''}</span>
    <small>${size}</small>
    ${multiple?'<select data-change="room" aria-label="Change rooms">'+options(roomOptions,index)+'</select>':''}</label>
    ${multiple?ib('chevron-right','next-room','Next room'):''}
  </div>`
}

function workflow(a) {
  if(a.status.before)return button('before','Return to design','arrow-left-right','btn ivory')
  if(a.plan.complete)return button('remix','Remix design','copy','btn ivory')
  if(a.plan.mode===10)return button('remix','Edit a copy','pencil','btn ivory')
  if(a.priced)return '<div class="commission">'+button('brief','Brief','clipboard-list','brief-link')+'<span>'+money(a.report.cost)+' <small>/ '+money(a.plan.budget)+'</small></span>'+button('present',a.plan.mode===2?'Sell':'Present','presentation','btn wine')+'</div>'
  return button('new','New project','plus','btn ivory')
}
export function lowerBar(a) {
  const active=a.tab
  const tool=(id,label,sign,extra='')=>badgeButton(id,label,sign,id===active||id===a.tool,extra)
  const canEdit=a.editable
  const x=canEdit?tool('catalog','Furnish','armchair','title="Furnish (F)"')+tool('surface','Finishes','paint-roller')+tool('build','Build','pencil-ruler')+sep:''
  const y=canEdit?tool('board','Design board','swatch-book'):tool('tour','Tour','circle-play')
  return `<div class="bottom-tools">
    <div class="tool-dock">${x}${tool('measure','Measure','ruler','title="Measure (M)"')}${y}${sep}
    ${tool('firm','Studio','briefcase-business')}${!canEdit?tool('photos','Photos','camera'):''}
    </div>
  </div>`
}
export function bezel(a) {
  const s=a.status
  const hints=a.linkOrigin?'Select another piece to link':a.tool==='measure'?(a.measure?(a.measure.drawing?'Choose the second point':'Select a new starting point'):'Choose the first point'):
    a.tool==='eyedropper'?'Sample a wall, floor or piece':a.tool==='paint'?'Select a wall, floor or piece to finish':a.tool==='teleport'?'Choose a clear spot on the floor':a.showHelp&&!a.tab&&a.view!=='plan'?(matchMedia('(pointer: coarse)').matches?'Swipe to look around · Tap a piece to edit':'Drag to look around · Select a piece to edit'):''
  const cameraTools=a.view==='plan'?'':`<div class="canvas-tools">
    <div class="tool-pair">${ib('sun-medium','sun','Lighting and time of day')}${ib('crosshair','reset','Recenter view (C)')}</div>
    <div class="tool-pair">${ib('zoom-in','zoom-in','Zoom in')}${ib('zoom-out','zoom-out','Zoom out')}</div>
    ${a.view==='walk'?ib('navigation','teleport','Teleport','aria-pressed="'+(a.tool==='teleport')+'"'):''}
  </div>`
  return `<div id="center-ui" class="${a.tab?'with-panel':''}">
    <div class="workflow">${workflow(a)}</div>
    ${roomBar(a)}
    ${a.view==='plan'?'':'<button class="sun-time" data-action="sun">'+icon(a.time<=6||a.time>=18.6?'moon':a.time>16.6?'sunset':'sun')+'<span>'+clock(a.time)+'</span></button>'}
    ${cameraTools}
    ${s.before?'<span class="before-tag">Before</span>':''}
    ${hints?'<div class="tip">'+icon(a.tool==='measure'?'ruler':a.tool==='eyedropper'?'pipette':a.tool==='paint'?'paint-roller':a.linkOrigin?'link':'mouse')+'<span>'+hints+'</span>'+ib('x','dismiss','Dismiss')+'</div>':''}
    ${lowerBar(a)}
    <div class="quick-help">${ib('circle-help','help','Controls (H)')}</div>
    ${a.editable?'<div class="snap-control">'+ib('magnet','snap','Toggle snapping (G)','aria-pressed="'+!!a.prefs.snap+'"')+ib('grid-3x3','grid','Toggle floor grid','aria-pressed="'+a.prefs.grid+'"')+'</div>':''}
    ${a.view==='walk'?'<div class="joystick" aria-label="Drag to walk"><span></span></div>':''}
  </div>`
}
export function tourBar(a){
  const recording=a.controls.recording
  return `<div class="tour-bar">
    <div><strong>${escape(a.name)}</strong><span>${recording?'Recording walk-through':roles[a.r.use_id]+' · Guided tour'}</span></div>
    <i><b id="tour-time"></b></i>${button('tour-stop',recording?'Finish recording':'Exit tour',recording?'square':'x','btn ivory')}
    </div>`
}
export function menuList(a) {
  const rows=[
    ['projects','Projects & portfolio','folder-open'],['new','New project','plus'],['save','Save now','save'],
    ['share','Import, export & share','share-2'],['photos','Photo studio & tours','camera'],['report','Project report','clipboard-list'],
    ['before',a.status.before?'Return to design':'See the original','columns-2'],
    ['firm','Design firm','briefcase-business'],['community','Community gallery','earth'],['settings','Settings','settings-2'],
    ['help','Controls','circle-help'],['home','Back to website','log-out']
  ]
  return '<div class="menu-list">'+rows.map(([id,name,sign])=>button(id,name,sign)).join('')+'</div>'
}
