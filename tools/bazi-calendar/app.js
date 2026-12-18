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
  for (const node of [pillars, matrix, stems, feedback, ...reading.querySelectorAll('#lunarDate,#master,#explain>*')]) {
    node.replaceChildren();
  }
};
