import { families, finishes } from '../../content/catalog.mjs'
import { deflateSync, Inflate, strToU8, strFromU8 } from 'fflate'
import { properties } from '../../content/world.mjs'

export const schema='bloodxr/interior-designer'
export const maxPayload=512000
const version=1
const invalid=()=>new Error('That file is not a supported Interior Designer project.')
export function documentFor(kind,name,value){
  return {format:schema,version,kind,name:String(name||'Untitled').slice(0,72),value}
}
function validatePiece(p){
  if(!p||typeof p!=='object'||Array.isArray(p))throw invalid()
  const within=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi
  if(!Number.isInteger(p.sku)||p.sku<0||p.sku>=families.length*64||
    !Number.isInteger(p.finish)||p.finish<0||p.finish>=finishes.length||
    ![p.color,p.accent,p.metal].every(c=>Number.isInteger(c)&&within(c,0,0xffffff))||
    !within(p.w,0.02,16)||!within(p.h,0.01,6)||!within(p.d,0.01,16)||
    !within(p.angle??0,-7200,7200)||!within(p.x??0,-24,24)||!within(p.z??0,-24,24)||
    !within(p.y??0,-0.001,6)||!within(p.power??80,0,100)||!within(p.kelvin??3000,1800,7000))throw invalid()
}
export function parseDesign(json) {
  if(typeof json!=='string'||json.length>maxPayload)throw invalid()
  let data
  try{data=JSON.parse(json)}catch{throw invalid()}
  if(!data||typeof data!=='object'||data.format!==schema||data.version!==version||typeof data.name!=='string'||!data.value||typeof data.value!=='object')throw invalid()
  const v=data.value
  if(data.kind==='plan'){
    if(!Array.isArray(v.rooms)||v.rooms.length<1||v.rooms.length>12||!Array.isArray(v.pieces)||v.pieces.length>180||!Array.isArray(v.needs)||v.needs.length>12)throw invalid()
    if(v.rooms.some(r=>!r||!Array.isArray(r.sides)||r.sides.length!==6)||!Number.isInteger(v.property)||!properties[v.property])throw invalid()
  }else if(data.kind==='arrangement'||data.kind==='piece'){
    if(!Array.isArray(v.pieces)||v.pieces.length<1||v.pieces.length>(data.kind==='piece'?1:180))throw invalid()
    for(const piece of v.pieces){validatePiece(piece);piece.angle??=0}
    if(v.link!=null&&typeof v.link!=='boolean')throw invalid()
  }else if(data.kind==='palette'){
    if(!Array.isArray(v.samples)||!v.samples.length||v.samples.length>36||v.samples.some(s=>!s||!Number.isInteger(s.color)||s.color<0||s.color>0xffffff||!Number.isInteger(s.finish)||s.finish<0||s.finish>=finishes.length))throw invalid()
  }else throw invalid()
  return documentFor(data.kind,data.name.trim(),v)
}

