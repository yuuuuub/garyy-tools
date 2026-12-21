'use strict';

const cast = document.querySelector('#cast');
const finish = document.querySelector('#finish');
const manual = document.querySelectorAll('#manual button');
const progress = document.querySelector('#progress');
const reading = document.querySelector('#reading');
const lines = document.querySelector('#lines');
const coins = document.querySelectorAll('.coins span');
const names = ['老阴', '少阳', '少阴', '老阳'];
const positions = ['初爻','二爻','三爻','四爻','五爻','上爻'];
const values = [];
const historyFaces = [];
const undo = document.querySelector('#undo');
const hexagrams = new Map();

function displayText(tag, text, parent = reading) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

// Adapted from Wengua js/src/selection.ts (MIT, ../plum-oracle/LICENSE.txt).
// The source stores the first (bottom) line at index zero.
function selectPassages(base, target) {
  const moving = [], still = [];
  for (let i=0; i<6; i++) {
    (base.binary[i] === target.binary[i] ? still : moving).push(i);
  }
  const pick = (hex, line, role='主读') => ({
    role, name:hex.name.zh_hans, label:line ? line.label.zh_hans : '卦辞',
    text:line ? line.text.zh_hans : hex.judgment.zh_hans
  });
  const count = moving.length;
  const rules = [
    '六爻皆静，读本卦卦辞。',
    '一爻变，读本卦这一动爻的爻辞。',
    '两爻变，读本卦两条动爻的爻辞，以位置较高的一爻为主。',
    '三爻变，对读两卦卦辞。本卦为贞，之卦为悔。',
    '四爻变，读之卦两条未变爻的爻辞，以位置较低的一爻为主。',
    '五爻变，读之卦唯一未变爻的爻辞。',
    base.use_line ? '六爻皆变，乾卦读用九，坤卦读用六。' : '六爻皆变，本卦非乾坤，读之卦卦辞。'
  ];
  let texts;
  if (!count) texts = [pick(base)];
  else if (count<=2) texts = moving.slice().reverse().map((i,j)=>pick(base,base.lines[i],j?'辅读':'主读'));
  else if (count===3) texts = [pick(base,null,'贞'),pick(target,null,'悔')];
  else if (count<6) texts = still.map((i,j)=>pick(target,target.lines[i],j?'辅读':'主读'));
  else texts = [base.use_line ? pick(base,base.use_line) : pick(target)];
  return {count,rule:rules[count],texts};
}

function showPassages(base,target) {
  const {count,rule,texts} = selectPassages(base,target);
  const panel = displayText('details','');
  panel.id = 'passageGuide';
  const summary = displayText('summary','朱熹取辞 · '+(count ? count+' 爻动' : '静卦'),panel);
  displayText('small',texts.map(t=>t.name+'卦'+t.label).join('、'),summary);
  displayText('p',rule,panel);
  for (const item of texts) {
    const block = displayText('section','',panel);
    displayText('strong',item.role+' · '+item.name+'卦'+item.label,block);
    displayText('p',item.text,block);
  }
  displayText('p','据《易学启蒙·考变占》的通行取辞法选读。不同流派取法有别，可与下方完整卦例对照。',panel).className='note';
}

function showReading() {
  const original = hexagrams.get(values.map(value => value % 2).join(''));
  const changed = hexagrams.get(values.map(value => Number(value === 6 || value === 7)).join(''));
  reading.replaceChildren();
  reading.hidden = false;
  showPassages(original,changed);
  displayText('h2', '本卦 · 第' + original.number + '卦 ' + original.name.zh_hans);
  displayText('p', '卦辞　' + original.judgment.zh_hans);
  displayText('p', '象曰　' + original.image.zh_hans);
  if (original === changed) {
    displayText('h3', '六爻皆静');
  } else {
    displayText('h3', '动爻');
    original.lines.forEach(line => {
      const value = values[line.position - 1];
      if (value === 6 || value === 9) {
        displayText('p', line.label.zh_hans + '　' + line.text.zh_hans);
      }
    });
    displayText('h3', '之卦 · 第' + changed.number + '卦 ' + changed.name.zh_hans);
    displayText('p', changed.judgment.zh_hans);
  }
  if (original.use_line && values.every(v => v === 6 || v === 9)) {
    const extra = original.use_line;
    displayText('p', original.name.zh_hans + '卦' + extra.label.zh_hans + '　' + extra.text.zh_hans);
  }
  const links = displayText('p', '卦典 · ');
  for (const h of new Set([original, changed])) {
    const link = displayText('a', h.name.zh_hans + '卦 ↗', links);
    link.href = '/tools/zhouyi/#gua-' + h.number;
    link.target = '_blank';
    link.rel = 'noopener';
    links.append('　');
  }
  if (typeof Najia !== 'undefined') showNajia(original, changed);
  else displayText('p', '纳甲表加载失败，请刷新重试。');
  const details = document.createElement('details');
  displayText('summary', '展开本卦爻辞', details);
  for (const line of original.lines) {
    displayText('p', line.label.zh_hans + '　' + line.text.zh_hans, details);
  }
  reading.append(details);
}

