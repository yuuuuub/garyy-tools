import { nuclear, relatingBits } from './derive.js';

const form = document.querySelector('form');
const byId = id => document.getElementById(id);
const reading = byId('reading');
const status = byId('status');
const order = ['qian','dui','li','zhen','xun','kan','gen','kun'];
const elements = {qian:'金', dui:'金', li:'火', zhen:'木', xun:'木', kan:'水', gen:'土', kun:'土'};
const hexagrams = new Map();
const trigrams = new Map();
let summary = '';

function clearReading() {
  summary = '';
  reading.hidden = true;
  byId('feedback').textContent = '';
  if (hexagrams.size === 64) status.textContent = timed && loadingCalendar ? '正在加载历法…' : '';
}

function describe(trigram) {
  return trigram.name.zh_hans + elements[trigram.key];
}

function addFigure(title, hexagram, moving) {
  const figure = document.createElement('figure');
  const caption = document.createElement('figcaption');
  caption.textContent = title;
  figure.append(caption);
  for (let position = 6; position >= 1; position--) {
    const bar = document.createElement('i');
    bar.classList.toggle('active', moving === position);
    bar.classList.toggle('yin', hexagram.binary[position - 1] === '0');
    figure.append(bar);
  }
  const name = document.createElement('strong');
  name.textContent = hexagram.name.zh_hans;
  const upper = trigrams.get(hexagram.trigrams.upper);
  const lower = trigrams.get(hexagram.trigrams.lower);
  figure.append(name, upper.name.zh_hans + '上' + lower.name.zh_hans + '下');
  byId('figures').append(figure);

  const details = document.createElement('details');
  const heading = document.createElement('summary');
  heading.textContent = title + ' · 第' + hexagram.number + '卦 ' + name.textContent;
  const verse = document.createElement('p');
  verse.textContent = '卦辞　' + hexagram.judgment.zh_hans;
  const image = document.createElement('p');
  image.textContent = '象曰　' + hexagram.image.zh_hans;
  const link = document.createElement('a');
  link.href = '../zhouyi/#gua-' + hexagram.number;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = '在卦典中读' + name.textContent + '卦全文 ↗';
  details.append(heading, verse, image, link);
  byId('texts').append(details);
}

const date = byId('date');
const hour = byId('hour');
const branches = Array.from('子丑寅卯辰巳午未申酉戌亥');
const pad = n => String(n).padStart(2, '0');
let timed = false;
hour.add(new Option('请选择时辰', ''));
branches.forEach((name, i) => {
  const range = pad((2*i+23)%24) + ':00–' + pad(2*i) + ':59';
  hour.add(new Option(name + '时 ' + range, i+1));
});

