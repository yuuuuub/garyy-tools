const CACHE='garyy-tools-portfolio-v5';
const OFFLINE='/offline.html';
// Keep just the portfolio and directory available on first install. Tool
// bundles, full-size artwork, sample documents and exports are never preloaded.
const SHELL=['/','/tools/','/assets/kit.js?v=2','/assets/paper.css?v=2',
  '/assets/mark.svg?v=2','/assets/vendor/manrope-latin.woff2',
  '/assets/home.css?v=17','/assets/home.js?v=77','/assets/pack.js?v=5','/assets/works/hello-sm.webp',
  '/assets/library.css','/assets/library.js'];
const THUMBNAILS=['/assets/works/stars.svg','/assets/works/moon-320.webp',
  '/assets/works/arch-476.webp','/assets/works/lake-720.webp'];
// A separate, opt-in snapshot for presentations. This list only contains
// public, first-party resources. File and form contents never enter the list.
const SNAPSHOT='garyy-offline-showcase';
const projects=['moon','photo-palette','invoice-organizer','zhouyi'];
const snapshotFiles=[
  '/tour/','/tour/tour.css?v=2','/tour/tour.js?v=9','/tour/samples.js?v=8',
  ...projects.flatMap(id=>['/work/'+id+'/', '/tools/'+id+'/', '/assets/'+id+'.svg',
    '/assets/works/'+id+'-view.webp']),
  '/work/delivery/','/work/delivery/delivery.css?v=1','/work/delivery/model.mjs?v=2','/work/delivery/rehearsal.js?v=2',
  '/assets/works/moon-view-en.webp','/assets/works/photo-palette-view-en.webp',
  '/assets/works/invoice-organizer-view-en.webp','/Gary-Portfolio.pdf','/Gary-Portfolio-EN.pdf',
  '/assets/vendor/qrcode-generator-2.0.4.js',
  '/assets/work.css?v=3','/assets/demo.js?v=3','/assets/workbench.css','/assets/detail.css','/assets/fortune.css',
  '/assets/works/lroc.webp','/assets/works/arch.webp','/assets/lake.webp','/assets/lake-small.webp',
  '/tools/sky-wheel/astronomy.min.js','/tools/moon/moon.css?v=3','/tools/moon/surface.js?v=3',
  '/tools/moon/projection.js?v=1','/tools/moon/moon.js?v=5','/tools/moon/print.js',
  '/assets/studio.js','/assets/vendor/color-thief-2.6.0.js',
  '/tools/photo-palette/palette.css','/tools/photo-palette/colors.js?v=2','/tools/photo-palette/studio.js?v=9',
  '/tools/invoice-organizer/invoice.css?v=3','/tools/invoice-organizer/core.js?v=4','/tools/invoice-organizer/ledger.js?v=5',
  ...['pdf.min.mjs','pdf.worker.min.mjs','fflate.js'].map(name=>'/tools/invoice-organizer/vendor/'+name),
  ...['Adobe-GB1-UCS2','GB-EUC-H','GBK-EUC-H','UniGB-UCS2-H','UniGB-UTF16-H']
    .map(name=>'/tools/invoice-organizer/vendor/cmaps/'+name+'.bcmap'),
  ...['01','02','03'].map(n=>'/tools/invoice-organizer/demo/sample-'+n+'.pdf'),
  '/tools/six-coins/najia.js','/tools/plum-oracle/derive.js',
  '/tools/zhouyi/book.css?v=10','/tools/zhouyi/book.js?v=8',
  '/tools/zhouyi/app.js?v=10','/tools/zhouyi/compare.js'
];
const snapshotPaths=new Set(snapshotFiles);
// Only the shared assets with explicit revisions can skip revalidation.
// Documents and unversioned scripts still check the server on every visit.
const versionedAssets=new Set([...SHELL,...snapshotFiles].filter(
  path=>path.startsWith('/assets/')&&path.includes('?v=')
));
async function snapshotStatus(){
  if(!await caches.has(SNAPSHOT))return {stored:false,ready:false};
  const cache=await caches.open(SNAPSHOT);
  const keys=new Set((await cache.keys()).map(req=>req.url));
  // Count only manifest matches. Files left by an older build do not
  // compensate for a missing dependency in the current presentation.
  const total=snapshotFiles.length;
  const present=snapshotFiles.filter(path=>keys.has(new URL(path,location.origin).href)).length;
  return {stored:keys.size>0,ready:present===total,present,total};
}
async function updateSnapshot(action){
  if(action==='remove'){
    await caches.delete(SNAPSHOT);
    return {stored:false,ready:false};
  }
  if(action==='save'){
    const cache=await caches.open(SNAPSHOT);
    // A failed response cancels the entire batch, leaving any prior copy intact.
    await cache.addAll(snapshotFiles.map(path=>new Request(path,{cache:'no-cache',redirect:'error'})));
    // Only retire outdated revisions after the new batch has succeeded.
    const obsolete=(await cache.keys()).filter(req=>{
      const url=new URL(req.url);
      return !snapshotPaths.has(url.pathname+url.search);
    });
    await Promise.allSettled(obsolete.map(req=>cache.delete(req)));
  }
  return snapshotStatus();
}
let pendingSnapshot=Promise.resolve();
self.addEventListener('message',event=>{
  const {type,action}=event.data||{};
  const reply=event.ports[0];
  if(!reply||type!=='showcase'||!['save','remove','status'].includes(action))return;
  // Serialize changes across tabs and let a download finish if the dialog closes.
  pendingSnapshot=pendingSnapshot.then(()=>updateSnapshot(action)).then(
    status=>reply.postMessage(status),
    async()=>reply.postMessage({error:true,...await snapshotStatus().catch(()=>({}))})
  );
  event.waitUntil(pendingSnapshot);
});

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    // Pages redirects /offline.html to /offline. A redirected response cannot
    // be replayed for a navigation which uses the manual redirect mode.
    // Reuse the exact CSS, icons and scripts just loaded by this tab. HTML
    // and unversioned assets still revalidate on every installation.
    const shell=SHELL.map(path=>versionedAssets.has(path)?new Request(path,{cache:'force-cache'}):path);
    const [,fallback]=await Promise.all([cache.addAll(shell),fetch(OFFLINE)]);
    if(!fallback.ok)throw new Error('Missing offline page');
    await cache.put(OFFLINE,new Response(fallback.body,{
      headers:{'Content-Type':'text/html; charset=utf-8'}
    }));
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
  const inSnapshot=snapshotPaths.has(page?url.pathname:url.pathname+url.search);
  if(!page&&!inSnapshot&&!['script','worker','style','image','font','manifest'].includes(req.destination))return;
  // Do not persist searches, URL parameters from user input, or API responses.
  if(!page&&url.search&&!/^\?v=[\d.]+$/.test(url.search))return;
  const key=page?url.pathname:req;
  const reusable=versionedAssets.has(url.pathname+url.search)||/^\/assets\/vendor\/[\w.-]+-\d+\.\d+\.\d+\.js$/.test(url.pathname);
  const cache=caches.open(CACHE).catch(()=>null);
  const lookup=async key=>(await cache)?.match(key);
  const savedResponse=async()=>{
    const visited=await lookup(key);
    // An older presentation may still need scripts with previous revisions.
    if(visited&&(!page||!inSnapshot))return visited;
    const saved=await caches.match(key,{cacheName:SNAPSHOT}).catch(()=>null);
    if(!visited||!saved)return visited||saved;
    // A saved demo and a later online visit can each update the HTML.
    // Prefer the newer response, keeping both copies independent on removal.
    const date=response=>Date.parse(response.headers.get('Date'))||0;
    return date(visited)>date(saved)?visited:saved;
  };
  const response=(async()=>{
    if(!page&&reusable&&['default','force-cache'].includes(req.cache)){
      const hit=await savedResponse();
      if(hit)return {body:hit};
    }
    try{
      const body=await fetch(req);
      // Temporary server failures can use a saved presentation. Preserve
      // genuine missing pages, permission responses and deliberate removals.
      if(body.status>=500)return {body:await savedResponse()||body};
      if(body.status===200&&!body.redirected&&!/no-store|private/i.test(body.headers.get('Cache-Control')||'')){
        const copy=body.clone();
        return {body,save:cache.then(store=>store?.put(key,copy)).catch(()=>{})};
      }
      return {body};
    }catch{
      const cached=await savedResponse();
      if(cached)return {body:cached};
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
      return {body:(fallback&&await lookup(fallback))||Response.error()};
    }
  })();
  event.waitUntil(response.then(r=>r.save));
  event.respondWith(response.then(r=>r.body));
});
