import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'

export async function launch(){
  const executablePath=[process.env.CHROME,chromium.executablePath(),'/opt/google/chrome/chrome','/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>p&&existsSync(p))
  if(!executablePath)throw Error('Install Chromium with npx playwright-core install chromium or set CHROME to its executable.')
  const gpu=process.env.GPU==='vulkan'?['--enable-gpu','--use-angle=vulkan','--enable-features=Vulkan','--disable-vulkan-surface','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader']
  return chromium.launch({executablePath,args:[...gpu,'--disable-dev-shm-usage']})
}

export function errorsIn(page,errors) {
  page.on('console',e=>{
    if(e.type()==='error'||/GL_INVALID|INVALID_OPERATION|incomplete framebuffer/.test(e.text()))errors.push(e.text().slice(0,500))
  })
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin===new URL(page.url()).origin)errors.push(r.status()+' '+r.url())})
}
