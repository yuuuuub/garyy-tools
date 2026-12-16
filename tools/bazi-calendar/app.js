'use strict';

const form = document.querySelector('#birth');
const dateField = document.querySelector('#date');
const timeField = document.querySelector('#time');
const reading = document.querySelector('#reading');
const feedback = document.querySelector('#feedback');
const pillars = document.querySelector('.pillars');
let result = '';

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
  feedback.textContent = '';
  reading.hidden = false;
}

form.oninput = () => reading.hidden = true;
form.onsubmit = event => {
  event.preventDefault();
  calculate();
};
document.querySelector('#sample').onclick = () => {
  dateField.value = '2005-12-23';
  timeField.value = '08:37';
  calculate();
};
document.querySelector('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(result);
    feedback.textContent = '已复制，可粘贴到人生 K 线。';
  } catch {
    feedback.textContent = result;
  }
};
