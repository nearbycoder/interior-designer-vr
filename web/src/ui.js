import {families,styles,forms,unpack} from '../../content/catalog.mjs'

export const repository='https://github.com/nearbycoder/interior-designer-vr'
export const $=(selector,root=document)=>root.querySelector(selector)
export const $$=(selector,root=document)=>[...root.querySelectorAll(selector)]
export const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const icon=(name,cls='')=>'<svg class="icon '+cls+'" aria-hidden="true"><use href="#i-'+name+'"/></svg>'
export const brand='<span class="brand">'+icon('mark')+'<span>Blood <b>XR</b></span></span>'
export const arrow=icon('arrow-up-right')
export const num=n=>String(n).padStart(2,'0')
export const color=n=>'#'+(Number(n)&0xffffff).toString(16).padStart(6,'0')
export const parseColor=s=>parseInt(s.slice(1),16)
const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
export const money=n=>currency.format(n)
export const size=n=>Number(n).toFixed(2).replace(/0$/,'')+' m'
export const dims=r=>size(r.w)+' × '+size(r.d)
export const dots=(palette,max=6)=>'<span class="dots">'+palette.slice(0,max).map(c=>'<i style="--c:'+color(c)+'"></i>').join('')+'</span>'
export function productName(sku,full=false){
  const {family,style,form}=unpack(sku)
  return styles[style].range+' '+families[family].name.toLowerCase()+(full?' · '+forms[form]:'')
}
export function pieceName(p,v){return p.models?.[v.model-1]?.name||productName(v.sku)}
export function piecePhoto(v,idx=-1) {
  if(!v.model)return photo(v.sku)
  return '<span class="product-photo handmade" data-model="'+v.model+'" data-library="'+idx+'" data-object="'+(Number(v.id)||0)+'">'+icon('cuboid')+'</span>'
}
export function photo(id) {
  const {family,style,form}=unpack(id)
  return '<span class="product-photo" style="--sheet:url(assets/catalog/'+style+'-'+form+'.webp);--cx:'+((family%10)*100/9)+'%;--cy:'+(Math.floor(family/10)*100/(Math.ceil(families.length/10)-1))+'%;--rows:'+Math.ceil(families.length/10)+'"></span>'
}
export const ib=(name,action,label,extra='')=>'<button type="button" class="ib" data-action="'+action+'" title="'+escape(label)+'" aria-label="'+escape(label)+'" '+extra+'>'+icon(name)+'</button>'
export function options(items,current,all='') {
  return (all?'<option value="-1">'+escape(all)+'</option>':'')+items.map((s,i)=>{
    const id=s.id??i
    return '<option value="'+id+'"'+(id===current?' selected':'')+(s.disabled?' disabled':'')+'>'+escape(s.name??s)+'</option>'
  }).join('')
}
let noticeTimer
export function toast(message,type='info',ms=3000) {
  const dialog=$('#modal')
  const el=dialog.open?($('.notice',dialog)||dialog.appendChild(document.createElement('div'))):$('#notice')
  clearTimeout(noticeTimer)
  el.className='notice visible '+type
  el.innerHTML=icon(type==='ok'?'check':type==='error'?'info':'sparkles')+'<span>'+escape(message)+'</span>'
  noticeTimer=setTimeout(()=>{el.className='notice'},ms)
}
let cleanup
export function modal(content,cls='',afterClose) {
  const el=$('#modal')
  cleanup?.()
  const ctl=el.session=new AbortController()
  el.onchange=el.oninput=el.onkeydown=null
  cleanup=()=>{ctl.abort();afterClose?.()}
  el.className=cls
  el.innerHTML=content+'<button class="ib close" type="button" data-close title="Close" aria-label="Close">'+icon('x')+'</button>'
  if(!el.open)el.showModal()
  el.scrollTop=0
  el.onclick=event=>{
    if(event.target.closest('[data-close]'))return closeModal()
    if(event.target===el) {
      const r=el.getBoundingClientRect()
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeModal()
    }
  }
  el.onclose=()=>{
    if(el.open)return
    cleanup?.()
    cleanup=null
    el.innerHTML=''
  }
  return el
}
export function closeModal() {
  const el=$('#modal')
  cleanup?.()
  cleanup=null
  el.close()
  el.innerHTML=''
}
export function confirmAction({title,copy,yes='Continue',action,danger=false}) {
  const el=modal('<h2 id="dialog-heading">'+escape(title)+'</h2><p>'+escape(copy)+'</p><div class="actions"><button class="btn secondary" data-close>Cancel</button><button class="btn '+(danger?'wine':'dark')+'" data-confirm>'+escape(yes)+'</button></div>','confirm')
  $('[data-confirm]',el).onclick=()=>{closeModal();action()}
}
export function download(blob,filename) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=filename
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export async function clipboard(value) {
  try{
    await navigator.clipboard.writeText(value)
    toast('Copied to clipboard','ok')
  }catch{
    const el=modal('<h2 id="dialog-heading">Copy link</h2><textarea readonly rows="5">'+escape(value)+'</textarea>','confirm')
    $('textarea',el).select()
  }
}
export const moneyDelta=n=>(n>=0?'+':'−')+money(Math.abs(n))
export function saveJSON(value,name) { download(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),name+'.json') }
export function parseNumber(value,max=100000) {const n=Number(value);return Number.isFinite(n)&&n>=0&&n<=max?n:0}