function refresh() {
  const complete = values.length === 6;
  reset.disabled = undo.disabled = !values.length;
  Array.from(document.querySelector('#steps').children).forEach((step,i) => {
    step.className = i >= values.length ? '' : [6,9].includes(values[i]) ? 'changing' : 'done';
  });
  if (!complete) {
    reading.hidden = true;
    reading.replaceChildren();
  }
  for (const button of [cast, finish, ...manual]) button.disabled = complete;
  finish.textContent = values.length ? '掷完余爻' : '一次成卦';
  progress.textContent = complete ? '六爻已成，向下查看卦辞。' : '下一次记录' + positions[values.length] + ' · 已得 ' + values.length + ' 爻';
  if (complete) showReading();
}

function record(value, faces) {
  if (values.length >= 6) return;
  coins.forEach((coin, index) => coin.textContent = faces ? faces[index] : '·');
  const row = document.createElement('div');
  row.className = value === 6 || value === 9 ? 'line moving' : 'line';
  displayText('span', positions[values.length], row);
  displayText('i', '', row).className = value % 2 ? 'yang' : 'yin';
  displayText('span', value + ' · ' + names[value - 6], row);
  lines.append(row);
  values.push(value);
  historyFaces.push(faces);
}

function toss() {
  const bits = crypto.getRandomValues(new Uint8Array(3)).map(byte => byte & 1);
  record(6 + bits[0] + bits[1] + bits[2], Array.from(bits, bit => bit ? '正' : '反'));
}

cast.onclick = () => { toss(); refresh(); };
finish.onclick = () => {
  while (values.length < 6) toss();
  refresh();
};
for (const button of manual) button.onclick = () => { record(Number(button.value)); refresh(); };
const reset = document.querySelector('#reset');
reset.disabled = true;
undo.onclick = () => {
  if (!values.length) return;
  values.pop();
  historyFaces.pop();
  const faces = historyFaces[historyFaces.length - 1];
  coins.forEach((coin,i) => coin.textContent = faces ? faces[i] : values.length ? '·' : '易');
  lines.lastElementChild.remove();
  refresh();
};
reset.onclick = () => {
  readingDate = readingTime = "";
  clearRecords();
  refresh();
};
function clearRecords() {
  historyFaces.length = 0;
  values.length = 0;
  coins.forEach(coin => coin.textContent = '易');
  lines.replaceChildren();
  reading.hidden = true;
}

// Invert Wengua primaryBits and relatingBits (MIT). Values start at the bottom line.
function recoverLines(from, to) {
  const codes = {'00':8, '01':6, '10':9, '11':7};
  return Array.from(from, (bit,i) => codes[bit + to[i]]);
}

