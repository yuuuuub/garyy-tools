'use strict';

const form = document.querySelector('#birth');
const dateField = document.querySelector('#date');
const timeField = document.querySelector('#time');
const reading = document.querySelector('#reading');
const feedback = document.querySelector('#feedback');
const pillars = document.querySelector('.pillars');
let result = '';

// Fetch the calendar only when the visitor starts using either form.
let library;
let requestId = 0;
const loading = document.querySelector('#loading');
function loadCalendar() {
  if (!library) {
    library = new Promise(resolve => {
      const script = document.createElement('script');
      script.src = '/assets/vendor/lunar-1.7.9.js';
      script.onload = () => resolve(true);
      script.onerror = () => {
        library = null;
        script.remove();
        resolve(false);
      };
      document.head.append(script);
    });
  }
  return library;
}

async function withCalendar(action) {
  const id = ++requestId;
  if (!window.Solar) loading.textContent = '正在加载历法…';
  const ready = await loadCalendar();
  if (requestId !== id) return;
  loading.textContent = ready ? '' : '历法加载失败，请检查网络后重试。';
  if (ready) action();
}

for (const panel of document.forms) {
  panel.addEventListener('focusin', loadCalendar, {once:true});
  for (const type of ['input','reset']) panel.addEventListener(type, () => {
    requestId++;
    loading.textContent = '';
  });
}

function calculate() {
  const [year, month, day] = dateField.value.split('-').map(Number);
  const [hour, minute] = timeField.value.split(':').map(Number);
  const lunar = Solar.fromYmdHms(year, month, day, hour, minute, 0).getLunar();
  const chart = lunar.getEightChar();
  chart.setSect(Number(document.querySelector('#sect').value));
  document.querySelector('#lunarDate').textContent = '农历 · ' + lunar.toString();
  const keys = ['Year', 'Month', 'Day', 'Time'];
  const labels = ['年柱', '月柱', '日柱', '时柱'];
  const pairs = keys.map(key => chart['get' + key]());
  markDaySlot(hour * 60 + minute);
  result = pairs.join(' ');
  pillars.replaceChildren();
  keys.forEach((key, index) => {
    const column = document.createElement('div');
    const pair = document.createElement('strong');
    pair.textContent = pairs[index];
    const sound = document.createElement('small');
    sound.textContent = chart['get' + key + 'NaYin']();
    column.append(labels[index], pair, chart['get' + key + 'WuXing'](), sound);
    pillars.append(column);
  });
  document.querySelector('#master').textContent = '日主为' + chart.getDayGan() + chart.getDayWuXing()[0] + '。每柱从上到下依次为干支、五行和纳音。';
  renderRelations(chart, keys, labels);
  prepareGrowth(chart.getDayGan(), pairs);
  prepareXun(chart, keys, labels, pairs);
  preparePairing(pairs, labels);
  renderAuxiliary(chart);
  prepareCycles(chart);
  feedback.textContent = '';
  reading.hidden = false;
}

form.oninput = () => reading.hidden = true;
form.onsubmit = event => {
  event.preventDefault();
  withCalendar(calculate);
};
document.querySelector('#sample').onclick = () => {
  dateField.value = '2005-12-23';
  timeField.value = '08:37';
  withCalendar(calculate);
};
document.querySelector('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(result);
    feedback.textContent = '已复制，可粘贴到人生 K 线。';
  } catch {
    feedback.textContent = result;
  }
};

const matrix = document.querySelector('#matrix');
const stems = document.querySelector('#stems');
const element = stem => LunarUtil.WU_XING_GAN[stem];
const polarity = stem => LunarUtil.GAN.indexOf(stem) % 2 ? '阳' : '阴';
const describe = stem => stem + '（' + polarity(stem) + element(stem) + '）';

