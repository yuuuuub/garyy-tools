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
  reading.hidden = true;
  byId('feedback').textContent = '';
  if (hexagrams.size === 64) status.textContent = '';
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
  details.append(heading, verse, image);
  byId('texts').append(details);
}

function calculate(event) {
  event.preventDefault();
  clearReading();
  const first = Number(form.elements.upper.value);
  const second = Number(form.elements.lower.value);
  if (!first || !second) {
    status.textContent = '请输入两个大于零的整数。';
    return;
  }
  const upper = trigrams.get(order[(first - 1) % 8]);
  const lower = trigrams.get(order[(second - 1) % 8]);
  const moving = (first + second - 1) % 6 + 1;
  const bits = lower.binary + upper.binary;
  const values = Array.from(bits, (bit, index) => {
    const changing = index + 1 === moving;
    return bit === '1' ? (changing ? 9 : 7) : (changing ? 6 : 8);
  });
  const original = hexagrams.get(bits);
  const inner = hexagrams.get(nuclear(bits));
  const changed = hexagrams.get(relatingBits(values));
  const line = original.lines.find(item => item.position === moving);
  const [body, use] = moving <= 3 ? [upper, lower] : [lower, upper];
  byId('figures').replaceChildren();
  byId('texts').replaceChildren();
  addFigure('本卦', original, moving);
  addFigure('互卦', inner);
  addFigure('变卦', changed);
  byId('math').textContent = first + ' 取' + upper.name.zh_hans + '，' + second + ' 取' + lower.name.zh_hans +
    '。两数和为 ' + (first + second) + '，自下而上第 ' + moving + ' 爻动。';
  byId('relation').textContent = '体卦 · ' + describe(body) + '　用卦 · ' + describe(use);
  byId('moving').textContent = original.name.zh_hans + '卦 · ' + line.label.zh_hans;
  byId('verse').textContent = line.text.zh_hans;
  byId('image').textContent = '小象　' + line.xiao_xiang.zh_hans;
  summary = [byId('math').textContent,'本卦 ' + original.name.zh_hans + ' · 互卦 ' + inner.name.zh_hans +
    ' · 变卦 ' + changed.name.zh_hans, byId('relation').textContent, byId('moving').textContent,
    line.text.zh_hans, '经文来源 https://github.com/spikinglabs/wengua · CC BY-SA 4.0'].join('\n');
  reading.hidden = false;
}

form.onsubmit = calculate;
form.oninput = clearReading;
form.onreset = clearReading;
byId('example').onclick = () => {
  form.elements.upper.value = 3;
  form.elements.lower.value = 8;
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
  form.querySelector('.primary').disabled = byId('example').disabled = false;
  if (hexagrams.size === 64) status.textContent = '';
} catch {
  status.textContent = '卦辞加载失败，请刷新页面重试。';
}
