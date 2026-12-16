'use strict';

const bodies = [
  ['Sun','太阳'], ['Moon','月亮'], ['Mercury','水星'], ['Venus','金星'],
  ['Mars','火星'], ['Jupiter','木星'], ['Saturn','土星'], ['Uranus','天王星'],
  ['Neptune','海王星'], ['Pluto','冥王星']
];
const signs = '白羊 金牛 双子 巨蟹 狮子 处女 天秤 天蝎 射手 摩羯 水瓶 双鱼'.split(' ');
const aspects = [[0,'合相'], [60,'六合'], [90,'四分'], [120,'三分'], [180,'对冲']];
const byId = id => document.getElementById(id);
const form = document.querySelector('form');
const dateField = byId('date');
const timeField = byId('time');
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const day = 86400000;
let positions = [];
let selected = null;

function point(angle, radius) {
  const radians = angle * Math.PI / 180;
  return [500 - radius * Math.cos(radians), 500 + radius * Math.sin(radians)];
}

function line(start, end, color, width) {
  context.beginPath();
  context.moveTo(...start);
  context.lineTo(...end);
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function circle(center, radius, color, fill = false) {
  context.beginPath();
  context.arc(...center, radius, 0, 2 * Math.PI);
  if (fill) {
    context.fillStyle = color;
    context.fill();
  } else {
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.stroke();
  }
}

function separation(first, second) {
  const gap = Math.abs(first - second);
  return Math.min(gap, 360 - gap);
}

function currentAspects() {
  const pairs = [];
  for (const a of positions) {
    for (const b of positions.slice(a.index + 1)) {
      if (selected !== null && selected !== a.index && selected !== b.index) continue;
      const angle = separation(a.longitude, b.longitude);
      for (const [target, name] of aspects) {
        const deviation = Math.abs(angle - target);
        if (deviation <= 5) pairs.push({a, b, angle, name, deviation});
      }
    }
  }
  return pairs.sort((a, b) => a.deviation - b.deviation);
}

function draw(pairs) {
  const style = getComputedStyle(document.documentElement);
  const ink = style.getPropertyValue('--ink');
  const pale = style.getPropertyValue('--line');
  const accent = style.getPropertyValue('--seal');
  context.clearRect(0, 0, 1000, 1000);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const radius of [488, 395, 296]) circle([500,500], radius, pale);
  for (let angle = 0; angle < 360; angle += 5) {
    line(point(angle,395), point(angle,angle % 30 ? 405 : 488), pale, 2);
  }
  context.fillStyle = ink;
  context.font = 'bold 37px serif';
  signs.forEach((name, i) => context.fillText(name, ...point(i * 30 + 15, 444)));
  for (const pair of pairs) {
    line(point(pair.a.longitude,296),point(pair.b.longitude,296),selected === null ? pale : accent,3);
  }
  const used = [];
  for (const body of positions) {
    let label = body.longitude;
    while (used.some(angle => separation(label, angle) < 10)) label = (label + 2) % 360;
    used.push(label);
    const color = selected === body.index ? accent : ink;
    const dot = point(body.longitude,296);
    line(dot, point(label,323), color, 2);
    circle(dot, selected === body.index ? 12 : 7, color, true);
    context.fillStyle = color;
    context.font = 'bold 38px Georgia';
    context.fillText(body.index + 1, ...point(label,353));
  }
}

function refresh() {
  const pairs = currentAspects();
  draw(pairs);
  [...byId('bodies').children].forEach((button,index) => {
    button.setAttribute('aria-pressed', selected === index);
  });
  const list = byId('pairs');
  list.replaceChildren();
  if (!pairs.length) list.textContent = '当前范围内没有符合条件的主要相位。';
  for (const pair of pairs) {
    const row = document.createElement('p');
    const label = document.createElement('b');
    label.textContent = pair.name;
    const numbers = document.createElement('span');
    numbers.textContent = pair.angle.toFixed(2) + '° · 偏差 ' + pair.deviation.toFixed(2) + '°';
    row.append(pair.a.name + ' / ' + pair.b.name, label, numbers);
    list.append(row);
  }
}

function calculate() {
  if (!form.reportValidity()) return;
  const instant = new Date(dateField.value + 'T' + timeField.value + '+08:00');
  try {
    positions = bodies.map(([key,name],index) => {
      const vector = Astronomy.GeoVector(key,instant,true);
      const longitude = Astronomy.Ecliptic(vector).elon;
      return {index, name, longitude};
    });
    const buttons = byId('bodies');
    buttons.replaceChildren();
    for (const body of positions) {
      const minutes = Math.floor(body.longitude * 60);
      const sign = signs[Math.floor(minutes / 1800)];
      const button = document.createElement('button');
      const name = document.createElement('span');
      const number = document.createElement('small');
      number.textContent = body.index + 1;
      name.append(number,body.name);
      button.append(name,sign + ' ' + Math.floor(minutes / 60) % 30 + '°' + String(minutes % 60).padStart(2,'0') + '′');
      button.onclick = () => {
        selected = selected === body.index ? null : body.index;
        refresh();
      };
      buttons.append(button);
    }
    refresh();
    byId('before').disabled = dateField.value === dateField.min;
    byId('after').disabled = dateField.value === dateField.max;
    byId('status').textContent = dateField.value + ' ' + timeField.value + ' · 北京时间';
    byId('result').hidden = false;
  } catch {
    byId('result').hidden = true;
    byId('status').textContent = '星历计算失败，请刷新后重试。';
  }
}

function now() {
  const local = new Date(Date.now() + 8 * 3600000).toISOString();
  dateField.value = local.slice(0,10);
  timeField.value = local.slice(11,16);
  calculate();
}
function shift(days) {
  if (!form.reportValidity()) return;
  dateField.valueAsNumber += days * day;
  calculate();
}
form.oninput = () => {
  byId('result').hidden = true;
  byId('status').textContent = '时间已更改，点击绘制星盘更新。';
  byId('before').disabled = dateField.value === dateField.min;
  byId('after').disabled = dateField.value === dateField.max;
};
form.onsubmit = event => {
  event.preventDefault();
  calculate();
};
byId('before').onclick = () => shift(-1);
byId('after').onclick = () => shift(1);
byId('now').onclick = now;
new MutationObserver(() => {
  if (positions.length) refresh();
}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
now();
