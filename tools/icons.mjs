import {readFileSync} from 'node:fs'
const lucide=`aperture archive armchair arrow-down arrow-left arrow-left-right arrow-right arrow-up arrow-up-right
axis-3d badge-check banknote bath bed-double bell bookmark bookmark-check book-open box boxes brick-wall
briefcase-business brush building-2 calendar-days camera chart-no-axes-column check check-check chevron-down
chevron-left chevron-right chevron-up chevrons-left-right circle-check circle-help circle-play
circle-small clipboard-list clock-3 cloud-sun coffee coins columns-2 compass contrast copy crosshair
cuboid door-open download droplet earth expand external-link eye eye-off fan fence file-down
file-image file-plus-2 file-text film filter flag flip-horizontal folder folder-open folder-plus forward
frame fullscreen gallery-horizontal-end gallery-vertical-end gamepad-2 gem gift git-fork globe grid-2x2
grid-3x3 grip-vertical hand hand-grab hard-hat heart history house house-plus image images import
info keyboard lamp lamp-floor layers layers-2 layout-dashboard layout-grid layout-panel-left layout-template
leaf library-big lightbulb link link-2 list list-checks loader-circle lock lock-open log-out magnet map map-pin
maximize maximize-2 menu message-circle minimize minimize-2 minus monitor moon mouse move move-3d move-diagonal-2
move-horizontal move-vertical music navigation navigation-2 package paint-bucket paint-roller paintbrush palette
panel-left panel-left-close panel-left-open panel-right panel-right-close panel-right-open panels-top-left pause
pencil pencil-ruler person-standing picture-in-picture pipette play plus pocket-knife presentation redo-2 refresh-cw
repeat replace rotate-3d rotate-ccw rotate-cw route rows-3 ruler save scan scan-line scan-search scaling search
section send settings settings-2 shapes share-2 shopping-bag shopping-cart shrink shuffle signpost skip-back
skip-forward sliders-horizontal smartphone sofa sparkles square square-check square-dashed square-dashed-mouse-pointer
square-pen square-plus star store sun sun-medium sunrise sunset swatch-book table-2 tag target timer toggle-left
trash-2 tree-palm trees trophy undo-2 upload user user-round users users-round view video volume-2 volume-x
wallpaper wand-sparkles warehouse wrench x zoom-in zoom-out`.trim().split(/\s+/)
const brands=['meta','android','github']
export function symbols(){
  let html='<svg class="symbol-source" width="0" height="0" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>'
  for(const name of [...lucide,...brands]){
    const brand=brands.includes(name)
    const raw=readFileSync('node_modules/'+(brand?'simple-icons':'lucide-static')+'/icons/'+name+'.svg','utf8')
    const shapes=raw.slice(raw.indexOf('>',raw.indexOf('<svg'))+1,raw.lastIndexOf('</svg>')).replace(/<title>.*?<\/title>/g,'').replace(/\s+/g,' ')
    html+='<symbol id="i-'+name+'" viewBox="0 0 24 24"'+(brand?' fill="currentColor" stroke="none"':'')+'>'+shapes+'</symbol>'
  }
  html+='<symbol id="i-headset" viewBox="0 0 26 24"><path d="M3.6 7.8C4.5 6.3 6 6 7.5 6h11c1.6 0 2.9.2 3.8 1.8 1.2 2.1 1.9 6.6.9 8.9-.7 1.3-1.8 1.6-3.5 1.6-3 0-3-3.4-6.7-3.4s-3.5 3.4-6.7 3.4c-1.8 0-2.8-.5-3.5-1.7-1-2 .2-7.5.8-8.8Z"/><path d="M8 10.2v.1m10-.1v.1" stroke-width="2.8"/></symbol>'
  html+='<symbol id="i-webxr" viewBox="0 0 26 24"><path d="m13 2 10 5.5v9L13 22 3 16.5v-9L13 2Zm0 20v-9.7m-10-5 10 5 10-5M8 15V9.8l5-2.5 5 2.5V15"/></symbol>'
  html+='<symbol id="i-mark" viewBox="0 0 38 44" stroke-width="1.45" stroke-linecap="square" stroke-linejoin="miter"><path d="M2 41V19a17 17 0 0 1 34 0v22H2Zm5 0V19a12 12 0 0 1 24 0v22m-19 0V19a7 7 0 1 1 14 0v22M2 41l17-10 17 10M19 31V12"/></symbol>'
  html+='<symbol id="i-start" viewBox="0 0 24 24" stroke="none" fill="currentColor"><path d="M6.4 4.5c0-1.46 1.22-2.1 2.45-1.35l12.1 7.5c1.02.59 1.02 2.11 0 2.7l-12.1 7.5c-1.23.75-2.45.11-2.45-1.35Z"/></symbol>'
  return html+'</defs></svg>'
}
