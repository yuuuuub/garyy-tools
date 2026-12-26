const CACHE='garyy-tools-portfolio-v1';
const OFFLINE='/offline.html';
// Keep just the portfolio and directory available on first install. Tool
// bundles, full-size artwork, sample documents and exports are never preloaded.
const SHELL=['/',OFFLINE,'/tools/','/assets/kit.js?v=2','/assets/paper.css?v=2',
  '/assets/mark.svg?v=2','/assets/vendor/manrope-latin.woff2',
  '/assets/home.css?v=12','/assets/home.js?v=76','/assets/works/hello-sm.webp',
  '/assets/library.css','/assets/library.js'];
const THUMBNAILS=['/assets/works/stars.svg','/assets/works/moon-320.webp',
  '/assets/works/arch-476.webp','/assets/works/lake-720.webp'];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(SHELL);
    // Download small offline renditions only after the page has loaded.
    await Promise.allSettled(THUMBNAILS.map(url=>cache.add(new Request(url,{cache:'force-cache'}))));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('garyy-tools-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/')||req.headers.has('Range'))return;
  const page=req.mode==='navigate';
  const sample=/^\/tools\/invoice-organizer\/demo\/sample-0[1-3]\.pdf$/.test(url.pathname);
  if(!page&&!sample&&!['script','worker','style','image','font','manifest'].includes(req.destination))return;
  // Do not persist searches, URL parameters from user input, or API responses.
  if(!page&&url.search&&!/^\?v=[\d.]+$/.test(url.search))return;
  const key=page?url.pathname:req;
  const reusable=/^\/assets\/vendor\/[\w.-]+-\d+\.\d+\.\d+\.js$/.test(url.pathname);
  const cache=caches.open(CACHE).catch(()=>null);
  const lookup=async key=>(await cache)?.match(key);
  const response=(async()=>{
    if(reusable && req.cache!=='reload'){
      const hit=await lookup(key);
      if(hit)return {body:hit};
    }
    try{
      const body=await fetch(req);
      if(body.status===200&&!body.redirected&&!/no-store|private/i.test(body.headers.get('Cache-Control')||'')){
        const copy=body.clone();
        return {body,save:cache.then(store=>store?.put(key,copy)).catch(()=>{})};
      }
      return {body};
    }catch{
      const artFallbacks={
        '/assets/works/hello.webp':'/assets/works/hello-sm.webp',
        '/assets/works/moon.webp':'/assets/works/moon-320.webp',
        '/assets/works/moon-480.webp':'/assets/works/moon-320.webp',
        '/assets/works/arch.webp':'/assets/works/arch-476.webp',
        '/assets/works/arch-768.webp':'/assets/works/arch-476.webp',
        '/assets/lake-small.webp':'/assets/works/lake-720.webp'
      };
      const fallback=page?OFFLINE:/^\/assets\/[a-z-]+\.svg$/.test(url.pathname)?
        '/assets/mark.svg?v=2':artFallbacks[url.pathname];
      return {body:(await lookup(key))||(fallback&&await lookup(fallback))||Response.error()};
    }
  })();
  event.waitUntil(response.then(r=>r.save));
  event.respondWith(response.then(r=>r.body));
});