// TaiBu Core classifier_pair, 4b2a51a (MIT, see TAIBU-LICENSE.txt).
const cueGroups = {
  方位:'西北乾 北坎 东北艮 西兑 东震 西南坤 南离 东南巽',
  天气:'晴离 雨坎 风巽 雷震 云乾',
  动物:'马乾 羊兑 雉离 龙震 鸡巽 猪坎 狗艮 牛坤 鱼坎 龟离 蟹离 鼠艮',
  器物与草木:'镜乾 刀兑 文书离 竹震 百草巽 蒺藜坎 门艮 书坤 车震 绳巽 乐器震 布坤',
  颜色:'红离 黑坎 白兑 青震 绿巽 黄坤',
  形状:'圆乾 方坤'
};
const cueMap = new Map();
const sky = byId('sky'), earth = byId('earth'), sceneHour = byId('sceneHour');
let scenes = false;
sky.add(new Option('先见', ''));
for (const [label, items] of Object.entries(cueGroups)) {
  const group = document.createElement('optgroup');
  group.label = label;
  for (const item of items.split(' ')) {
    const name = item.slice(0,-1);
    cueMap.set(name, '乾兑离震巽坎艮坤'.indexOf(item.slice(-1)) + 1);
    group.append(new Option(name, name));
  }
  sky.append(group);
}
earth.append(...Array.from(sky.children, node => node.cloneNode(true)));
earth.options[0].textContent = '后见';
sceneHour.append(...Array.from(hour.options, node => node.cloneNode(true)));
// TaiBu Core direction cues. Lay out north at the top without device sensors.
const compass = byId('compass');
let destination = sky;
function assignTo(field) {
  destination = field;
  byId('assignSky').setAttribute('aria-pressed', field === sky);
  byId('assignEarth').setAttribute('aria-pressed', field === earth);
  for (const button of compass.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', button.value === field.value);
    const marks = (button.value === sky.value ? '上' : '') + (button.value === earth.value ? '下' : '');
    button.lastChild.textContent = marks ? marks + '卦' : '';
  }
  byId('dirHint').textContent = '上卦 · ' + (sky.value || '待选') + '　下卦 · ' + (earth.value || '待选');
}
byId('assignSky').onclick = () => assignTo(sky);
byId('assignEarth').onclick = () => assignTo(earth);
for (const item of cueGroups.方位.split(' ')) {
  if (compass.children.length === 4) {
    const center = document.createElement('span');
    center.textContent = '北 ↑';
    compass.append(center);
  }
  const name = item.slice(0,-1);
  const button = document.createElement('button');
  button.type = 'button';
  button.value = name;
  const sign = document.createElement('strong');
  sign.textContent = '☰☱☲☳☴☵☶☷'[cueMap.get(name)-1] + ' ' + item.slice(-1);
  button.append(name,sign,document.createElement('small'));
  button.onclick = () => {
    destination.value = name;
    if (!sky.value || !earth.value) destination = sky.value ? earth : sky;
    previewScenes();
    clearReading();
  };
  compass.append(button);
}
function previewScenes() {
  assignTo(destination);
  for (const field of [sky, earth]) {
    const n = cueMap.get(field.value);
    byId(field.id + 'Sign').textContent = n ? '☰☱☲☳☴☵☶☷'[n-1] + ' 乾兑离震巽坎艮坤'[n] + ' · ' + n : '待选';
  }
  byId('swap').disabled = !sky.value || !earth.value || sky.value === earth.value;
}
sky.onchange = earth.onchange = () => {
  if (!sky.value || !earth.value) destination = sky.value ? earth : sky;
  previewScenes();
};
byId('swap').onclick = () => {
  [sky.value, earth.value] = [earth.value, sky.value];
  previewScenes();
  if (sceneHour.value) form.requestSubmit();
  else clearReading();
};
function sceneNumbers() {
  const first = cueMap.get(sky.value), second = cueMap.get(earth.value);
  const h = Number(sceneHour.value);
  return {first, second, source:'先见' + sky.value + ' · 后见' + earth.value + ' · ' + branches[h-1] + '时',
    steps:'', total:first + second + h};
}

function setNow() {
  const bj = new Date(Date.now() + 8*3600000);
  date.value = bj.toISOString().slice(0,10);
  hour.value = Math.floor((bj.getUTCHours()+1)/2)%12+1;
}

