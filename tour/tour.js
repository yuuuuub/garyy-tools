import {setup} from './samples.js?v=8';

const get=id=>document.getElementById(id);
const items=[
  {
    id:'moon', scene:'night', anchor:'2026-06-25',
    subject:pick('数据可视化','Data visualization'),
    description:pick('按下播放，看月亮从圆到缺。拖动时间轴，随时停在你想看的那一晚。','Play a month of moonlight. Drag the timeline to stop on a particular night.'),
    method:'Canvas 2D · Astronomy Engine',
    code:'surface.js',
    credit:[pick('月面纹理','Lunar texture'),'NASA / GSFC / ASU','https://svs.gsfc.nasa.gov/4720/']
  },
  {
    id:'photo-palette',scene:'palette',
    subject:pick('图像处理','Image processing'),
    description:pick('在照片上点一下，取出海水的蓝或拱门的橙。点色值即可复制，旁边的数字是文字对比度。','Pick the blue of the sea or the orange of the arch. Copy a swatch and check its text contrast.'),
    method: 'Canvas 2D · WCAG',
    code:'colors.js',
    credit:[pick('自动配色','Palette extraction'),'Color Thief · MIT','https://github.com/lokesh/color-thief']
  },
  {
    id:'invoice-organizer',scene:'ledger',anchor:'demo',
    subject:pick('文件处理','Document processing'),
    description:pick('试着制造一次重号。两张发票都会被标出，修正后才能导出台账。三份示例 PDF 均为虚构。','Try a duplicate invoice number. Both rows are flagged until you fix it. The three sample PDFs contain fictional data.'),
    method:'PDF.js · Web Workers',
    code:'core.js',
    credit:[pick('本地解析','Local parsing'),'Mozilla PDF.js · Apache 2.0','https://github.com/mozilla/pdf.js']
  },
  {
    id:'zhouyi',scene:'classic',anchor:'gua-3',
    subject:pick('数字人文','Digital humanities'),
    description:pick('从下往上看，实线为阳，断线为阴。点击任意一爻，读一读变化前后的卦辞。','Read from the bottom up. Tap a line to switch between solid and broken, then compare the original Chinese passages.'),
    method:pick('二进制索引 · 六十四卦','Binary index · 64 hexagrams'),
    code:'app.js',
    credit:[pick('原文数据','Source text'),'Wengua · CC BY-SA 4.0','https://github.com/spikinglabs/wengua/tree/9f97a426c9459eabf41acfe08bf8cf14311b6353/data']
  }
];

const tabs=Array.from(get('reel').querySelectorAll('a'));
let current,noticeTimer;
const labels=(root)=>{
  if(english)for(const el of root.querySelectorAll('[data-en]'))el.textContent=el.dataset.en;
};
const pageURL=(path,anchor='')=>{
  const url=new URL(path,location.origin);
  if(explicitLanguage||english)url.searchParams.set('lang',english?'en':'zh-CN');
  url.hash=anchor;
  return url;
};

async function copy(text,notice){
  try{
    await navigator.clipboard.writeText(text);
    const feedback=get('feedback');
    clearTimeout(noticeTimer);
    feedback.textContent=notice;
    noticeTimer=setTimeout(()=>feedback.replaceChildren(),1800);
  }catch{
    get('transfer').value=text;
    get('manual').showModal();
    get('transfer').select();
  }
}

function projectLink(item){
  if(item===current)get('project').href=pageURL('/tools/'+item.id+'/',item.anchor);
}

