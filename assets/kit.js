const read=(k,f='')=>{try{return localStorage.getItem('garyy_'+k)??f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem('garyy_'+k,v)}catch{}};
const savedList=k=>{try{const a=JSON.parse(read(k,'[]'));return Array.isArray(a)?a:[]}catch{return []}};
const remember=id=>write('recent',JSON.stringify([id,...savedList('recent').filter(x=>x!==id)].slice(0,10)));
const icons={
  moon:'<path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  heart:'<path d="M12 21 3.7 12A5.5 5.5 0 0 1 12 4.9 5.5 5.5 0 0 1 20.3 12Z"/>',
  time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  arrow:'<path d="M5 19 19 5M5 5h14v14"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',
  shuffle:'<path d="M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 5-4m4-5q2-3 4-3h3l-3-3m3 3-3 3"/>'
};
const glyph=k=>'<svg aria-hidden="true" class="glyph" viewBox="0 0 24 24">'+icons[k]+'</svg>';
const languageParam=new URLSearchParams(location.search).get('lang');
const explicitLanguage=['en','zh-CN'].includes(languageParam);
const english=(explicitLanguage?languageParam:read('lang'))==='en';
if(explicitLanguage)write('lang',languageParam);
const pick=(cn,en)=>english?en:cn;
const dark=()=>document.documentElement.dataset.theme==='dark';
document.documentElement.dataset.theme=read('theme')==='dark'?'dark':'light';
Object.assign(icons, {
  down:'<path d="M12 4v16m-7-7 7 7 7-7"/>',
  up:'<path d="M12 20V4m-7 7 7-7 7 7"/>',
  next:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-4"/>',
  menu:'<path d="M3 8h18M3 16h18"/>',
  close:'<path d="m5 5 14 14M5 19 19 5"/>',
  code:'<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
  copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>',
  github:'<path stroke="none" fill="currentColor" d="M12 .7a11.6 11.6 0 0 0-3.67 22.61c.58.11.79-.25.79-.56v-2.17c-3.22.7-3.9-1.37-3.9-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.78 1.2 1.78 1.2 1.04 1.78 2.72 1.27 3.38.97.11-.75.41-1.27.74-1.56-2.57-.29-5.28-1.28-5.28-5.73 0-1.27.45-2.3 1.19-3.12-.12-.29-.51-1.47.11-3.07 0 0 .97-.31 3.19 1.19a11.09 11.09 0 0 1 5.8 0c2.22-1.5 3.19-1.19 3.19-1.19.62 1.6.23 2.78.11 3.07.74.82 1.19 1.85 1.19 3.12 0 4.46-2.72 5.43-5.3 5.72.42.36.79 1.07.79 2.15v3.2c0 .31.21.68.8.56A11.6 11.6 0 0 0 12 .7Z"/>'
});