// Only time readings need the lunar calendar. Keep numeric mode usable while it loads.
let loadingCalendar = false;
function syncControls() {
  const disabled = loadingCalendar && timed || hexagrams.size !== 64 || trigrams.size !== 8;
  form.querySelector('.primary').disabled = byId('example').disabled = byId('now').disabled = disabled;
}
function loadCalendar() {
  if (loadingCalendar || typeof Solar !== 'undefined') return;
  loadingCalendar = true;
  const script = document.createElement('script');
  script.src = '/assets/vendor/lunar-1.7.9.js';
  script.onload = script.onerror = () => {
    loadingCalendar = false;
    syncControls();
    if (timed && hexagrams.size === 64) {
      status.textContent = typeof Solar === 'undefined' ? '历法加载失败，请刷新页面或改用双数起卦。' : '';
    }
  };
  document.head.append(script);
}
// Count and sentence_pair adapted from hhszzzz/taibu 4b2a51a (MIT, TAIBU-LICENSE.txt).
// Use explicit line breaks so punctuation in a verse never changes the split.
const verseInput = byId('verseInput');
const split = byId('split');
let written = false;
function wordNumbers() {
  const lines = verseInput.value.trim().split(/\n+/).filter(line => line.trim());
  if (lines.length > 2) return {error:'请保留一行或两行文字。'};
  const parts = lines.map(line => Array.from(line.normalize('NFKC').replace(/[^\p{L}\p{N}\p{Script=Han}]+/gu, '')));
  if (!parts.length || parts.some(part => !part.length)) return {error:'每行请至少输入一个汉字、字母或数字。'};
  const single = parts.length === 1;
  if (single) {
    if (parts[0].length < 2) return {error:'一行起卦至少需要两个字。'};
    parts.push(parts[0].splice(Math.floor(parts[0].length / 2)));
  }
  const first = parts[0].length, second = parts[1].length;
  const source = '字数起卦 · ' + (single ? '单行拆分' : '两行分取') + ' · 共 ' + (first + second) + ' 字';
  return {first, second, parts, source, steps:'上取 ' + first + ' 字，下取 ' + second + ' 字。'};
}

function preview() {
  const data = wordNumbers();
  split.replaceChildren();
  if (data.error) {
    if (verseInput.value) split.textContent = data.error;
    return;
  }
  data.parts.forEach((part, i) => {
    const box = document.createElement('div');
    const title = document.createElement('small');
    title.textContent = (i ? '下卦' : '上卦') + ' · ' + part.length + ' 字';
    box.append(title, part.join(''));
    split.append(box);
  });
}
verseInput.oninput = preview;

// TaiBu Core count_with_time, 4b2a51a (MIT, TAIBU-LICENSE.txt).
const quantity = byId('quantity'), category = byId('category'), countHour = byId('countHour');
countHour.append(...Array.from(hour.options, node => node.cloneNode(true)));
let counting = false;
function countNumbers(h = Number(countHour.value)) {
  const first = Number(quantity.value), total = first+h;
  const sound = category.value === 'sound';
  return {first, second:sound ? total : h, total,
    source:(sound ? '声数' : '物数') + ' · ' + first + (sound ? ' 声' : ' 件') + ' · ' + branches[h-1] + '时',
    steps:'数量 ' + first + ' 加时支数 ' + h + ' 得 ' + total + '。'};
}
function previewCount() {
  const sound = category.value === 'sound';
  byId('example').textContent = sound ? '钟声示例' : '物数示例';
  byId('countRule').textContent = sound ? '听到一声点一次，无需麦克风。声数取上卦，声数加时支数取下卦。' :
    '看到一件点一次，也可直接输入。件数取上卦，时支数取下卦。';
  const n = Number(quantity.value);
  const valid = quantity.validity.valid && n > 0;
  byId('subtract').disabled = !valid;
  byId('tap').disabled = valid && n >= 999999999;
  const hint = byId('countHint');
  if (!valid || !countHour.value) {
    hint.textContent = !valid ? '数量范围 1 至 999999999。' : '请选择时辰。';
    return;
  }
  const {first,second,total} = countNumbers();
  hint.textContent = '上卦取 ' + first + ' · 下卦取 ' + second + ' · 动爻取 ' + total;
}
for (const input of [quantity,category,countHour]) input.oninput = previewCount;
function stepCount(delta) {
  const n = quantity.validity.valid ? Number(quantity.value) : 0;
  quantity.value = String(Math.max(0,n+delta));
  clearReading();
  previewCount();
}
byId('subtract').onclick = () => stepCount(-1);
byId('tap').onclick = () => stepCount(1);