function renderRelations(chart, keys, labels) {
  const master = chart.getDayGan();
  const god = stem => LunarUtil.SHI_SHEN[master + stem];
  const places = new Map(LunarUtil.GAN.slice(1).map(stem => [stem, []]));
  const buttons = [];
  matrix.replaceChildren();
  stems.replaceChildren();

  function select(stem) {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.stem === stem));
    const a = element(master), b = element(stem);
    const cycle = '木火土金水';
    const distance = (cycle.indexOf(b) - cycle.indexOf(a) + 5) % 5;
    const relation = ['同属' + a, a + '生' + b, a + '克' + b, b + '克' + a, b + '生' + a][distance];
    const same = polarity(master) === polarity(stem);
    document.querySelector('#relationName').textContent = stem + ' · ' + god(stem);
    document.querySelector('#reason').textContent = '日主' + describe(master) + '与' + describe(stem) +
      '相比，' + relation + '，阴阳' + (same ? '相同' : '相异') + '。';
    const list = places.get(stem);
    document.querySelector('#locations').textContent = list.length ?
      '所在位置 · ' + list.join('、') : '其余天干与全部藏干中未见' + stem + '。';
  }

  function makeButton(stem, location) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.stem = stem;
    button.setAttribute('aria-label', location + ' ' + describe(stem) + ' ' + god(stem));
    const glyph = document.createElement('b');
    glyph.textContent = stem;
    button.append(glyph, god(stem));
    button.onclick = () => select(stem);
    buttons.push(button);
    return button;
  }

  keys.forEach((key, i) => {
    const [stem, branch] = chart['get' + key]();
    const column = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = labels[i];
    column.append(title);
    if (key === 'Day') {
      const anchor = document.createElement('span');
      const glyph = document.createElement('b');
      glyph.textContent = master;
      anchor.append(glyph, '日主');
      column.append(anchor);
    } else {
      const location = labels[i][0] + '干';
      places.get(stem).push(location);
      column.append(makeButton(stem, location));
    }
    const subtitle = document.createElement('small');
    subtitle.textContent = branch + '藏干';
    column.append(subtitle);
    chart['get' + key + 'HideGan']().forEach((hidden, index) => {
      const location = labels[i][0] + '支' + branch + '（' + ['本气','第二位','第三位'][index] + '）';
      places.get(hidden).push(location);
      column.append(makeButton(hidden, location));
    });
    matrix.append(column);
  });
  for (const stem of places.keys()) stems.append(makeButton(stem, '十神对照'));
  select(chart.getYearGan());
}

form.onreset = () => {
  reading.hidden = true;
  result = '';
  clearCycles();
  clearGrowth();
  clearXun();
  clearPairing();
  document.querySelector("#auxiliary").open = false;
  document.querySelector("#auxChoices").replaceChildren();
  document.querySelector("#auxSteps").replaceChildren();
  clearDayView();
  dayView.open = false;
  for (const node of [pillars, matrix, stems, feedback, ...reading.querySelectorAll('#lunarDate,#master,#explain>*')]) {
    node.replaceChildren();
  }
};

const cycles = document.querySelector('#cycles');
const direction = document.querySelector('#direction');
const onset = document.querySelector('#onset');
const decades = document.querySelector('#decades');
const annual = document.querySelector('#annual');
const monthly = document.querySelector('#monthly');
const yearTitle = document.querySelector('#yearTitle');
const monthTitle = document.querySelector('#monthTitle');
const terms = '立春 惊蛰 清明 立夏 芒种 小暑 立秋 白露 寒露 立冬 大雪 小寒'.split(' ');

function clearCycles() {
  cycles.ontoggle = null;
  direction.onclick = null;
  cycles.open = false;
  for (const node of [onset, decades, annual, monthly, yearTitle, monthTitle]) node.replaceChildren();
}

function prepareCycles(chart) {
  clearCycles();
  cycles.ontoggle = () => {
    if (!cycles.open || decades.childElementCount) return;
    direction.onclick = event => {
      const button = event.target.closest('button');
      if (button && button.getAttribute('aria-pressed') !== 'true') render(button.value);
    };
    render('forward');
  };

  function cell(label, pair, clickable) {
    const box = document.createElement(clickable ? 'button' : 'div');
    const name = document.createElement('strong');
    const relation = document.createElement('small');
    name.textContent = pair;
    relation.textContent = LunarUtil.SHI_SHEN[chart.getDayGan() + pair[0]];
    box.append(label, name, relation);
    return box;
  }

  function choices(group, items, label, change) {
    group.replaceChildren();
    for (const item of items) {
      const button = cell(label(item), item.getGanZhi(), true);
      button.onclick = () => {
        for (const sibling of group.children) sibling.setAttribute('aria-pressed', sibling === button);
        change(item);
      };
      group.append(button);
    }
    group.firstElementChild.click();
  }

  function showYear(year) {
    monthTitle.textContent = year.getYear() + ' ' + year.getGanZhi() + '年 · 节令月';
    monthly.replaceChildren(...year.getLiuYue().map((month, i) => cell(terms[i], month.getGanZhi(), false)));
  }

  function showDecade(decade) {
    yearTitle.textContent = decade.getGanZhi() + '大运 · 十个流年';
    choices(annual, decade.getLiuNian(), y => String(y.getYear()), showYear);
  }

  function render(order) {
    for (const b of direction.children) b.setAttribute('aria-pressed', b.value === order);
    // getYun accepts the traditional gender parameter. Map direction using the exact year stem.
    const yang = chart.getLunar().getYearGanIndexExact() % 2 === 0;
    const forward = order === 'forward';
    const yun = chart.getYun(Number(forward === yang), 2);
    const jie = forward ? chart.getLunar().getNextJie() : chart.getLunar().getPrevJie();
    const title = document.createElement('strong');
    title.textContent = yun.getStartSolar().toYmdHms().slice(0,16) + ' 起运';
    onset.replaceChildren(title, '月柱 ' + chart.getMonth() + (forward ? ' 顺排 · 下一节 ' : ' 逆排 · 上一节 ') + jie.getName());
    choices(decades, yun.getDaYun(9).slice(1), d => d.getStartYear() + '–' + d.getEndYear(), showDecade);
  }
}