function mountMast(){
  const host=document.querySelector('.mast');
  if(!host)return;
  const page=document.body.dataset.page;
  const toolId=location.pathname.split('/')[2];
  const featured=['photo-palette','moon','invoice-organizer','zhouyi'].includes(toolId);
  const outer=page==='home'||page==='library'||page==='work'||page==='status';
  const bilingual=outer||['photo-palette','qr-studio','moon','invoice-organizer'].includes(toolId);
  const github='https://github.com/yuuuuub';
  const links=[
    ['/',pick('首页','Home'),'home'],
    ['/#work',pick('精选作品','Work'),'work'],
    ['/tools/',pick('工具箱','Tools'),'library'],
    ['/#about',pick('关于我','About'),'about']
  ];
  const logo='<a class="brand" href="/" aria-label="'+pick('Gary 首页','Gary home')+'"><img alt="" src="/assets/mark.svg?v=2" width="36" height="36"><span>Gary.</span></a>';
  const nav='<nav id="site-nav" aria-label="'+pick('主导航','Navigation')+'">'+links.map(([href,title,id])=>'<a href="'+href+'" data-page-link="'+id+'">'+title+'</a>').join('')+
    '<a class="git-mobile" href="'+github+'" target="_blank" rel="noopener">'+glyph('github')+' GitHub '+glyph('arrow')+'</a></nav>';
  const back='<div class="tool-back"><a href="/tools/">'+glyph('back')+pick('工具箱','All tools')+'</a></div>';
  host.classList.toggle('tool-mast',!outer);
  host.innerHTML='<div class="wrap">'+logo+(outer?nav:back)+'<div class="controls">'+
    (!outer&&featured?'<a class="story-link" href="/work/'+toolId+'/">'+pick('项目笔记','Case study')+glyph('arrow')+'</a>':'')+
    (bilingual?'<button id="lang" aria-label="'+pick('EN · English','中 · 切换为中文')+'">'+pick('EN','中')+'</button>':'')+
    '<button id="theme"></button>'+
    (outer?'<a class="git" href="'+github+'" target="_blank" rel="noopener">'+glyph('github')+'GitHub'+glyph('arrow')+'</a><button id="menu" aria-controls="site-nav"></button>':'')+'</div></div>';
  const sw=host.querySelector('#theme');
  function refresh(){
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark()?'#181918':'#faf9f6');
    sw.innerHTML=glyph(dark()?'sun':'moon');
    sw.title=dark()?pick('切换浅色','Light mode'):pick('切换深色','Dark mode');
    sw.setAttribute('aria-label',sw.title);
  }
  refresh();
  sw.onclick=()=>{
    document.documentElement.dataset.theme=dark()?'light':'dark';
    write('theme',document.documentElement.dataset.theme);
    refresh();
  };
  if(bilingual)host.querySelector('#lang').onclick=()=>{
    if(!document.dispatchEvent(new Event('beforelanguagechange',{cancelable:true})))return;
    const lang=pick('en','zh-CN');
    write('lang',lang);
    if(!explicitLanguage && read('lang')===lang)return location.reload();
    const next=new URL(location.href);
    next.searchParams.set('lang',lang);
    location.replace(next);
  };
  if(!outer)return;
  const menu=host.querySelector('#menu'), panel=host.querySelector('nav');
  function toggle(open){
    panel.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',open?pick('关闭菜单','Close menu'):pick('打开菜单','Open menu'));
    menu.innerHTML=glyph(open?'close':'menu');
  }
  toggle(false);
  menu.onclick=()=>{
    const opening=!panel.classList.contains('open');
    toggle(opening);
    if(opening)panel.querySelector('a').focus({preventScroll:true});
  };
  document.addEventListener('click',e=>{if(!e.composedPath().includes(menu)&&panel.classList.contains('open'))toggle(false)});
  document.addEventListener('focusin',e=>{if(!host.contains(e.target)&&panel.classList.contains('open'))toggle(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&panel.classList.contains('open')){toggle(false);menu.focus()}
  });
  const setCurrent=()=>{
    const current=page==='home'&&['#work','#about'].includes(location.hash)?location.hash.slice(1):page;
    for(const link of panel.querySelectorAll('[data-page-link]')){
      if(current===link.dataset.pageLink)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
  };
  setCurrent();
  window.addEventListener('hashchange',setCurrent);
}

document.addEventListener('DOMContentLoaded',()=>{
  const tool=location.pathname.match(/^\/tools\/([\w-]+)\/(?:index\.html)?$/);
  if(tool&&document.body.dataset.page!=='status')remember(tool[1]);
  mountMast();
  if('serviceWorker' in navigator){
    window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
  }
  if(!document.body.dataset.page)return;
  if(english){
    document.documentElement.lang='en';
    for(const item of document.querySelectorAll('[data-en]'))item.textContent=item.dataset.en;
    for(const link of document.querySelectorAll('[data-file-en]'))link.href=link.dataset.fileEn;
    for(const image of document.querySelectorAll('[data-alt-en]'))image.alt=image.dataset.altEn;
  }
  if(explicitLanguage){
    // Preserve the language of shared links when storage is disabled.
    for(const a of document.querySelectorAll('a[href^="/"]')){
      const url=new URL(a.href);
      if(url.origin!==location.origin||!url.pathname.endsWith('/'))continue;
      url.searchParams.set('lang',languageParam);
      a.href=url;
    }
  }
  for(const item of document.querySelectorAll('[data-icon]')){
    item.innerHTML=glyph(item.dataset.icon);
  }
});

// A directory search can open a specific learning module without passing any inputs.
function openSection(){
  const target=document.getElementById(location.hash.slice(1));
  if(target instanceof HTMLDetailsElement){
    target.open=true;
    requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
  }
}
if(location.pathname.startsWith('/tools/')){
  window.addEventListener('hashchange',openSection);
  document.addEventListener('DOMContentLoaded',openSection);
}