function switchMode(mode) {
  counting = mode === 'counting';
  byId('countFields').hidden = byId('countFields').disabled = !counting;
  scenes = mode === 'cues';
  byId('scenes').hidden = byId('scenes').disabled = !scenes;
  if (scenes) {
    if (!sceneHour.value) sceneHour.value = Math.floor((new Date(Date.now()+8*3600000).getUTCHours()+1)/2)%12+1;
    previewScenes();
  }
  timed = mode === 'calendar';
  written = mode === 'words';
  if (timed) loadCalendar();
  syncControls();
  clearReading();
  for (const button of byId('modes').children) button.setAttribute('aria-pressed', button.id === mode);
  byId('written').hidden = byId('written').disabled = !written;
  byId('numeric').hidden = byId('numeric').disabled = timed || written || scenes || counting;
  byId('timed').hidden = byId('timed').disabled = !timed;
  byId('now').hidden = !timed;
  byId('example').textContent = timed ? '观梅占示例' : written ? '诗句示例' : scenes ? '雨竹示例' : third.value ? '三数示例' : '双数示例';
  if (counting) {
    if (!countHour.value) countHour.value = Math.floor((new Date(Date.now()+8*3600000).getUTCHours()+1)/2)%12+1;
    previewCount();
  }
  if (timed && !date.value && !hour.value) setNow();
}

for (const button of byId('modes').children) {
  button.onclick = () => {
    if (button.getAttribute('aria-pressed') !== 'true') switchMode(button.id);
  };
}
byId('now').onclick = () => {
  setNow();
  form.requestSubmit();
};

function timeNumbers() {
  const [y,m,d] = date.value.split('-').map(Number);
  const lunar = Solar.fromYmd(y,m,d).getLunar();
  const year = lunar.getYearZhiIndex()+1;
  const month = Math.abs(lunar.getMonth());
  const day = lunar.getDay();
  const h = Number(hour.value);
  const first = year+month+day;
  const source = date.value + ' · 农历' + lunar.toString() + ' · ' + branches[h-1] + '时';
  const steps = '年支' + lunar.getYearZhi() + '取 ' + year + '，月取 ' + month + '，日取 ' + day +
    '，合计 ' + first + '。再加时支数 ' + h + '，得 ' + (first+h) + '。';
  return {first, second:first+h, source, steps};
}

function derive(first, second, total) {
  const upper = trigrams.get(order[(first - 1) % 8]);
  const lower = trigrams.get(order[(second - 1) % 8]);
  const moving = (total - 1) % 6 + 1;
  const bits = lower.binary + upper.binary;
  const values = Array.from(bits, (bit, index) => {
    const changing = index + 1 === moving;
    return bit === '1' ? (changing ? 9 : 7) : (changing ? 6 : 8);
  });
  return {upper, lower, moving, original:hexagrams.get(bits),
    inner:hexagrams.get(nuclear(bits)), changed:hexagrams.get(relatingBits(values))};
}

function compareHours(first) {
  const grid = byId('hours');
  if (!grid.children.length) {
    branches.forEach((name, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.append(name + '时', document.createElement('strong'), document.createElement('small'));
      button.onclick = () => {
        (counting ? countHour : hour).value = i+1;
        if (counting) previewCount();
        form.requestSubmit();
      };
      grid.append(button);
    });
  }
  Array.from(grid.children).forEach((button,i) => {
    const sum = first+i+1;
    const {original, changed, moving} = derive(first,counting ? countNumbers(i+1).second : sum,sum);
    button.querySelector('strong').textContent = original.name.zh_hans + ' → ' + changed.name.zh_hans;
    button.querySelector('small').textContent = original.lines[moving-1].label.zh_hans + '动';
    button.setAttribute('aria-pressed', Number(counting ? countHour.value : hour.value) === i+1);
  });
}

