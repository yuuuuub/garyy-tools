const CACHE='garyy-tools-paper-v25';
const OFFLINE='/offline.html';
const SHELL=['/','/assets/kit.js','/assets/mark.svg','/assets/paper.css','/assets/home.css?v=10','/assets/home.js?v=31','/assets/lake.webp',OFFLINE,
  ...['xunwu','invoice-organizer','lifepath-kline','astrological','ai-tool-nav','qr-studio','photo-palette','six-coins','bazi-calendar','tarot','plum-oracle','sky-wheel','zhouyi','ziwei','moon','hou','nine-stars','mansions','xiaoliuren','solar-time','qimen','almanac','eclipses'].map(s=>'/assets/'+s+'.svg')];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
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
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(req);
      if(response.ok&&!response.redirected&&response.status===200){
        try{await cache.put(key,response.clone())}catch{}
      }
      return response;
    }catch{
      return (await cache.match(key))||(page&&await cache.match(OFFLINE))||Response.error();
    }
  })());
});
