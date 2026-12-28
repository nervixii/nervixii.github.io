const version='16.0.0',root=new URL(self.registration.scope)
const prefix='nervi-xii:'+root.pathname+':',key=prefix+version+'-nx1600'
const core=['aa14-lite.bin','atlas.webmanifest','icon-180.png','icon-192.png','icon-512.png','./','index.html','app.js','atlas.css','nervi.svg','study-bank.js']
const here=file=>new URL(file,root).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(key)
 // Preserve a working installation until all entry files can be retrieved.
 const requests=core.map(file=>new Request(here(file),{cache:'reload'}))
 await cache.addAll(requests)
 // Reuse a complete offline installation. Verify content before reusing a file.
 const previous=(await caches.keys()).filter(n=>n.startsWith(prefix)&&n!==key).reverse()
 for(const previousKey of previous){
  const old=await caches.open(previousKey)
  if(!await old.match(here('58.webp'))||!await old.match(here('thumb/58.webp')))continue
  const channel=await (await fetch(here('nx-channel.json'),{cache:'no-store'})).json()
  if(channel.version!==version)throw Error('Release in progress')
  const files=Object.entries(channel.files).filter(([f])=>!core.includes(f))
  async function verified(response,hash){
   if(!response?.ok)return false
   const raw=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer())
   return [...new Uint8Array(raw)].map(x=>x.toString(16).padStart(2,'0')).join('')===hash
  }
  async function copy(){
   while(files.length){
    const [file,[hash]]=files.shift(),url=here(file)
    let r=await old.match(url)
    if(!await verified(r,hash)){
     r=await fetch(url,{cache:'reload'})
     if(!await verified(r,hash))throw Error(file)
    }
    await cache.put(url,r)
   }
  }
  await Promise.all([copy(),copy(),copy()])
  break
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await self.clients.claim()
 // Only remove caches belonging to this project, never user progress.
 const keys=await caches.keys()
 for(const name of keys)if(name!==key&&(name.startsWith(prefix)||root.pathname==='/'&&name==='nervi-xii-24')){
  const old=await caches.open(name)
  // Keep the previous complete offline copy until the new one is complete.
  if(await (await caches.open(key)).match(here('58.webp'))||!(await old.match(here('58.webp'))))await caches.delete(name)
 }
})()))
self.addEventListener('message',e=>{
 if(e.data==='version')e.ports[0]?.postMessage(version+'-nx1600')
 if(e.data==='installed-offline')e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name!==key&&(name.startsWith(prefix)||root.pathname==='/'&&name==='nervi-xii-24'))await caches.delete(name)
 })())
})
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url)
 if(request.method!=='GET'||url.origin!==root.origin||!url.pathname.startsWith(root.pathname)||request.headers.has('range'))return
 const file=url.pathname.slice(root.pathname.length)
 const tracked=!!url.search&&request.mode==='navigate'&&/^(?:index\.html)?$/.test(file)&&[...url.searchParams.keys()].every(k=>/^utm_[a-z0-9_]+$/i.test(k))
 if(url.search&&!tracked)return
 const asset=/^(?:atlas-cover|(?:thumb\/)?\d+)\.webp$|^(?:(?:aa13|aa14|z12|nx)-(?:neural|frame|muscles|motion|nerves|lite|skull|viscera))\.bin$/.test(file)
 if(!asset&&!/^(?:index\.html|[\w-]+\.(?:js|css|svg|png|webmanifest))?$/.test(file))return
 let saving
 const answer=(async()=>{
  const id=here(file)
  let cache,saved
  try{cache=await caches.open(key);saved=await cache.match(id)}catch{}
  if((asset||core.includes(file||'./'))&&saved&&!['reload','no-cache','no-store'].includes(request.cache))return saved
  try{
   const res=await fetch(request)
   if(saved&&res.status>=500&&request.cache!=='reload')return saved
   if(cache&&res.ok&&res.status===200&&!res.redirected&&!tracked&&request.cache!=='no-store'&&
     (!file||file==='index.html'||!res.headers.get('content-type')?.includes('text/html'))){
    saving=cache.put(id,res.clone()).catch(()=>{})
   }
   return res
  }catch(e){if(saved)return saved;throw e}
 })()
 event.respondWith(answer)
 event.waitUntil(answer.then(()=>saving,()=>{}))
})