const growth = document.querySelector('#growth');
const growthStem = document.querySelector('#growthStem');
const toMaster = document.querySelector('#toMaster');
const growthInfo = document.querySelector('#growthInfo');
const stages = document.querySelector('#stages');

function clearGrowth() {
  growth.open = false;
  growth.ontoggle = growthStem.onchange = toMaster.onclick = null;
  for (const node of [growthStem, growthInfo, stages]) node.replaceChildren();
}

function prepareGrowth(master, pairs) {
  const branches = LunarUtil.ZHI.slice(1);
  growthStem.replaceChildren();
  for (const stem of LunarUtil.GAN.slice(1)) {
    growthStem.add(new Option(stem === master ? stem + ' · 日主' : stem, stem));
  }
  growthStem.value = master;
  function render() {
    const stem = growthStem.value;
    // Invert 6tail lunar-javascript 1.7.9 EightChar._getDiShi (MIT)
    // to list branches in stage order, starting at 长生.
    const step = polarity(stem) === '阳' ? 1 : -1;
    const offset = LunarUtil.CHANG_SHENG_OFFSET[stem];
    const at = i => branches[((i - offset) * step + 12) % 12];
    toMaster.disabled = stem === master;
    const summary = [];
    stages.replaceChildren();
    LunarUtil.CHANG_SHENG.forEach((stage, i) => {
      const branch = at(i);
      const cell = document.createElement('li');
      const sign = document.createElement('strong');
      sign.textContent = branch;
      const marks = document.createElement('small');
      const hits = [];
      pairs.forEach((pair, j) => {
        if (pair[1] !== branch) return;
        const label = '年月日时'[j];
        hits.push(label);
        summary[j] = label + '支' + branch + '为' + stage;
      });
      marks.textContent = hits.join('');
      if (hits.length) cell.className = 'present';
      cell.append(stage, sign, marks);
      stages.append(cell);
    });
    growthInfo.textContent = describe(stem) + '长生在' + at(0) +
      (step === 1 ? '，顺排。' : '，逆排。') + summary.join('，') + '。';
  }
  growthStem.onchange = render;
  toMaster.onclick = () => {
    growthStem.value = master;
    render();
    growthStem.focus({preventScroll:true});
  };
  growth.ontoggle = () => { if (growth.open) render(); };
  if (growth.open) render();
}

// Use the same 6tail EightChar calculation and Beijing minute precision as the main form.
const dayView = document.querySelector('#dayView');
const dayRows = document.querySelector('#dayRows');
const dayReport = document.querySelector('#dayReport');
const sectField = document.querySelector('#sect');
const dayKey = () => dateField.value + '/' + sectField.value;

function clearDayView() {
  dayRows.replaceChildren();
  dayRows.dataset.key = '';
  dayReport.textContent = '';
}

function markDaySlot(minute) {
  if (dayRows.dataset.key !== dayKey()) return clearDayView();
  for (const row of dayRows.children) {
    row.setAttribute('aria-pressed', minute >= +row.dataset.from && minute <= +row.dataset.to);
  }
}

