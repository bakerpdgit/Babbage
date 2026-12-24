// Playwright wants the exact browser build it shipped with. If that one is
// not installed, use the newest one that is. CHROME overrides both.
import {existsSync,readdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {chromium} from 'playwright'

export function chromePath(){
  if(process.env.CHROME)return process.env.CHROME
  const wanted=chromium.executablePath()
  if(existsSync(wanted))return undefined
  const [,store,tail]=wanted.match(/^(.*)[\\/]chromium-\d+[\\/](.*)$/)??[]
  if(!store||!existsSync(store))return undefined
  const builds=readdirSync(store).filter(f=>/^chromium-\d+$/.test(f)).sort((a,b)=>b.split('-')[1]-a.split('-')[1])
  return builds.map(b=>join(store,b,tail)).find(existsSync)
}