const recast = document.querySelector('#recast');
const originalPick = document.querySelector('#originalPick');
const changedPick = document.querySelector('#changedPick');
const exchange = document.querySelector('#exchange');
function previewCast() {
  const from = originalPick.value, to = changedPick.value;
  const codes = recoverLines(from,to);
  const preview = document.querySelector('#recastLines');
  preview.replaceChildren();
  exchange.disabled = from === to;
  const moving = [];
  codes.forEach((code,i) => {
    const row = displayText('div','',preview);
    displayText('span',positions[i],row);
    for (const bit of [from[i],to[i]]) {
      const bar = displayText('i','',row);
      bar.className = bit === '0' ? 'split' : 'solid';
      bar.setAttribute('aria-label',bit === '0' ? '阴' : '阳');
    }
    displayText('b',code+' '+names[code-6],row);
    if (from[i] !== to[i]) {
      row.className = 'changedLine';
      moving.push(positions[i]);
    }
  });
  const labels = displayText("div","",preview);
  labels.className = "recastLabels";
  for (const text of ["爻位","本卦","之卦","点数"]) displayText("span", text, labels);
  document.querySelector('#recastSum').textContent = '初至上 · ' + codes.join(' ') +
    '　' + (moving.length ? moving.join('、')+'动' : '六爻皆静');
}
function initRecast() {
  for (const h of hexagrams.values()) {
    const text = h.number+' · '+h.name.zh_hans;
    originalPick.add(new Option(text,h.binary,false,h.number===3));
    changedPick.add(new Option(text,h.binary,false,h.number===8));
  }
  previewCast();
}
recast.ontoggle = () => {
  if (recast.open && !originalPick.length) initRecast();
};
originalPick.onchange = changedPick.onchange = previewCast;
exchange.onclick = () => {
  [originalPick.value,changedPick.value] = [changedPick.value,originalPick.value];
  previewCast();
};
document.querySelector('#applyCast').onclick = () => {
  clearRecords();
  for (const value of recoverLines(originalPick.value,changedPick.value)) record(value);
  refresh();
  recast.open = false;
  recast.querySelector('summary').focus({preventScroll:true});
  progress.scrollIntoView({block:'start'});
};

fetch('iching.json').then(response => response.json()).then(data => {
  for (const hexagram of data.hexagrams) hexagrams.set(hexagram.binary, hexagram);
  if (hexagrams.size !== 64) throw Error('Incomplete text');
  recast.hidden = false;
  refresh();
}).catch(() => {
  progress.textContent = '经文加载失败，请刷新重试。';
});

// Six spirits adapted from hhszzzz/taibu 4b2a51a, core/liuyao (MIT, TAIBU-LICENSE.txt).
const spirits = ['青龙','朱雀','勾陈','螣蛇','白虎','玄武'];
const starts = {甲:0,乙:0,丙:1,丁:1,戊:2,己:3,庚:4,辛:4,壬:5,癸:5};
const beijingNow = () => new Date(Date.now() + 8 * 3600000).toISOString();
let readingDate = '', readingTime = '';
const branchOrder = '子丑寅卯辰巳午未申酉戌亥';
function dayInfo(date, time) {
  const lunar = Solar.fromYmdHms(...date.split('-').map(Number), ...time.split(':').slice(0,2).map(Number), 0).getLunar();
  const pillar = lunar.getDayInGanZhi();
  const month = lunar.getMonthInGanZhiExact();
  // dsh-liuyao 0.2.2 engine/najia.js: isMonthBroken = isClash(zhi, monthBranch).
  const broken = branchOrder[(branchOrder.indexOf(month[1]) + 6) % 12];
  return {pillar, month, broken, xun:lunar.getDayXun(), empty:lunar.getDayXunKong(), start:starts[pillar[0]]};
}

// Adapted from dsh-liuyao 0.2.2, engine/tables.js and chart.js buildFlags (MIT).
function branchPairs(stems) {
  const pairs = stems.slice(0, 3).map((stem, i) => {
    const a = stem[1], b = stems[i + 3][1];
    const matches = set => set.includes(a + b) || set.includes(b + a);
    const relation = matches(['子丑','寅亥','卯戌','辰酉','巳申','午未']) ? '相合' :
      matches(['子午','丑未','寅申','卯酉','辰戌','巳亥']) ? '相冲' : '—';
    return {branches:a + b, relation};
  });
  const kind = pairs.every(p => p.relation === '相合') ? '六合卦' :
    pairs.every(p => p.relation === '相冲') ? '六冲卦' : '其他卦';
  return {pairs, kind};
}