// A slow PDF parse may finish after the visitor has moved on. Keep its
// controls on its own slide without replacing the current project.
async function mount(item){
  get('loading').hidden=!!item.node;
  get('failure').hidden=true;
  if(item.node){
    item.node.hidden=false;
    item.show?.();
    return;
  }
  if(item.pending)return;
  item.pending=true;
  const node=get(item.scene).content.firstElementChild.cloneNode(true);
  labels(node);
  node.hidden=true;
  try{
    const controls=await setup[item.scene](node,copy,anchor=>{
      item.anchor=anchor;
      projectLink(item);
    });
    item.pause=controls?.pause;
    item.show=controls?.show;
    item.method=controls?.method??item.method;
    item.node=node;
    get('demo').append(node);
    if(current===item){
      get('method').textContent=item.method;
      node.hidden=false;
      item.show?.();
      get('loading').hidden=true;
    }
  }catch{
    if(current===item){
      get('failure').hidden=false;
      get('loading').hidden=true;
    }
  }finally{item.pending=false}
}
function select(){
  const id=location.hash.slice(1);
  const item=items.find(p=>p.id===id)||items[0];
  if(current===item)return;
  current?.pause?.();
  if(current?.node)current.node.hidden=true;
  current=item;
  const index=items.indexOf(item);
  tabs.forEach((a,i)=>{
    if(i===index)a.setAttribute('aria-current','step');
    else a.removeAttribute('aria-current');
  });
  const name=tabs[index].textContent.trim();
  get('ordinal').textContent='0'+(index+1);
  get('title').textContent=name;
  get('subject').textContent=item.subject;
  get('intro').textContent=item.description;
  get('demo').className=item.id;
  get('method').textContent=item.method;
  get('note').href=pageURL('/work/'+item.id+'/');
  get('source').href='https://github.com/yuuuuub/garyy-tools/blob/main/tools/'+item.id+'/'+item.code;
  const link=document.createElement('a');
  link.textContent=item.credit[1];
  link.href=item.credit[2];
  link.target='_blank';
  link.rel='noopener';
  get('credit').replaceChildren(item.credit[0]+' · ',link);
  document.title=name+pick(' · 作品导览 · Gary',' · Interactive tour · Gary');
  projectLink(item);
  mount(item);
}
function step(amount){
  const next=(items.indexOf(current)+amount+items.length)%items.length;
  location.hash=items[next].id;
}

get('prev').onclick=()=>step(-1);
get('next').onclick=()=>step(1);
get('prev').ariaLabel=pick('上一个作品','Previous project');
get('next').ariaLabel=pick('下一个作品','Next project');
get('reel').ariaLabel=pick('选择作品','Choose a project');
get('reel').addEventListener('click',event=>{
  // The filmstrip can be a full viewport below the instructions on a phone.
  // Keep keyboard focus on the links when navigating with the arrow keys.
  if(!event.detail||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||!event.target.closest('a'))return;
  const header=document.querySelector('.headline');
  if(header.getBoundingClientRect().top<0){
    header.scrollIntoView({
      block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'
    });
  }
});
get('retry').onclick=()=>mount(current);
get('share').hidden=false;
get('share').onclick=()=>{
  const url=new URL('https://garyy.top/tour/');
  if(english)url.searchParams.set('lang','en');
  url.hash=current.id;
  copy(url.href,pick('已复制当前作品的导览链接','Tour link copied'));
};
const expand=get('expand');
if(document.fullscreenEnabled&&get('tour').requestFullscreen){
  expand.hidden=false;
  expand.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await get('tour').requestFullscreen();
    }catch{expand.hidden=true}
  };
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement;
    expand.setAttribute('aria-pressed',String(active));
    expand.querySelector('span').textContent=active?pick('退出全屏','Exit fullscreen'):pick('全屏','Fullscreen');
    expand.querySelector('path').setAttribute('d',active?'M4 8h4V4m8 0v4h4M4 16h4v4m8 0v-4h4':'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4');
  });
}
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.repeat||
     e.target.closest('input,select,button#sampler,dialog,textarea,[contenteditable],.mast')||
     !['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();
  const amount=e.key==='ArrowLeft'?-1:1;
  if(e.target.closest('#reel')){
    tabs[(items.indexOf(current)+amount+items.length)%items.length].focus();
  }
  step(amount);
});
window.addEventListener('hashchange',select);
document.addEventListener('visibilitychange',()=>{if(document.hidden)current?.pause?.()});
window.addEventListener('pagehide',()=>current?.pause?.());
document.addEventListener('DOMContentLoaded',select);
