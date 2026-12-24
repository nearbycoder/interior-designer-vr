import { mkdirSync,readFileSync,writeFileSync } from 'node:fs'
import { Studio } from '../web/src/studio.js'
import { customDocument,templateDesign } from '../web/src/models.js'
import { templates } from '../content/workshop.mjs'

// Rebuild portable examples using the same measurements as the editor.
const g=await Studio.load(readFileSync(new URL('../.build/maison.wasm',import.meta.url)))
const root=new URL('../examples/furniture/',import.meta.url)
mkdirSync(root,{recursive:true})
for(const [i,t] of templates.entries()){
  if(t.title)continue
  const name=t.name.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replaceAll(' ','-')
  const doc=customDocument(templateDesign(g,i))
  writeFileSync(new URL(name+'.json',root),JSON.stringify(doc,null,2)+'\n')
}
g.free()