function showPairs(original, changed, base, target, parent) {
  const columns = [{title:'本卦 · ' + original.name.zh_hans, ...branchPairs(base)}];
  if (original !== changed) columns.push({title:'之卦 · ' + changed.name.zh_hans, ...branchPairs(target)});
  const panel = displayText('details', '', parent);
  panel.id = 'pairGuide';
  displayText('summary', '合冲对照 · ' + columns.map(c => c.kind).join(' → '), panel);
  const table = displayText('table', '', panel);
  table.setAttribute('aria-label', '内外卦对应爻的地支关系');
  const head = table.createTHead().insertRow();
  for (const title of ['爻位', ...columns.map(c => c.title)]) {
    displayText('th', title, head).scope = 'col';
  }
  const body = table.createTBody();
  for (const [i, label] of ['初与四','二与五','三与上'].entries()) {
    const row = body.insertRow();
    displayText('th', label, row).scope = 'row';
    for (const column of columns) {
      const {branches, relation} = column.pairs[i];
      const cell = displayText('td', branches + ' ', row);
      displayText('span', relation, cell).className = relation === '相冲' ? 'clash' : '';
    }
  }
  displayText('p', '下卦与上卦逐爻配对。三对地支都相合为六合卦，都相冲为六冲卦。“—”表示这对地支不合也不冲。' +
    (columns.length === 2 ? '之卦按变化后的上下卦重新纳甲，静爻的地支也可能改变。' : '六爻皆静，只列本卦。'), panel);
}

// Five-element cycles from dsh-liuyao lib/engine/tables.js (MIT).
// Only compare a moving line with its own transformed branch.
function movingRelations(original, changed, base, target) {
  const generates = {木:'火',火:'土',土:'金',金:'水',水:'木'};
  const controls = {木:'土',土:'水',水:'火',火:'金',金:'木'};
  const moves = [];
  base.forEach((pair,i) => {
    if (original.binary[i] === changed.binary[i]) return;
    const a = Najia.elementOfBranch(pair[1]);
    const b = Najia.elementOfBranch(target[i][1]);
    const from = pair[1] + a, to = target[i][1] + b;
    let label, reason;
    if (a === b) {
      label = '比和';
      reason = '动爻与变爻五行同属' + a;
    } else if (generates[b] === a || controls[b] === a) {
      const action = generates[b] === a ? '生' : '克';
      label = '回头' + action;
      reason = '变爻' + to + action + '动爻' + from;
    } else {
      const action = generates[a] === b ? '生' : '克';
      label = '动' + action + '变';
      reason = '动爻' + from + action + '变爻' + to;
    }
    moves.push({i,from,to,label,reason});
  });
  return moves;
}