function daySlots(date, sect) {
  const parts = date.split('-').map(Number);
  function at(m) {
    const chart = Solar.fromYmdHms(...parts, Math.floor(m/60), m%60, 0).getLunar().getEightChar();
    chart.setSect(sect);
    return [chart.getYear(),chart.getMonth(),chart.getDay(),chart.getTime()];
  }
  const slots = [];
  for (let i=0; i<=12; i++) {
    const from = Math.max(0,i*120-60), to = Math.min(1439,i*120+59);
    const first = at(from), last = at(to);
    // Within one double hour at most one solar term can change the year/month.
    if (first.join('') === last.join('')) {
      slots.push({from,to,pairs:first});
    } else {
      let lo = from, hi = to;
      while (hi-lo > 1) {
        const mid = Math.floor((lo+hi)/2);
        if (at(mid).join('') === first.join('')) lo = mid;
        else hi = mid;
      }
      slots.push({from,to:lo,pairs:first}, {from:hi,to,pairs:last,term:true});
    }
  }
  return slots;
}

function renderDayView() {
  if (!dateField.reportValidity()) return;
  const slots = daySlots(dateField.value, Number(sectField.value));
  clearDayView();
  dayRows.dataset.key = dayKey();
  dayReport.textContent = dateField.value + ' · ' + slots.length + ' 个时段。四柱依次为年、月、日、时。点选一行，按起始分钟排盘。';
  for (const {from,to,pairs,term} of slots) {
    const row = document.createElement('button');
    row.dataset.from = from;
    row.dataset.to = to;
    const stamp = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = (from===0 ? '早子' : from===1380 ? '晚子' : pairs[3][1]) + '时' + (term ? ' · 交节后' : '');
    stamp.append(name, minuteText(from)+'–'+minuteText(to));
    row.append(stamp);
    for (const pair of pairs) {
      const text = document.createElement('b');
      text.textContent = pair;
      row.append(text);
    }
    row.onclick = () => {
      timeField.value = minuteText(from);
      calculate();
      reading.scrollIntoView({block:'start'});
    };
    dayRows.append(row);
  }
  markDaySlot(timeField.valueAsNumber/60000);
}

form.addEventListener('input', () => markDaySlot(timeField.valueAsNumber/60000));
document.querySelector('#dayGo').onclick = () => {
  if (dateField.reportValidity()) withCalendar(renderDayView);
};
dayView.ontoggle = () => {
  if (dayView.open && dateField.value && dateField.validity.valid && !dayRows.childElementCount) {
    withCalendar(renderDayView);
  }
};

const xunPanel = document.querySelector('#xun');
const xunPillars = document.querySelector('#xunPillars');
const xunGrid = document.querySelector('#xunGrid');
const xunInfo = document.querySelector('#xunInfo');

function clearXun() {
  xunPanel.ontoggle = null;
  xunPanel.open = false;
  for (const node of [xunPillars, xunGrid, xunInfo]) node.replaceChildren();
}

function prepareXun(chart, keys, labels, pairs) {
  function draw() {
    // EightChar respects the chart's selected 23:00 or midnight boundary.
    const cycles = keys.map(key => ({
      head: chart['get' + key + 'Xun'](),
      empty: chart['get' + key + 'XunKong']()
    }));
    function select(index) {
      const {head, empty} = cycles[index];
      const start = LunarUtil.getJiaZiIndex(head);
      const sequence = LunarUtil.JIA_ZI.slice(start, start + 10);
      const matches = [];
      for (const [i, button] of Array.from(xunPillars.children).entries()) {
        button.setAttribute('aria-pressed', String(i === index));
        if (empty.includes(pairs[i][1])) matches.push(labels[i][0] + '支' + pairs[i][1]);
      }
      xunInfo.textContent = labels[index] + pairs[index] + '属' + head + '旬，' + empty +
        '空。' + (matches.length ? matches.join('、') + '落入本旬空支。' : '四柱地支均不在本旬空支中。');
      xunGrid.replaceChildren();
      for (const item of [...sequence, ...empty]) {
        const cell = document.createElement('li');
        const sign = document.createElement('strong');
        const marks = document.createElement('small');
        const branch = item.slice(-1);
        if (item.length === 1) cell.className = 'vacant';
        if (item === pairs[index]) cell.className = 'chosen';
        sign.textContent = item.length === 1 ? item + '空' : item;
        marks.textContent = pairs.map((pair,i) => pair[1] === branch ? labels[i][0] : '').join('');
        cell.append(sign,marks);
        xunGrid.append(cell);
      }
    }
    xunPillars.replaceChildren();
    cycles.forEach(({empty},i) => {
      const button = document.createElement('button');
      const pair = document.createElement('strong');
      pair.textContent = pairs[i];
      button.append(labels[i],pair,empty+'空');
      button.onclick = () => select(i);
      xunPillars.append(button);
    });
    select(2);
  }
  xunPanel.ontoggle = () => { if (xunPanel.open) draw(); };
  if (xunPanel.open) draw();
}