export function encodeDesign(doc) {
  const source=strToU8(JSON.stringify(doc))
  if(source.length>maxPayload)throw invalid()
  const bytes=deflateSync(source,{level:7})
  let binary=''
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(binary).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
export function decodeDesign(token) {
  if(token.length>160000||!/^[A-Za-z0-9_-]+$/.test(token))throw invalid()
  const out=new Uint8Array(maxPayload)
  let at=0,ended=false
  try{
    const bytes=Uint8Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
    // Stream small chunks and bound expanded size before passing untrusted input to WebAssembly.
    const inflator=new Inflate((block,final)=>{
      if(at+block.length>out.length)throw invalid()
      out.set(block,at)
      at+=block.length
      ended=final
    })
    for(let i=0;i<bytes.length;i+=512)inflator.push(bytes.subarray(i,i+512),i+512>=bytes.length)
    if(!ended)throw invalid()
    return parseDesign(strFromU8(out.subarray(0,at)))
  }catch{throw invalid()}
}

export function shareURL(doc,base=location.href){
  const link=new URL(base)
  link.search=''
  link.hash='play='+encodeDesign(doc)
  return link.href
}

export const localId=()=>globalThis.crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,14)
export const dateLabel=time=>new Date(time).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
export function daily(now=Date.now()){
  const day=Math.floor(now/86400000)
  const seed=(Math.imul(day,1664525)+1013904223)>>>0
  return {mode:8,seed:seed%15000000+1,property:(seed>>>7)%properties.length,style:(seed>>>13)%16,variant:0,day}
}
export function newSeed(){return 1+Math.floor(Math.random()*14999999)}
export const defaults={
  snap:0.05,align:true,grid:false,units:'m',time:15.5,quality:'auto',sound:true,ambient:false,
  turn:30,speed:0,reach:10,lift:0.22,xrScale:1,leftHanded:false,guide:true,
}
export const emptyLibrary=()=>({favorites:[],samples:[],arrangements:[],signatures:[],palettes:[],inspiration:[],best:{}})
function request(req){
  return new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
function transaction(tx){
  return new Promise((resolve,reject)=>{
    tx.oncomplete=()=>resolve()
    tx.onabort=tx.onerror=()=>reject(tx.error||Error('Saving interrupted'))
  })
}
async function openDatabase(){
  const opening=indexedDB.open('blood-xr-interior-studio',1)
  opening.onupgradeneeded=()=>{
    const db=opening.result
    db.createObjectStore('projects',{keyPath:'id'})
    db.createObjectStore('profile')
    db.createObjectStore('pictures',{keyPath:'id'})
  }
  return request(opening)
}

/** The project state and its studio balance use a single transaction. Media is stored
 * separately so opening a project never decodes every photo in a portfolio. */
export class Vault {
  constructor(db){
    this.db=db
    this.projects=new Map()
    this.firm=null
    this.active=null
    this.library=emptyLibrary()
    this.prefs={...defaults}
    this.images=new Map()
    this.pending=Promise.resolve()
    this.saved=!!db
    this.lastError=null
  }
  static async load(){
    try{
      const db=await openDatabase()
      const vault=new Vault(db)
      const tx=db.transaction(['projects','profile'])
      const [projects,user]=await Promise.all([request(tx.objectStore('projects').getAll()),request(tx.objectStore('profile').get('current'))])
      for(const p of projects)vault.projects.set(p.id,p)
      if(user){
        vault.firm=user.firm
        vault.active=user.active
        Object.assign(vault.prefs,user.prefs)
        Object.assign(vault.library,user.library)
      }
      return vault
    }catch{return new Vault(null)}
  }
  list(){return Array.from(this.projects.values()).sort((a,b)=>b.updated-a.updated)}
  save(project,firm=this.firm,remove=null){
    if(project){
      this.projects.set(project.id,project)
      this.active=project.id
    }
    if(remove)this.projects.delete(remove)
    this.firm=firm
    if(!this.db){this.saved=false;return Promise.resolve(false)}
    try{
      const tx=this.db.transaction(['projects','profile'],'readwrite')
      if(project)tx.objectStore('projects').put(project)
      if(remove)tx.objectStore('projects').delete(remove)
      tx.objectStore('profile').put({firm,active:this.active,prefs:this.prefs,library:this.library},'current')
      this.pending=transaction(tx).then(()=>{this.saved=true;this.lastError=null;return true}).catch(e=>this.failure(e))
    }catch(e){this.failure(e);this.pending=Promise.resolve(false)}
    return this.pending
  }
  failure(error){
    this.saved=false
    this.lastError=error
    this.failed?.(error)
    return false
  }
  async photo(picture) {
    if(!this.db){this.images.set(picture.id,picture);return false}
    try{
      const tx=this.db.transaction('pictures','readwrite')
      tx.objectStore('pictures').put(picture)
      await transaction(tx)
      return true
    }catch(e){this.images.set(picture.id,picture);return this.failure(e)}
  }
  async pictures(){
    const result=this.db?await request(this.db.transaction('pictures').objectStore('pictures').getAll()):[]
    return [...result,...this.images.values()].sort((a,b)=>b.date-a.date)
  }
  async forgetPhoto(id){
    this.images.delete(id)
    if(!this.db)return
    const tx=this.db.transaction('pictures','readwrite')
    tx.objectStore('pictures').delete(id)
    await transaction(tx)
  }
}
