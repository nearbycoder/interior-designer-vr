import { Experience } from '../../host/core.js'

export const OP = Object.freeze({
  status:0, begin:1, select:2, room:3, undo:4, redo:5, before:6, view:7, sample:8, info:9,
  buy:10, move:11, remove:12, copy:13, finish:14, lock:15, substitute:16,
  paint:20, opening:21, resize:22, extend:23, demolish:24, clear:25, role:26, link:27, unlink:28, quote:29,
  preview:30, cancel:31, drop:32, hit:33, offer:34, fitted:35, install:36, endFitting:37, spacing:38, align:39, guidelines:43, aperture:44, frame:45, palette:46, restyle:47, eyedropper:48, present:40, invest:41, withdraw:42, walk:50, teleport:51, arrival:52, tripod:53, heirloom:55, slide:54, comfort:60, xr:61, lesson:62
})

export const messages = [
  '', 'Turn the piece or bring it inside the wall.', 'Move clear of the other furniture.', 'Slide the piece away from the doorway.',
  'Over budget. Try a cheaper option or undo an edit.', 'Select a piece first.', 'This option is locked.', 'The studio needs more cash.',
  'This design isn’t supported.', 'This project is at capacity.', 'This view is read-only.', 'Make a change first.',
  'There isn’t enough clear space here.', 'There are no more changes in that direction.',
  'Choose a solid wall or move clear of glazing.', 'Change the width or number of bays to fit these units.',
  'Leave room for the frame on both sides and above the opening.',
  'Aim through a doorway or use the dollhouse.'
]
const encoder = new TextEncoder()
const decoder = new TextDecoder()
const SIZE = 512000

/** The only interface between the editor and the simulation. All edits go through Blood. */
export class Studio {
  static async load(source=fetch(typeof __MAISON_URL__==='string'?__MAISON_URL__:'maison.wasm')) {
    return new Studio(source instanceof WebAssembly.Module?Experience.of(source):await Experience.load(source))
  }
  constructor(x) {
    this.x=x
    this.io=x.e.blood_alloc(SIZE,16)>>>0
    if(!this.io) throw Error('The game could not reserve space for a design.')
    x.refresh()
    this.args = new Float32Array(32)
  }
  command(op,...values) {
    const {x,io}=this
    const n = typeof op === 'number' ? op : OP[op]
    if (n === undefined) throw Error('Unknown studio command')
    const input=new Float32Array(x.e.memory.buffer,io,32)
    input.fill(0)
    input.set(values)
    const status=x.e.bxr_studio(x.h,n,io,32)
    x.refresh()
    this.args.set(new Float32Array(x.e.memory.buffer,io,32))
    return status
  }
  offer({mode,property,seed,style,use=99}){
    const code=this.command('offer',mode,property,seed,style,use)
    if(code)throw Error(messages[code])
    const [client,budget,days,acquisition,theme,count]=this.args
    const needs=Array.from({length:count},(_,i)=>({tag:this.args[6+2*i],count:this.args[7+2*i]}))
    return {client,budget,days,acquisition,theme,needs}
  }
  info(sku) {
    this.command('info',sku)
    const [w,h,d,price,color,accent,metal,finish,tier]=this.args
    return {sku,w,h,d,price,color,accent,metal,finish,tier}
  }
  /** A survey is independent of the displayed 3D frame, including its cutaway
   * flags. Group by owning object once so a sheet can show several projections. */
  survey(kind=0,room=0xffffffff) {
    const {x,io}=this
    let memory=io
    const n=x.e.bxr_sections(x.h,kind,room,io,SIZE/4)
    x.refresh()
    if(n>SIZE/4){
      memory=x.e.blood_alloc(n*4,16)>>>0
      if(!memory)throw Error('The drawing is too large for memory.')
    }
    try{
      if(memory!==io&&x.e.bxr_sections(x.h,kind,room,memory,n)!==n)throw Error('The design changed during measurement.')
      x.refresh()
      const rows=new Float32Array(x.e.memory.buffer,memory,n).slice()
      const symbols=new Map()
      for(let at=0;at<n;at+=15){
        const id=rows[at]
        if(!symbols.has(id))symbols.set(id,[])
        symbols.get(id).push(rows.subarray(at+1,at+15))
      }
      return symbols
    }finally{
      if(memory!==io){x.e.blood_free(memory,n*4);x.refresh()}
    }
  }
  read(kind=0) {
    const {x,io}=this
    const n=x.e.bxr_read(x.h,kind,io,SIZE)
    x.refresh()
    if(!n||n>SIZE) throw Error('The room is too large to save.')
    return JSON.parse(decoder.decode(new Uint8Array(x.e.memory.buffer,io,n)))
  }
  write(value,kind=0) {
    const {x,io}=this
    const data=encoder.encode(JSON.stringify(value))
    if(data.length>SIZE) return 9
    new Uint8Array(x.e.memory.buffer,io,data.length).set(data)
    const status=x.e.bxr_write(x.h,kind,io,data.length)
    x.refresh()
    return status
  }
  status() {
    this.command('status')
    const [revision, room, selected, undo, redo, tier, before, preview,time]=this.args
    return {revision,room,selected,undo,redo,tier,before:!!before,preview,time}
  }
  free() {
    this.x.e.blood_free(this.io,SIZE)
    this.x.free()
  }
}