// 6tail lunar-javascript 1.7.9 uses negative month numbers for leap months.
const lunarPicker = document.querySelector('#lunarPicker');
const lunarFields = document.querySelector('#lunarFields');
const ly = document.querySelector('#ly');
const lm = document.querySelector('#lm');
const ld = document.querySelector('#ld');
const conversion = document.querySelector('#conversion');
const useLunar = document.querySelector('#useLunar');

function previewLunar() {
  const solar = Lunar.fromYmd(+ly.value,+lm.value,+ld.value).getSolar().toYmd();
  useLunar.disabled = solar < dateField.min || solar > dateField.max;
  conversion.textContent = '公历 · ' + solar + (useLunar.disabled ? '（超出排盘范围）' : '');
  return solar;
}

function fillLunarDays(day) {
  const month = LunarMonth.fromYm(+ly.value,+lm.value);
  ld.replaceChildren();
  for (let d=1; d<=month.getDayCount(); d++) ld.add(new Option(LunarUtil.DAY[d],d));
  ld.value = Math.min(day,month.getDayCount());
  previewLunar();
}

function fillLunarMonths(month,day) {
  lm.replaceChildren();
  for (const item of LunarYear.fromYear(+ly.value).getMonthsInYear()) {
    const number = item.getMonth();
    const name = (number < 0 ? '闰' : '') + LunarUtil.MONTH[Math.abs(number)] + '月';
    lm.add(new Option(name,number));
  }
  lm.value = month;
  if (!lm.value) lm.value = Math.abs(month);
  fillLunarDays(day);
}

lunarPicker.ontoggle = async () => {
  lunarFields.hidden = true;
  useLunar.disabled = true;
  if (!lunarPicker.open) return;
  conversion.textContent = '正在加载历法…';
  const ready = window.Solar || await loadCalendar();
  if (!lunarPicker.open) return;
  if (!ready) {
    conversion.textContent = '历法加载失败，请检查网络后重新展开。';
    return;
  }
  if (!ly.length) {
    for (let year=2099; year>=1900; year--) ly.add(new Option(year+' 年',year));
  }
  const today = new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const base = dateField.validity.valid ? dateField.value : today;
  const lunar = Solar.fromYmd(...base.split('-').map(Number)).getLunar();
  ly.value = lunar.getYear();
  fillLunarMonths(lunar.getMonth(),lunar.getDay());
  lunarFields.hidden = false;
};
ly.onchange = () => fillLunarMonths(1,1);
lm.onchange = () => fillLunarDays(1);
ld.onchange = previewLunar;
useLunar.onclick = () => {
  const solar = previewLunar();
  if (useLunar.disabled) return;
  dateField.value = solar;
  useLunar.disabled = true;
  lunarFields.hidden = true;
  dateField.dispatchEvent(new Event('input',{bubbles:true}));
  lunarPicker.open = false;
  timeField.focus({preventScroll:true});
  form.scrollIntoView({block:'nearest'});
};
form.addEventListener('reset', () => {
  lunarPicker.open = false;
  for (const node of [ly,lm,ld,conversion]) node.replaceChildren();
  useLunar.disabled = true;
});