const third = byId('third');
third.oninput = () => { byId('example').textContent = third.value ? '三数示例' : '双数示例'; };
function compareChanges(first, second, moving) {
  const grid = byId('variants');
  grid.replaceChildren();
  for (let i=1; i<=6; i++) {
    const {original, changed} = derive(first,second,i);
    const link = document.createElement('a');
    link.href = '../zhouyi/#gua-' + changed.number;
    link.target = '_blank';
    link.rel = 'noopener';
    const name = document.createElement('strong');
    name.textContent = changed.name.zh_hans + '卦';
    link.append(original.lines[i-1].label.zh_hans + '动', name);
    if (i === moving) link.setAttribute('aria-current','true');
    grid.append(link);
  }
}

// TaiBu Core 4b2a51a: getRelation, seasonal states and stage selection (MIT).
const season = byId('season');
const phases = '木火土金水';
const monthElements = '水土木木土火火土金金土水';
branches.forEach((branch,i) => season.add(new Option(branch+'月 · '+monthElements[i]+'旺',branch)));
const distance = (from,to) => (phases.indexOf(to)-phases.indexOf(from)+5)%5;
function prepareStages(body,use,inner,changed,moving) {
  const panel = byId('interactions');
  const bodySide = moving<=3 ? 'upper' : 'lower';
  const useSide = moving<=3 ? 'lower' : 'upper';
  const side = key => key==='upper' ? '上' : '下';
  const at = (hex,key) => trigrams.get(hex.trigrams[key]);
  const stages = [
    ['用卦',use], ['体互',at(inner,bodySide)],
    ['用互',at(inner,useSide)], ['变卦',at(changed,useSide)]
  ];
  const base = elements[body.key];
  function draw() {
    if (!panel.open) return;
    const dominant = monthElements[branches.indexOf(season.value)];
    const state = element => dominant ? '旺相死囚休'[distance(dominant,element)] : '';
    byId('bodySide').textContent = '动爻在'+side(useSide)+'卦，取'+side(bodySide)+'卦'+describe(body)+'为体。下表均与体卦对照。';
    const table = byId('stageTable');
    table.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = '体卦 · '+describe(body)+(dominant ? '　'+season.value+'月为'+state(base) : '');
    table.append(title);
    for (const [name,trigram] of stages) {
      const element = elements[trigram.key];
      const other = name === '用卦' ? '用' : name === '变卦' ? '变' : name;
      const rel = ['比和','体生'+other,'体克'+other,other+'克体',other+'生体'][distance(base,element)];
      const row = document.createElement('div');
      for (const text of [name,describe(trigram),rel,state(element)]) {
        const cell = document.createElement('span');
        cell.textContent = text;
        row.append(cell);
      }
      table.append(row);
    }
  }
  panel.ontoggle = season.onchange = draw;
  draw();
}

