import {createServer} from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname,resolve,sep} from 'node:path'
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json',
  '.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg',
  '.mp4':'video/mp4','.webm':'video/webm','.webmanifest':'application/manifest+json','.jpg':'image/jpeg'}
export async function serve(port=0,host='127.0.0.1',directory='dist'){
  const root=resolve(directory)
  const server=createServer(async(req,res)=>{
    try{
      const path=decodeURIComponent(new URL(req.url,'http://localhost/').pathname)
      const name=resolve(root,'.'+(path.endsWith('/')?path+'index.html':path))
      if(!name.startsWith(root+sep))throw Error()
      const {size}=await stat(name)
      const headers={'Content-Type':types[extname(name)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'}
      const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
      const bytes=await readFile(name)
      if(range) {
        const start=Number(range[1]),end=Math.min(size-1,Number(range[2]||size-1))
        if(start>end){res.writeHead(416);res.end();return}
        res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':end-start+1})
        res.end(bytes.subarray(start,end+1))
      }else{
        res.writeHead(200,{...headers,'Content-Length':size})
        res.end(bytes)
      }
    }catch{res.writeHead(404);res.end('Missing file')}
  })
  await new Promise((done,reject)=>server.once('error',reject).listen(port,host,done))
  return {server,url:'http://'+host+':'+server.address().port+'/'}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(!process.argv.includes('--built'))await (await import('./build.mjs')).compile({dev:true})
  const {url}=await serve(Number(process.env.PORT||4173))
  console.log('Serving '+url)
}