function showNajia(original, changed) {
  const branches = hex => {
    const bits = Array.from(hex.binary, Number);
    return Najia.najiaOf(Najia.trigramOf(bits.slice(3)).name, Najia.trigramOf(bits.slice(0,3)).name);
  };
  const palace = Najia.palaceOf(Array.from(original.binary, Number));
  const base = branches(original);
  const target = branches(changed);
  const section = displayText('section', '');
  section.id = 'najia';
  displayText('h3', '纳甲装卦 · ' + palace.palace + '宫属' + palace.palaceElement + ' · ' + palace.stepName, section);
  displayText('p', '点选一爻看六亲的由来。朱色标出变爻，变爻六亲沿用本卦宫五行。', section).className = 'note';
  showPairs(original, changed, base, target, section);
  const controls = displayText('fieldset', '', section);
  const label = displayText('label', '起卦日期', controls);
  const date = displayText('input', '', label);
  date.type = 'date';
  date.id = 'readingDate';
  date.min = '1901-01-01';
  date.max = '2099-12-31';
  date.required = true;
  const clock = displayText('input', '', displayText('label', '北京时间', controls));
  clock.type = 'time';
  clock.id = 'readingTime';
  clock.required = true;
  const stamp = beijingNow();
  date.value = readingDate || stamp.slice(0,10);
  clock.value = readingTime || stamp.slice(11,16);
  const now = displayText('button', '此刻', controls);
  const calendar = displayText('p', '', section);
  calendar.id = 'dayInfo';
  calendar.setAttribute('role','status');
  let day, selected;
  const header = displayText('div', '', section);
  for (const label of ['爻位','世应','六神','纳甲','六亲','变爻']) displayText('span', label, header);
  const rows = displayText('div', '', section);
  rows.id = 'najiaRows';
  const hiddenKin = displayText('section', '', section);
  hiddenKin.id = 'hiddenKin';
  const detail = displayText('p', '', section);
  detail.id = 'lineDetail';
  detail.setAttribute('aria-live','polite');
  const moves = movingRelations(original, changed, base, target);
  const moveList = displayText('details', '', section);
  moveList.id = 'movingPairs';
  moveList.hidden = !moves.length;
  displayText('summary', '动爻生克 · ' + moves.length + ' 处变化', moveList);
  displayText('p', '从初爻往上列。箭头表示动爻变成同位变爻，生克方向见右侧。点一行查看推导。', moveList).className = 'note';
  const moveInfo = displayText('p', '', moveList);
  moveInfo.id = 'moveInfo';
  moveInfo.setAttribute('role','status');
  for (const move of moves) {
    const button = document.createElement('button');
    button.value = move.i;
    button.setAttribute('aria-controls','moveInfo lineDetail');
    displayText('span', positions[move.i], button);
    displayText('strong', move.from + ' → ' + move.to, button);
    displayText('span', move.label, button);
    button.onclick = () => choose(move.i);
    moveList.insertBefore(button,moveInfo);
  }
  if (moves.length) displayText('p', '变爻生、克原动爻，分别称回头生、回头克。反向记作动生变、动克变。同五行记为比和。只比较同位地支，不据此判断吉凶。',moveList).className = 'note';
  const relations = {兄弟:'与卦宫五行相同',父母:'生宫',子孙:'受宫所生',妻财:'受宫所克',官鬼:'克宫'};
  const describe = pair => {
    const element = Najia.elementOfBranch(pair[1]);
    const kin = Najia.relativeOf(palace.palaceElement, pair[1]);
    return {text:pair + element, kin, reason:pair[1] + '属' + element + '，' + relations[kin] + '，故为' + kin};
  };
  // Adapted from dsh-liuyao 0.2.2, lib/engine/najia.js fushenFor (MIT).
  // Only the original six lines determine which relatives are absent.
  const present = new Set(base.map(pair => describe(pair).kin));
  const hidden = Najia.najiaOf(palace.palace, palace.palace).map(pair =>
    present.has(describe(pair).kin) ? null : pair);
  const missing = [...new Set(hidden.filter(Boolean).map(pair => describe(pair).kin))];
  displayText('strong', missing.length ? '本卦缺' + missing.join('、') : '本卦六亲齐全，无需取伏神。', hiddenKin);
  if (missing.length) {
    displayText('p', '从' + palace.palace + '宫首卦取伏神，点选下方爻位对照本卦飞神。', hiddenKin);
    hidden.forEach((pair,i) => {
      if (!pair) return;
      const from = describe(pair);
      const button = displayText('button', positions[i] + '伏 · ' + from.kin + ' ' + from.text, hiddenKin);
      button.value = i;
      button.setAttribute('aria-controls', 'lineDetail');
      button.onclick = () => choose(i);
    });
  }
  const isEmpty = pair => day && day.empty.includes(pair[1]);
  const isBroken = pair => day && day.broken === pair[1];
  const state = pair => (isEmpty(pair) ? '逢旬空' : '不空') + (isBroken(pair) ? '、逢月破' : '');
  const spirit = i => day ? spirits[(day.start + i) % 6] : '—';
  function choose(i) {
    selected = i;
    const move = moves.find(item => item.i === i);
    for (const b of moveList.querySelectorAll('button')) b.setAttribute('aria-pressed', String(Number(b.value) === i));
    moveInfo.textContent = positions[i] + (move ? ' · ' + move.reason + '，记为' + move.label + '。' : '为静爻，无同位变化。');
    for (const row of rows.children) row.setAttribute('aria-pressed', String(Number(row.value) === i));
    for (const button of hiddenKin.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(Number(button.value) === i));
    }
    const role = i+1 === palace.shi ? '（世爻）' : i+1 === palace.ying ? '（应爻）' : '';
    const moving = original.binary[i] !== changed.binary[i];
    detail.textContent = positions[i] + role + ' · ' + describe(base[i]).reason + '。' +
      (moving ? '动而化' + target[i] + '，' + describe(target[i]).reason + '。' : '');
    if (move) detail.append(move.reason + '，记为' + move.label + '。');
    if (hidden[i]) {
      const fu = describe(hidden[i]);
      const fei = describe(base[i]);
      const empty = day ? state(hidden[i]) : '';
      displayText('span', '伏神' + fu.kin + fu.text + empty + '，伏于飞神' +
        fei.kin + fei.text + '之下。', detail).className = 'flyPair';
    }
    if (day) {
      detail.append(day.pillar[0] + '日起' + spirit(0) + '，此爻临' + spirit(i) + '。' +
        '本爻' + base[i][1] + state(base[i]) +
        (moving ? '，变爻' + target[i][1] + state(target[i]) : '') + '。');
    }
  }
  for (let i=5; i>=0; i--) {
    const row = displayText('button', '', rows);
    row.value = i;
    const from = describe(base[i]);
    const to = describe(target[i]);
    const moving = original.binary[i] !== changed.binary[i];
    const role = i+1 === palace.shi ? '世' : i+1 === palace.ying ? '应' : '·';
    displayText('span', positions[i], row);
    displayText('b', role, row);
    displayText('span', '', row).className = 'spirit';
    displayText('span', from.text, row).className = 'branch';
    displayText('span', from.kin, row);
    const after = displayText('span', moving ? to.text : '—', row);
    if (moving) {
      after.className = 'moving change';
      displayText('small', to.kin, after);
    }
    row.onclick = () => choose(i);
  }
  const first = values.findIndex(v => v === 6 || v === 9);
  selected = first < 0 ? palace.shi - 1 : first;
  function updateDay() {
    day = null;
    if (!date.validity.valid) {
      calendar.textContent = '请选择 1901 至 2099 年的有效日期。';
    } else if (!clock.validity.valid) {
      calendar.textContent = '请填写有效的北京时间。';
    } else if (typeof Solar === 'undefined') {
      calendar.textContent = '历法未加载，请刷新后再查六神与旬空。';
    } else {
      readingDate = date.value;
      readingTime = clock.value;
      day = dayInfo(readingDate, readingTime);
      calendar.textContent = day.pillar + '日 · ' + day.xun + '旬 · ' + day.empty + '空';
      displayText('span', day.month + '月 · 月建' + day.month[1] + ' · 月破' + day.broken, calendar);
    }
    for (const row of rows.children) {
      const i = Number(row.value);
      row.querySelector('.spirit').textContent = spirit(i);
      row.querySelectorAll('.void').forEach(mark => mark.remove());
      const mark = (cell, pair) => {
        const text = (isEmpty(pair) ? '空' : '') + (isBroken(pair) ? '破' : '');
        if (text) displayText('small', text, cell).className = 'void';
      };
      mark(row.querySelector('.branch'), base[i]);
      const change = row.querySelector('.change');
      if (change) mark(change, target[i]);
    }
    choose(selected);
  }
  date.oninput = clock.oninput = updateDay;
  now.onclick = () => {
    const current = beijingNow();
    date.value = current.slice(0,10);
    clock.value = current.slice(11,16);
    updateDay();
  };
  updateDay();
  const guide = displayText('details', '', section);
  displayText('summary', '怎样读纳甲表', guide);
  displayText('p', '月建取节气月的地支，按北京时间每分钟第 0 秒计算。立春起寅月，惊蛰起卯月，依次类推。与月建相冲的地支为月破，如寅月申破。“空破”表示同时逢旬空和月破。点选伏神可看它的空破情况。', guide);
  displayText('p', '六亲按本卦宫五行排定。若本卦缺某类六亲，就在本宫上下卦相同的首卦中找它。该爻称伏神，盖在它上面的本卦同位爻称飞神。只看本卦有没有，变爻不参与补缺。', guide);
  displayText('p', '日期按北京时间零点换日，改日期不会重掷。六神从初爻向上排，甲乙日起青龙、丙丁朱雀、戊勾陈、己螣蛇、庚辛白虎、壬癸玄武，依次循环。', guide);
  displayText('p', '十天为一旬，十个天干依次配十二地支，余下两支称旬空。例如甲子旬从甲子到癸酉，戌亥为空。表中本爻和变爻各按自己的地支标“空”。', guide);
  displayText('p', '按京房八宫法，先找本卦所在的卦宫。世爻由卦在宫中的次序决定，与它相隔三位的是应爻。下三爻按内卦配干支，上三爻按外卦配干支。', guide);
  displayText('p', '以本宫五行为“我”，用每爻地支的五行与它对照。同我为兄弟，生我为父母，我生为子孙，我克为妻财，克我为官鬼。这里展示的是传统分类，不据此判断吉凶。', guide);
}
