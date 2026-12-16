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
const english=read('lang')==='en';
const pick=(cn,en)=>english?en:cn;
const dark=()=>document.documentElement.dataset.theme==='dark';
document.documentElement.dataset.theme=read('theme')==='dark'?'dark':'light';
function mountMast(home=false){
  const host=document.querySelector('.mast');
  host.innerHTML='<div class="wrap"><a class="brand" href="/"><img alt="" src="/assets/mark.svg">Gary’s Tools</a><nav>'+
    (home?['grid','heart','time'].map((ic,i)=>'<button type="button" data-tab="'+i+'">'+glyph(ic)+pick(['全部工具','我的收藏','最近使用'][i],['All tools','Favorites','Recent'][i])+'</button>').join(''):'<a href="/">'+glyph('back')+pick('工具箱','All tools')+'</a>')+
    '</nav><div class="controls">'+(home?'<button id="lang" aria-label="'+pick('English','中文')+'">'+pick('EN','中')+'</button>':'')+'<button id="theme"></button></div></div>';
  const sw=host.querySelector('#theme');
  function refresh(){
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
  if(home)host.querySelector('#lang').onclick=()=>{write('lang',pick('en','zh-CN'));location.reload()};
}
if(location.pathname.startsWith('/tools/')){
  remember(location.pathname.split('/')[2]);
  document.addEventListener('DOMContentLoaded',()=>mountMast());
}