function calculate(event) {
  event.preventDefault();
  clearReading();
  if (timed && typeof Solar === 'undefined') {
    status.textContent = '历法加载失败，请刷新页面或改用双数起卦。';
    return;
  }
  const words = written && wordNumbers();
  if (written && words.error) {
    status.textContent = words.error;
    verseInput.focus();
    return;
  }
  const {first,second,source,steps,total:cueTotal} = counting ? countNumbers() : scenes ? sceneNumbers() : timed ? timeNumbers() : written ? words : {
    first:Number(form.elements.upper.value), second:Number(form.elements.lower.value), source:'', steps:''
  };
  if (!first || !second) {
    status.textContent = counting ? '数量须大于零。' : '请输入两个大于零的整数。';
    return;
  }
  // TaiBu Core number_triplet (MIT): only the third value sets the changing line.
  const numeric = !timed && !written && !scenes && !counting;
  const triplet = numeric && third.value !== '';
  if (triplet && !Number(third.value)) {
    status.textContent = '动爻数须大于零，或留空使用双数法。';
    third.focus();
    return;
  }
  const total = scenes || counting ? cueTotal : timed ? second : triplet ? Number(third.value) : first + second;
  const {upper,lower,moving,original,inner,changed} = derive(first,second,total);
  byId('alternates').hidden = !numeric;
  if (numeric) compareChanges(first,second,moving);
  byId('source').hidden = !source;
  byId('compare').hidden = !timed && !counting;
  byId('compare').querySelector('.note').textContent = (counting ? '保持数量不变。' : '同一农历日，上卦不变。') + '点选时辰，对照本卦、变卦和动爻。箭头从本卦指向变卦。';
  byId('source').textContent = source;
  if (timed || counting) compareHours(first);
  const line = original.lines.find(item => item.position === moving);
  const [body, use] = moving <= 3 ? [upper, lower] : [lower, upper];
  byId('figures').replaceChildren();
  byId('texts').replaceChildren();
  addFigure('本卦', original, moving);
  addFigure('互卦', inner);
  addFigure('变卦', changed);
  byId('math').textContent = steps + first + ' 取' + upper.name.zh_hans + '，' + second + ' 取' + lower.name.zh_hans +
    '。' + (scenes ? '加时支数 ' + sceneHour.value + '，合计 ' : timed || counting ? '动爻取数 ' : triplet ? '三数法取第三数 ' : '两数和为 ') + total + '，自下而上第 ' + moving + ' 爻动。';
  prepareStages(body,use,inner,changed,moving);
  byId('relation').textContent = '体卦 · ' + describe(body) + '　用卦 · ' + describe(use);
  byId('moving').textContent = original.name.zh_hans + '卦 · ' + line.label.zh_hans;
  byId('verse').textContent = line.text.zh_hans;
  byId('image').textContent = '小象　' + line.xiao_xiang.zh_hans;
  summary = [source,byId('math').textContent,'本卦 ' + original.name.zh_hans + ' · 互卦 ' + inner.name.zh_hans +
    ' · 变卦 ' + changed.name.zh_hans, byId('relation').textContent, byId('moving').textContent,
    line.text.zh_hans, '经文来源 https://github.com/spikinglabs/wengua · CC BY-SA 4.0'].filter(Boolean).join('\n');
  reading.hidden = false;
  status.textContent = (timed ? branches[Number(hour.value)-1] + '时 · ' : '') +
    original.name.zh_hans + '之' + changed.name.zh_hans + ' · ' + line.label.zh_hans + '动';
}

form.onsubmit = calculate;
form.oninput = clearReading;
form.onreset = () => {
  destination = sky;
  season.value = '';
  setTimeout(() => { previewScenes(); if (counting) previewCount(); }, 0);
  if (!timed && !written && !scenes && !counting) byId('example').textContent = '双数示例';
  clearReading();
  split.replaceChildren();
};
byId('example').onclick = () => {
  if (counting) {
    quantity.value = '5';
    countHour.value = '7';
    previewCount();
  } else if (scenes) {
    sky.value = '雨';
    earth.value = '竹';
    sceneHour.value = '3';
    previewScenes();
  } else if (written) {
    verseInput.value = '大江东去，\n浪淘尽。';
    preview();
  } else if (timed) {
    date.value = '2025-01-16';
    hour.value = '9';
  } else {
    if (third.value) third.value = '12';
    form.elements.upper.value = 3;
    form.elements.lower.value = 8;
  }
  form.requestSubmit();
};
byId('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(summary);
    byId('feedback').textContent = '已复制';
  } catch {
    byId('feedback').textContent = summary;
  }
};

try {
  const response = await fetch('../six-coins/iching.json');
  const data = await response.json();
  for (const item of data.hexagrams) hexagrams.set(item.binary, item);
  for (const item of data.trigrams) trigrams.set(item.key, item);
  if (hexagrams.size !== 64 || trigrams.size !== 8) throw Error('Incomplete data');
  syncControls();
  clearReading();
} catch {
  status.textContent = '卦辞加载失败，请刷新页面重试。';
}
