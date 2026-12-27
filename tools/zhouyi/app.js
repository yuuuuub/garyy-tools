import {compare} from './compare.js';
const get = id => document.getElementById(id);
const article = document.querySelector('article');
// An embedded reader shares its parent's Back stack. Only the standalone
// reader should create a history entry for each passage.
const preview=!!window.frameElement?.closest('#previewWindow');
function goToEntry(number){
  const fragment='#gua-'+number;
  if(preview)location.replace(fragment);
  else location.hash=fragment;
}
if(preview)document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const link=e.target.closest('a[href^="#"]');
  if(link){
    e.preventDefault();
    location.replace(link.href);
  }
});
const trigrams = new Map(book.trigrams.map(t => [t.key,t]));
const names = ['天','泽','火','雷','风','水','山','地'];
// Wengua 0.5.0 names and readings (CC BY-SA 4.0). Combine the two images
// in upper/lower order, except the eight pure hexagrams, e.g. 乾为天.
const images = new Map(book.trigrams.map((t,i)=>[t.key,i]));
function longName(h,script) {
  const {upper,lower} = h.trigrams;
  const traditional = script === 'zh_hant';
  const image = key => (traditional ? '天澤火雷風水山地' : names)[images.get(key)];
  if (upper===lower) return h.name[script]+(traditional?'為':'为')+image(upper);
  return image(upper)+image(lower)+h.name[script];
}
function pinyinKey(text) {
  return text.normalize('NFKD').toLowerCase().replace(/u\u0308/g,'v').replace(/[\s'’−-]/g,'');
}
const unaccented = text => text.replace(/[\u0300\u0301\u0304\u030c]/g,'');
const sounds = new Map(book.hexagrams.map(h=>{
  const key = pinyinKey(h.name.pinyin);
  return [h,[key,unaccented(key)]];
}));
let lang = 'zh_hans';
let current;
const rows = h => h.use_line ? [...h.lines,h.use_line] : h.lines;
const texts = h => [h.name,{zh_hans:longName(h,"zh_hans"),zh_hant:longName(h,"zh_hant")},h.judgment,h.tuan,h.image,...(h.wenyan || []),...rows(h).flatMap(l=>[l.text,l.xiao_xiang])];
const index = new Map(book.hexagrams.map(h=>[h,texts(h)]));
const byBits = new Map(book.hexagrams.map(h=>[h.binary,h]));
let results = [];
for (const id of ['upper','lower']) {
  book.trigrams.forEach((t,i)=>get(id).add(new Option(t.name.zh_hans+' · '+names[i],t.key)));
}

const families = new Map();
const palaceInfo = new Map();
if (typeof Najia !== 'undefined') {
  for (const name of '乾坎艮震巽离坤兑') {
    families.set(name,[]);
    get('palace').add(new Option(name+'宫',name));
  }
  for (const h of book.hexagrams) {
    const info = Najia.palaceOf(Array.from(h.binary,Number));
    palaceInfo.set(h,info);
    families.get(info.palace)[info.step] = h;
  }
} else {
  get('palaceField').hidden = get('lineage').hidden = true;
}

function showFamily(h) {
  const info = palaceInfo.get(h);
  if (!info) return;
  const family = families.get(info.palace);
  const lineNames = ['初爻','二爻','三爻','四爻','五爻','上爻'];
  const palace = family[0].name[lang]+'宫';
  get('family').textContent = palace+'属'+info.palaceElement+' · '+info.stepName;
  if (!get('lineage').open) return;
  const nav = get('sequence');
  nav.replaceChildren();
  family.forEach((item,i)=>{
    const prev = family[i-1];
    const changed = [];
    const link = document.createElement('a');
    link.href = '#gua-'+item.number;
    const label = document.createElement('small');
    label.textContent = palaceInfo.get(item).stepName;
    const bars = document.createElement('span');
    bars.setAttribute('aria-hidden','true');
    Array.from(item.binary).forEach((bit,j)=>{
      const bar = document.createElement('i');
      if (bit==='0') bar.classList.add('split');
      if (prev && prev.binary[j]!==bit) {
        changed.push(lineNames[j]);
        bar.classList.add('altered');
      }
      bars.append(bar);
    });
    link.append(label,bars,item.name[lang]);
    if (item===h) {
      link.setAttribute('aria-current','true');
      const step = prev ? prev.name[lang]+'卦变'+changed.join('、')+'，得'+item.name[lang]+'卦。' :
        item.name[lang]+'卦为'+palace+'首卦。';
      get('transition').textContent = step+'世在'+lineNames[info.shi-1]+'，应在'+lineNames[info.ying-1]+'。';
    }
    link.onclick = e=>{
      if(item===current){e.preventDefault();return}
      if(location.hash!=='#gua-'+current.number) history.replaceState(null,'','#gua-'+current.number);
    };
    nav.append(link);
  });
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

function showWenyan(h) {
  const panel = get('wenyan');
  const body = get('wenText');
  body.replaceChildren();
  panel.hidden = !h.wenyan;
  if (panel.hidden) {
    panel.open = false;
    return;
  }
  get('wenTitle').textContent = h.name[lang]+'卦';
  const q = get('q').value.trim();
  const hits = [];
  h.wenyan.forEach((pair,i)=>{
    const p = document.createElement('p');
    p.tabIndex = -1;
    const n = document.createElement('small');
    n.textContent = String(i+1).padStart(2,'0');
    p.append(n);
    const text = document.createElement('span');
    highlight(text,pair[lang]);
    p.append(text);
    body.append(p);
    if (q && pair[lang].includes(q)) hits.push(p);
  });
  get('wenCount').textContent = hits.length ? '匹配 '+hits.length+' 段' : h.wenyan.length+' 段';
  if (hits.length) {
    panel.open = true;
    const nav = document.createElement('div');
    nav.setAttribute('aria-label','文言传匹配段落');
    nav.setAttribute('role','group');
    for (const p of hits) {
      const jump = document.createElement('button');
      jump.textContent = '第 '+Number(p.firstChild.textContent)+' 段';
      jump.onclick = ()=>{
        p.focus({preventScroll:true});
        p.querySelector('mark').scrollIntoView({block:'center'});
      };
      nav.append(jump);
    }
    body.prepend(nav);
  }
}

function readEntry(h,focus=false) {
  compare(h,lang,goToEntry);
  current = h;
  showFamily(h);
  showWenyan(h);
  const position = results.indexOf(h);
  get('previous').disabled = position <= 0;
  get('next').disabled = position === results.length-1;
  article.hidden = false;
  get('number').textContent = '周易 · 第 '+h.number+' 卦';
  article.querySelector('h2').textContent = h.name[lang]+'卦';
  get('pronunciation').textContent = h.name.pinyin;
  get('fullName').textContent = longName(h,lang);
  const trigram = key => trigrams.get(key).name[lang];
  get('pair').textContent = trigram(h.trigrams.upper)+'上 · '+trigram(h.trigrams.lower)+'下';
  get('diagram').replaceChildren();
  h.lines.forEach((line,i)=>{
    const bits = h.binary.split('');
    const button = document.createElement('button');
    if (bits[i]==='0') button.className='broken';
    bits[i] = bits[i]==='0'?'1':'0';
    const target = byBits.get(bits.join(''));
    button.title = line.label[lang]+'变为'+target.name[lang]+'卦';
    button.setAttribute('aria-label',button.title);
    button.onclick = ()=>{
      if(location.hash!=='#gua-'+h.number) history.replaceState(null,'','#gua-'+h.number);
      goToEntry(target.number);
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
  const grid = get('matches');
  const active = grid.querySelector('[aria-current]');
  if (focus && active) grid.scrollTop = active.offsetTop - (grid.clientHeight-active.offsetHeight)/2;
  if(focus) {
    article.focus({preventScroll:true});
    const top=article.getBoundingClientRect().top;
    if(top<0||top>100) article.scrollIntoView({block:'start'});
  }
}

// Wengua encodes the first (bottom) line at binary[0].
const pattern = Array(6).fill('');
const picker = get('linePicker');
const levels = ['初爻','二爻','三爻','四爻','五爻','上爻'];
for (let i = 5; i >= 0; i--) {
  const row = document.createElement('div');
  row.setAttribute('role','group');
  row.setAttribute('aria-label', levels[i]);
  row.append(levels[i]);
  for (const [bit, label] of [['1','阳'],['0','阴'],['','不限']]) {
    const button = document.createElement('button');
    button.value = bit;
    button.textContent = label;
    button.setAttribute('aria-label', levels[i] + label);
    button.onclick = () => {
      pattern[i] = bit;
      form.oninput();
    };
    row.append(button);
  }
  picker.append(row);
}

function syncPicker(matches) {
  const n = pattern.filter(Boolean).length;
  get('known').textContent = n ? '已选 ' + n + ' / 6' : '可只选一爻';
  get('clearLines').disabled = !n;
  const read = get('readMatch');
  read.disabled = !matches.length;
  read.textContent = matches.length ? '读' + matches[0].name[lang] + '卦原文 ↓' : '暂无匹配';
  for (const [j,row] of Array.from(picker.children).entries()) {
    for (const button of row.children) {
      button.setAttribute('aria-pressed', String(button.value === pattern[5-j]));
    }
  }
}
get('clearLines').onclick = () => {
  pattern.fill('');
  form.oninput();
};
get('readMatch').onclick = () => {
  if (results.length) get('matches').firstElementChild.click();
};

function filterBook(preferred) {
  const q = get('q').value.trim();
  const sound = pinyinKey(q);
  const family = families.get(get('palace').value);
  const matches = (family || book.hexagrams).filter(h=>
    pattern.every((bit,i)=>!bit || h.binary[i]===bit) &&
    ['upper','lower'].every(id=>!get(id).value || get(id).value===h.trigrams[id]) &&
    (!q || (/^\d+$/.test(q) ? h.number===Number(q) : sounds.get(h).includes(sound) ||
      index.get(h).some(t=>t.zh_hans.includes(q)||t.zh_hant.includes(q)))));
  // A short name can occur in many verses. Keep exact titles ahead of those hits.
  if(q && !family){
    const rank = h => [h.name.zh_hans,h.name.zh_hant,longName(h,'zh_hans'),longName(h,'zh_hant')].includes(q) ? 0 : 1;
    matches.sort((a,b)=>rank(a)-rank(b));
  }
  results = matches;
  syncPicker(matches);
  get('count').textContent = matches.length ? '共 '+matches.length+(family?' 卦 · 按宫序排列':' 卦 · 选一卦读原文') : '没有匹配的卦，请放宽筛选条件或重置。';
  get('matches').replaceChildren();
  for(const h of matches){
    const a = document.createElement('a');
    a.href = '#gua-'+h.number;
    const n = document.createElement('small');
    n.textContent = String(h.number).padStart(2,'0');
    const name = document.createElement('span');
    name.textContent=h.name[lang];
    a.append(n,name);
    a.setAttribute('aria-label', a.textContent+' · '+longName(h,lang)+' '+h.name.pinyin);
    a.onclick = e=>{
      if(a.hash===location.hash){e.preventDefault();readEntry(h,true)}
    };
    get('matches').append(a);
  }
  article.hidden = !matches.length;
  document.querySelector('.not-found').hidden=!!matches.length;
  get('share').disabled=!matches.length;
  if(!matches.length) return;
  const h = matches.includes(preferred)?preferred:matches[0];
  if(q && !index.get(h).some(t=>t[lang].includes(q)) && index.get(h).some(t=>t.zh_hant.includes(q)||t.zh_hans.includes(q))) toggleScript();
  readEntry(h);
}

function step(delta){
  const target = results[results.indexOf(current)+delta];
  if (!target) return;
  if (location.hash !== '#gua-'+current.number) history.replaceState(null,'','#gua-'+current.number);
  goToEntry(target.number);
}
get('previous').onclick = ()=>step(-1);
get('next').onclick = ()=>step(1);

function toggleScript(){
  lang = lang==='zh_hans'?'zh_hant':'zh_hans';
  syncPicker(results);
  get('matches').querySelectorAll('a').forEach((a,i)=>{
    const h=results[i];
    a.querySelector('span').textContent=h.name[lang];
    a.setAttribute('aria-label',a.textContent+' · '+longName(h,lang)+' '+h.name.pinyin);
  });
  get('script').textContent = lang==='zh_hans'?'繁體':'简体';
}
get('script').onclick = ()=>{toggleScript();readEntry(current)};
const form = document.querySelector('form');
get('restart').onclick=()=>{ form.reset(); get('q').focus() };
for(const button of get('lookupTip').querySelectorAll('button')){
  button.onclick=()=>{
    pattern.fill('');
    for(const id of ['upper','lower','palace'])get(id).value='';
    get('q').value=button.textContent;
    form.oninput();
    if(matchMedia('(max-width: 989px)').matches&&!article.hidden)readEntry(current,true);
  };
}
let shareTimer;
get('share').onclick=async()=>{
  if(!current||article.hidden)return;
  const link = location.origin+location.pathname+'#gua-'+current.number;
  clearTimeout(shareTimer);
  try{
    await navigator.clipboard.writeText(link);
    get('share').textContent='链接已复制';
    shareTimer=setTimeout(()=>get('share').textContent='复制本卦链接',1900);
  }catch{
    window.prompt('复制本卦链接',link);
  }
};
form.oninput = event=>{
  if (event?.isComposing) return;
  if(location.hash) history.replaceState(null,'',location.pathname);
  filterBook();
};
get('q').oncompositionend = ()=>form.oninput();
form.onreset = ()=>{
  get('wenyan').open = false;
  pattern.fill('');
  setTimeout(()=>form.oninput(),0);
};
form.onsubmit = e=>{
  e.preventDefault();
  if(!article.hidden) readEntry(current,true);
};
function navigate(){
  const h = book.hexagrams.find(x=>location.hash==='#gua-'+x.number);
  if(!h) return;
  if(!get('matches').querySelector('a[href="'+location.hash+'"]')){
    get('q').value=get('upper').value=get('lower').value=get('palace').value='';
    pattern.fill('');
    filterBook(h);
  }
  readEntry(h,true);
}
get('lineage').ontoggle=()=>{if(current && get('lineage').open) showFamily(current)};
window.addEventListener('hashchange',navigate);
filterBook();
navigate();

// A round snapshots the filter and script so browsing doesn't change a question.
function shuffled(items) {
  const copy = items.slice();
  for (let i=copy.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}

function study(mode) {
  const verse = mode==='verse', sound = mode==='sound';
  const script = lang;
  const label = get('stepLabel'), prompt = get('prompt'), answers = get('answers');
  const verdict = get('verdict'), next = get('continueStudy');
  get('round').hidden = false;
  if (!results.length) {
    label.textContent = '当前没有匹配的卦，请先放宽筛选条件。';
    prompt.replaceChildren();
    answers.replaceChildren();
    verdict.replaceChildren();
    next.hidden = true;
    return;
  }
  const name = h => h.name[script];
  const masked = (h,line) => line.text[script].replaceAll(name(h),'□');
  const counts = new Map();
  if (verse) {
    for (const h of book.hexagrams) for (const line of h.lines) {
      const clue = masked(h,line);
      counts.set(clue,(counts.get(clue)||0)+1);
    }
  }
  const pool = results.length >= 4 ? results : book.hexagrams;
  let questions = shuffled(results).slice(0,5).map(h => {
    const line = verse && shuffled(h.lines).find(l => {
      const clue = masked(h,l);
      return clue.length > 6 && counts.get(clue) === 1;
    });
    return {h,line};
  });
  let index=0, missed=[];
  function show() {
    const {h,line} = questions[index];
    const tri = key => trigrams.get(key).name[script];
    const pair = tri(h.trigrams.upper)+'上 · '+tri(h.trigrams.lower)+'下';
    label.textContent = (sound?'看拼音':verse?'读爻辞':'看卦象')+' · '+(index+1)+' / '+questions.length+'　这是哪一卦？';
    prompt.replaceChildren();
    answers.replaceChildren();
    verdict.replaceChildren();
    next.hidden = true;
    if (sound) {
      const pronunciation = document.createElement('strong');
      pronunciation.lang = 'zh-Latn';
      pronunciation.textContent = h.name.pinyin;
      prompt.append(pronunciation);
      if (book.hexagrams.some(other=>other!==h && other.name.pinyin===h.name.pinyin)) {
        const clue = document.createElement('small');
        clue.textContent = '同音提示 · '+pair;
        prompt.append(clue);
      }
    } else if (line) {
      prompt.textContent = line.label[script]+'　'+masked(h,line);
    } else {
      const bars = document.createElement('div');
      bars.className = 'quizBars';
      bars.setAttribute('role','img');
      bars.setAttribute('aria-label','从初爻到上爻：'+Array.from(h.binary,b=>b==='1'?'阳':'阴').join('、'));
      for (const bit of h.binary) {
        const bar = document.createElement('i');
        if (bit==='0') bar.className='yin';
        bars.append(bar);
      }
      prompt.append(bars);
    }
    const others = shuffled(pool.filter(item=>item!==h)).slice(0,3);
    for (const option of shuffled([h,...others])) {
      const button = document.createElement('button');
      button.textContent = name(option)+'卦';
      if (option===h) button.className = 'solution';
      button.onclick = () => {
        for (const b of answers.children) b.disabled = true;
        if (option!==h) {
          missed.push(questions[index]);
          button.className='wrong';
        }
        const heading = document.createElement('strong');
        heading.textContent = (option===h?'答对了':'再看一看')+' · 第'+h.number+'卦 '+name(h)+' · '+pair;
        if (sound) heading.append(' · '+longName(h,script));
        const text = document.createElement('p');
        text.textContent = line ? line.label[script]+'　'+line.text[script] : '卦辞　'+h.judgment[script];
        if (++index===questions.length) {
          text.append('　答对 '+(index-missed.length)+' / '+index+' 题。');
        }
        verdict.append(heading,text);
        next.textContent = index < questions.length ? '下一题' : missed.length ? '重练错题' : '再来一轮';
        next.hidden = false;
        next.focus({preventScroll:true});
      };
      answers.append(button);
    }
    label.focus({preventScroll:true});
  }
  next.onclick = () => {
    if (index===questions.length) {
      if (!missed.length) return study(mode);
      questions=missed;
      missed=[];
      index=0;
    }
    show();
  };
  show();
}
get('byShape').onclick = () => study('shape');
get('byVerse').onclick = () => study('verse');

get('bySound').onclick = () => study('sound');