// Explain the same branch numbering used by 6tail EightChar 1.7.9 (MIT).
function renderAuxiliary(chart) {
  const choices = document.querySelector('#auxChoices');
  const steps = document.querySelector('#auxSteps');
  const previous = choices.querySelector('[aria-pressed=true]')?.value || 'TaiYuan';
  choices.replaceChildren();
  const month = chart.getMonth(), day = chart.getDay(), hour = chart.getTimeZhi();
  const boundary = chart.getSect() === 1 ? '子初换日' : '零时换日';
  function palace(isMing, pair) {
    const m = LunarUtil.MONTH_ZHI.indexOf(month[1]);
    const t = (isMing ? LunarUtil.MONTH_ZHI : LunarUtil.ZHI).indexOf(hour);
    const sum = m + t;
    const base = sum >= 14 ? 26 : 14;
    const index = isMing ? base - sum : (sum > 12 ? sum - 12 : sum);
    const rule = isMing
      ? (sum < 14 ? '合计不足 14，用 14 减去总数。' : '合计达到 14，用 26 减去总数。') + base + ' − ' + sum + ' = ' + index
      : sum > 12 ? '合计超过 12，减去一轮。' + sum + ' − 12 = ' + index : '合计不超过 12，直接取 ' + index;
    const year = chart.getYearGan();
    const start = '丙戊庚壬甲'[(LunarUtil.GAN.indexOf(year) - 1) % 5];
    return [
      '月支从寅起 1，时支从' + (isMing ? '寅' : '子') + '起 1。月支' + month[1] + '取 ' + m + '，时支' + hour + '取 ' + t + '，合计 ' + sum + '。',
      rule + '，从寅起第 ' + index + ' 位是' + pair[1] + '。',
      '按五虎遁，年干' + year + '从' + start + '寅起，顺数到' + pair[1] + '支，得' + pair + '。'
    ];
  }
  for (const [key, label] of [['TaiYuan','胎元'],['TaiXi','胎息'],['MingGong','命宫'],['ShenGong','身宫']]) {
    const pair = chart['get' + key]();
    const sound = chart['get' + key + 'NaYin']();
    const button = document.createElement('button');
    button.type = 'button';
    button.value = key;
    button.innerHTML = label + '<strong>' + pair + '</strong>' + sound;
    button.onclick = () => {
      for (const b of choices.children) b.setAttribute('aria-pressed', String(b === button));
      const lines = key === 'TaiYuan' ? [
        '取月柱' + month + '。月干' + month[0] + '顺推一位到' + pair[0] + '，月支' + month[1] + '顺推三位到' + pair[1] + '。'
      ] : key === 'TaiXi' ? [
        '按' + boundary + '取日柱' + day + '。天干五合，' + day[0] + '与' + pair[0] + '合。地支六合，' + day[1] + '与' + pair[1] + '合。'
      ] : palace(key === 'MingGong', pair);
      steps.replaceChildren();
      const heading = document.createElement('strong');
      heading.textContent = label + ' · ' + pair + ' · ' + sound;
      steps.append(heading);
      for (const line of lines) {
        const p = document.createElement('p');
        p.textContent = line;
        steps.append(p);
      }
    };
    choices.append(button);
  }
  choices.querySelector('[value="' + previous + '"]').click();
}

const pairing = document.querySelector('#pairing');
const pairTabs = document.querySelector('#pairTabs');
const pairRows = document.querySelector('#pairRows');

function clearPairing() {
  pairing.ontoggle = null;
  pairing.open = false;
  pairTabs.replaceChildren();
  pairRows.replaceChildren();
}

// 6tail lunar-javascript 1.7.9 (MIT). GAN/ZHI start with an empty entry,
// whereas the three partner tables use zero-based indices.
function pillarLinks(pairs, index) {
  const {GAN, ZHI, HE_GAN_5, HE_ZHI_6, CHONG} = LunarUtil;
  return [
    ['天干五合', 0, GAN, HE_GAN_5],
    ['地支六合', 1, ZHI, HE_ZHI_6],
    ['地支六冲', 1, ZHI, CHONG]
  ].map(([title, part, cycle, table]) => {
    const source = pairs[index][part];
    const partner = table[cycle.indexOf(source)-1];
    const matches = [];
    pairs.forEach((pair,i) => {
      if (i !== index && pair[part] === partner) matches.push(i);
    });
    return {title, source, partner, matches};
  });
}

function preparePairing(pairs, labels) {
  const last = pairTabs.querySelector('[aria-pressed=true]')?.value ?? '2';
  pairTabs.replaceChildren();
  pairRows.replaceChildren();
  function select(index) {
    for (const b of pairTabs.children) b.setAttribute('aria-pressed', String(+b.value === index));
    pairRows.replaceChildren();
    for (const {title, source, partner, matches} of pillarLinks(pairs,index)) {
      const row = document.createElement('div');
      const rule = document.createElement('span');
      rule.textContent = title;
      const link = document.createElement('strong');
      link.textContent = source + (title === '地支六冲' ? '冲' : '合') + partner;
      const found = document.createElement('span');
      found.textContent = matches.length ? matches.map(i=>labels[i]+pairs[i]).join('、') : '其余三柱未见'+partner;
      row.classList.toggle('matched', matches.length > 0);
      row.append(rule, link, found);
      pairRows.append(row);
    }
  }
  function draw() {
    if (!pairing.open || pairTabs.childElementCount) return;
    pairs.forEach((pair,i)=>{
      const button = document.createElement('button');
      button.value = i;
      const name = document.createElement('strong');
      name.textContent = pair;
      button.append(labels[i], name);
      button.onclick = () => select(i);
      pairTabs.append(button);
    });
    select(Number(last));
  }
  pairing.ontoggle = draw;
  draw();
}
