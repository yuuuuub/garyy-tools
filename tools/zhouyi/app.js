import {compare} from './compare.js';
const get = id => document.getElementById(id);
const article = document.querySelector('article');
const trigrams = new Map(book.trigrams.map(t => [t.key,t]));
const names = ['天','泽','火','雷','风','水','山','地'];
let lang = 'zh_hans';
let current;
const rows = h => h.use_line ? [...h.lines,h.use_line] : h.lines;
const texts = h => [h.name,h.judgment,h.tuan,h.image,...rows(h).flatMap(l=>[l.text,l.xiao_xiang])];
for (const id of ['upper','lower']) {
  book.trigrams.forEach((t,i)=>get(id).add(new Option(t.name.zh_hans+' · '+names[i],t.key)));
}

function highlight(node,text) {
  const q = get('q').value.trim();
  if (!q || !text.includes(q)) return node.textContent = text;
  text.split(q).forEach((part,i)=>{
    if (i) {
      const mark = document.createElement('mark');
      mark.textContent = q;
      node.append(mark);
    }
    node.append(part);
  });
}

function readEntry(h,focus=false) {
  compare(h,lang);
  current = h;
  article.hidden = false;
  get('number').textContent = '周易 · 第 '+h.number+' 卦';
  article.querySelector('h2').textContent = h.name[lang]+'卦';
  const trigram = key => trigrams.get(key).name[lang];
  get('pair').textContent = trigram(h.trigrams.upper)+'上 · '+trigram(h.trigrams.lower)+'下';
  get('diagram').replaceChildren();
  h.lines.forEach((line,i)=>{
    const bits = h.binary.split('');
    const button = document.createElement('button');
    if (bits[i]==='0') button.className='broken';
    bits[i] = bits[i]==='0'?'1':'0';
    const target = book.hexagrams.find(x=>x.binary===bits.join(''));
    button.title = line.label[lang]+'变为'+target.name[lang]+'卦';
    button.setAttribute('aria-label',button.title);
    button.onclick = ()=>{
      if(location.hash!=='#gua-'+h.number) history.replaceState(null,'','#gua-'+h.number);
      location.hash='gua-'+target.number;
    };
    get('diagram').append(button);
  });
  get('passages').replaceChildren();
  function passage(title,text,comment) {
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = title;
    const p = document.createElement('p');
    highlight(p,text[lang]);
    section.append(heading,p);
    if (comment) {
      const note = document.createElement('small');
      highlight(note,'象曰 · '+comment[lang]);
      section.append(note);
    }
    get('passages').append(section);
  }
  passage('卦辞',h.judgment);
  passage('彖曰',h.tuan);
  passage('象曰',h.image);
  for(const line of rows(h)) passage(line.label[lang],line.text,line.xiao_xiang);
  for (const a of get('matches').children) {
    if (a.hash==='#gua-'+h.number) a.setAttribute('aria-current','true');
    else a.removeAttribute('aria-current');
  }
  if(focus) {
    article.focus({preventScroll:true});
    article.scrollIntoView();
  }
}

function filterBook(preferred) {
  const q = get('q').value.trim();
  const matches = book.hexagrams.filter(h=>
    ['upper','lower'].every(id=>!get(id).value || get(id).value===h.trigrams[id]) &&
    (!q || (/^\d+$/.test(q) ? h.number===Number(q) :
      texts(h).some(t=>t.zh_hans.includes(q)||t.zh_hant.includes(q)))));
  get('count').textContent = matches.length ? '共 '+matches.length+' 卦 · 选一卦读原文' : '没有匹配的卦，请更换关键词或重置筛选。';
  get('matches').replaceChildren();
  for(const h of matches){
    const a = document.createElement('a');
    a.href = '#gua-'+h.number;
    const n = document.createElement('small');
    n.textContent = String(h.number).padStart(2,'0');
    a.append(n,h.name.zh_hans);
    a.onclick = e=>{
      if(a.hash===location.hash){e.preventDefault();readEntry(h,true)}
    };
    get('matches').append(a);
  }
  article.hidden = !matches.length;
  if(!matches.length) return;
  const h = matches.includes(preferred)?preferred:matches[0];
  if(q && !texts(h).some(t=>t[lang].includes(q)) && texts(h).some(t=>t.zh_hant.includes(q)||t.zh_hans.includes(q))) toggleScript();
  readEntry(h);
}

function toggleScript(){
  lang = lang==='zh_hans'?'zh_hant':'zh_hans';
  get('script').textContent = lang==='zh_hans'?'繁體':'简体';
}
get('script').onclick = ()=>{toggleScript();readEntry(current)};
const form = document.querySelector('form');
form.oninput = ()=>{
  if(location.hash) history.replaceState(null,'',location.pathname);
  filterBook();
};
form.onreset = ()=>queueMicrotask(()=>form.oninput());
form.onsubmit = e=>{
  e.preventDefault();
  if(!article.hidden) readEntry(current,true);
};
function navigate(){
  const h = book.hexagrams.find(x=>location.hash==='#gua-'+x.number);
  if(!h) return;
  if(!get('matches').querySelector('a[href="'+location.hash+'"]')){
    get('q').value=get('upper').value=get('lower').value='';
    filterBook(h);
  }
  readEntry(h,true);
}
window.addEventListener('hashchange',navigate);
filterBook();
navigate();
