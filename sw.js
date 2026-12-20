const CACHE='garyy-tools-paper-v56';
const OFFLINE='/offline.html';
const SHELL=['/','/assets/kit.js','/assets/mark.svg','/assets/paper.css','/assets/home.css?v=11','/assets/home.js?v=62','/assets/lake-small.webp',OFFLINE,
  ...['xunwu','invoice-organizer','lifepath-kline','astrological','ai-tool-nav','qr-studio','photo-palette','six-coins','bazi-calendar','tarot','plum-oracle','sky-wheel','zhouyi','ziwei','moon','hou','nine-stars','mansions','xiaoliuren','solar-time','qimen','almanac','eclipses'].map(s=>'/assets/'+s+'.svg')];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>path.endsWith('.svg')||path.endsWith('.webp')?new Request(new URL(path,self.location),{cache:'force-cache'}):path))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('garyy-tools-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/')||req.headers.has('Range'))return;
  const page=req.mode==='navigate';
  if(!page&&!['script','worker','style','image','font','manifest'].includes(req.destination))return;
  const key=page?url.pathname:req;
  // Only versioned libraries and static artwork can bypass a network check.
  const reusable=/^\/assets\/(vendor\/[\w.-]+-\d+\.\d+\.\d+\.js|[\w-]+\.(svg|webp))$/.test(url.pathname);
  const cache=caches.open(CACHE).catch(()=>null);
  const lookup=async key=>(await cache)?.match(key);
  const response=(async()=>{
    if(reusable && req.cache!=='reload'){
      const hit=await lookup(key);
      if(hit)return {body:hit};
    }
    try{
      const body=await fetch(req);
      // Let the browser start consuming the response while the copy is saved.
      if(body.status===200&&!body.redirected){
        const copy=body.clone();
        return {body,save:cache.then(store=>store?.put(key,copy)).catch(()=>{})};
      }
      return {body};
    }catch{
      const fallback=page?OFFLINE:url.pathname==='/assets/lake-wide.webp'?'/assets/lake-small.webp':null;
      return {body:(await lookup(key))||(fallback&&await lookup(fallback))||Response.error()};
    }
  })();
  event.waitUntil(response.then(r=>r.save));
  event.respondWith(response.then(r=>r.body));
});
