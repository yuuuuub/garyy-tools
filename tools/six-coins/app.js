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
const hexagrams = new Map();

function displayText(tag, text, parent = reading) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

function showReading() {
  const original = hexagrams.get(values.map(value => value % 2).join(''));
  const changed = hexagrams.get(values.map(value => Number(value === 6 || value === 7)).join(''));
  reading.replaceChildren();
  reading.hidden = false;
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
  const details = document.createElement('details');
  displayText('summary', '展开本卦爻辞', details);
  for (const line of original.lines) {
    displayText('p', line.label.zh_hans + '　' + line.text.zh_hans, details);
  }
  reading.append(details);
}

function refresh() {
  const complete = values.length === 6;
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
  refresh();
}

function toss() {
  const bits = crypto.getRandomValues(new Uint8Array(3)).map(byte => byte & 1);
  record(6 + bits[0] + bits[1] + bits[2], Array.from(bits, bit => bit ? '正' : '反'));
}

cast.onclick = toss;
finish.onclick = () => {
  while (values.length < 6) toss();
};
for (const button of manual) button.onclick = () => record(Number(button.value));
const reset = document.querySelector('#reset');
reset.disabled = true;
reset.onclick = () => {
  values.length = 0;
  coins.forEach(coin => coin.textContent = '易');
  lines.replaceChildren();
  reading.hidden = true;
  refresh();
};

fetch('iching.json').then(response => response.json()).then(data => {
  for (const hexagram of data.hexagrams) hexagrams.set(hexagram.binary, hexagram);
  if (hexagrams.size !== 64) throw Error('Incomplete text');
  reset.disabled = false;
  refresh();
}).catch(() => {
  progress.textContent = '经文加载失败，请刷新重试。';
});
