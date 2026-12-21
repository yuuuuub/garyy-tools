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
let planetIndex = 0;

const cities = {
  北京:[39.904,116.407],上海:[31.230,121.474],广州:[23.129,113.264],深圳:[22.543,114.058],
  杭州:[30.274,120.155],南京:[32.060,118.797],武汉:[30.593,114.305],成都:[30.573,104.067],
  重庆:[29.563,106.552],西安:[34.341,108.94],昆明:[24.880,102.833],拉萨:[29.652,91.14],
  乌鲁木齐:[43.825,87.617],哈尔滨:[45.804,126.643],香港:[22.319,114.17],台北:[25.033,121.565]
};
const city = byId('city'), lat = byId('lat'), lon = byId('lon');
for (const name of Object.keys(cities)) city.add(new Option(name,name));
city.onchange = () => {
  const enabled = !!city.value;
  for(const input of [lat,lon]) input.disabled = input.parentElement.hidden = !enabled;
  if(city.value!=='custom') [lat.value,lon.value] = cities[city.value] || ['',''];
  byId('locationNote').textContent = enabled ?
    '城市坐标取市中心近似值，可改填。纬度限南北纬 66° 以内。海外地点也请填北京时间。' :
    '选择地点可看上升点、天顶和十二宫。无需设备定位。';
  if(form.checkValidity()) calculate();
};
lat.oninput = lon.oninput = () => { city.value='custom'; };

let axes = null;
let houseIndex = 0;
const themes = ['自我与外在形象','财物与个人资源','沟通与短途出行','家庭与居所',
  '创作与乐趣','日常与分工','伴侣与合作','共享资源与传承','远行与求学',
  '事业与公众形象','朋友与群体','独处与休整'];

// Astronomy Engine uses north, west, up as its horizontal vector basis.
// A point on the ecliptic has horizontal vector X*cos(lambda) + Y*sin(lambda).
function chartAxes(instant, latitude, longitude) {
  const observer = new Astronomy.Observer(latitude,longitude,0);
  const toEquator = Astronomy.Rotation_ECT_EQD(instant);
  const toHorizon = Astronomy.Rotation_EQD_HOR(instant,observer);
  function basis(x,y) {
    const vector = new Astronomy.Vector(x,y,0,Astronomy.MakeTime(instant));
    return Astronomy.RotateVector(toHorizon,Astronomy.RotateVector(toEquator,vector));
  }
  const X=basis(1,0), Y=basis(0,1);
  function crossing(zero, side, positive) {
    let a=Math.atan2(-X[zero],Y[zero]);
    const component=X[side]*Math.cos(a)+Y[side]*Math.sin(a);
    if((component>0)!==positive) a+=Math.PI;
    return (a*180/Math.PI+360)%360;
  }
  return {asc:crossing('z','y',false), mc:crossing('y','z',true)};
}

function zodiac(longitude) {
  const minutes=Math.floor(longitude*60);
  return signs[Math.floor(minutes/1800)]+' '+Math.floor(minutes/60)%30+'°'+String(minutes%60).padStart(2,'0')+'′';
}

function renderHouses() {
  const grid=byId('houseGrid'), angles=byId('angles');
  grid.replaceChildren();
  angles.replaceChildren();
  byId('houseText').textContent='';
  byId('houseLink').hidden=byId('houses').hidden=!axes;
  if(!axes) return;
  const {asc,mc}=axes;
  for(const [title,value] of [['上升 ASC',asc],['天顶 MC',mc],['下降 DSC',(asc+180)%360],['天底 IC',(mc+180)%360]]){
    const item=document.createElement('div');
    const strong=document.createElement('strong');
    strong.textContent=zodiac(value);
    item.append(title,strong);
    angles.append(item);
  }
  const start=Math.floor(asc/30);
  function show(i){
    houseIndex=i;
    Array.from(grid.children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    const sign=(start+i)%12;
    const occupants=positions.filter(p=>Math.floor(p.longitude/30)===sign).map(p=>p.name);
    byId('houseText').textContent='第 '+(i+1)+' 宫 · '+themes[i]+'　'+(occupants.join('、')||'空宫');
  }
  for(let i=0;i<12;i++){
    const button=document.createElement('button');
    const name=document.createElement('b');
    name.textContent=signs[(start+i)%12];
    button.append(i+1+' 宫',name);
    button.onclick=()=>show(i);
    grid.append(button);
  }
  show(houseIndex);
}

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

function findAspect(a,b,orb) {
  const angle = separation(a.longitude,b.longitude);
  for (const [target,name] of aspects) {
    const deviation = Math.abs(angle-target);
    if (deviation <= orb) return {a,b,angle,name,target,deviation};
  }
}

const trendFilter = byId('trendFilter'), chartOrb = byId('chartOrb');
const wrapAngle = angle => (angle + 540) % 360 - 180;

// Central difference in degrees/day. Unwrap each body's motion at 0° Aries.
// Cache the samples on the chart so filters and theme changes don't recompute them.
function chartPositions(instant) {
  const chart = atInstant(instant);
  const before = atInstant(new Date(instant.getTime()-60000));
  const after = atInstant(new Date(instant.getTime()+60000));
  for (const body of chart) {
    body.speed = 720 * wrapAngle(after[body.index].longitude-before[body.index].longitude);
  }
  return chart;
}

function aspectTrend({a,b,angle,target,deviation}) {
  if (deviation < 0.005) return '近精确';
  const relative = b.speed-a.speed;
  if (Math.abs(relative) < 0.001) return '近静止';
  const angleRate = Math.sign(wrapAngle(b.longitude-a.longitude)) * relative;
  return (angle-target)*angleRate < 0 ? '入相' : '出相';
}

function currentAspects() {
  const pairs = [];
  for (const a of positions) {
    for (const b of positions.slice(a.index + 1)) {
      if (selected !== null && selected !== a.index && selected !== b.index) continue;
      const pair = findAspect(a,b,Number(chartOrb.value));
      if (!pair) continue;
      pair.trend = aspectTrend(pair);
      if (!trendFilter.value || pair.trend === trendFilter.value) pairs.push(pair);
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
  if (axes) {
    context.save();
    context.setLineDash([8,7]);
    for (const [name,angle] of [['ASC',axes.asc],['MC',axes.mc]]) {
      line(point(angle,296),point(angle+180,296),accent,3);
      const at=point(angle,name==="MC" && separation(axes.asc,axes.mc)<26 ? 118 : 222);
      circle(at,45,style.getPropertyValue('--sheet'),true);
      context.fillStyle=accent;
      context.font='bold 34px Georgia';
      context.fillText(name,...at);
    }
    context.restore();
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
  byId('pairTitle').textContent=(selected===null?'':positions[selected].name+' · ')+'主要相位（'+pairs.length+'）';
  const list = byId('pairs');
  list.replaceChildren();
  if (!pairs.length) list.textContent = '当前范围内没有符合条件的主要相位。';
  for (const pair of pairs) {
    const row = document.createElement('p');
    const label = document.createElement('b');
    label.textContent = pair.name + ' · ' + pair.trend;
    const numbers = document.createElement('span');
    numbers.textContent = pair.angle.toFixed(2) + '° · 偏差 ' + pair.deviation.toFixed(2) + '°';
    row.append(pair.a.name + ' / ' + pair.b.name, label, numbers);
    list.append(row);
  }
}

function atInstant(instant) {
  return bodies.map(([key,name],index) => {
    const vector = Astronomy.GeoVector(key,instant,true);
    const longitude = Astronomy.Ecliptic(vector).elon;
    return {index,name,longitude};
  });
}

function calculate() {
  if (!form.reportValidity()) return;
  const instant = new Date(dateField.value + 'T' + timeField.value + '+08:00');
  try {
    positions = chartPositions(instant);
    if (ingress.open) showMonth(chartMonthIndex());
    if (solarReturn.open) updateReturn();
    axes=city.value ? chartAxes(instant,Number(lat.value),Number(lon.value)) : null;
    renderHouses();
    const buttons = byId('bodies');
    buttons.replaceChildren();
    for (const body of positions) {
      const button = document.createElement('button');
      const name = document.createElement('span');
      const number = document.createElement('small');
      number.textContent = body.index + 1;
      name.append(number,body.name);
      button.append(name,zodiac(body.longitude));
      button.onclick = () => {
        selected = selected === body.index ? null : body.index;
        refresh();
      };
      buttons.append(button);
    }
    refresh();
    if (balance.open) renderBalance();
    showMotion(instant);
    if (comparisonPositions) { renderComparison(); renderOverlay(); }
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
  byId('status').textContent = '日期、时间或地点已更改，点击绘制星盘更新。';
  byId('before').disabled = dateField.value === dateField.min;
  byId('after').disabled = dateField.value === dateField.max;
};
form.onsubmit = event => {
  event.preventDefault();
  calculate();
};
trendFilter.onchange = chartOrb.onchange = refresh;
byId('allPairs').onclick = () => {
  selected = null;
  trendFilter.value = '';
  chartOrb.value = '5';
  refresh();
};
byId('before').onclick = () => shift(-1);
byId('after').onclick = () => shift(1);
byId('now').onclick = now;
new MutationObserver(() => {
  if (positions.length) refresh();
}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

function jumpTo(ms) {
  const stamp = Motion.local(ms);
  dateField.value = stamp.slice(0,10);
  timeField.value = stamp.slice(11);
  calculate();
}

function changeYear(amount) {
  const [year,month,date] = dateField.value.split('-').map(Number);
  const last = new Date(Date.UTC(year+amount,month,0)).getUTCDate();
  dateField.valueAsNumber = Date.UTC(year+amount,month-1,Math.min(last,date));
  calculate();
}

function showMotion(instant) {
  const year = Number(dateField.value.slice(0,4));
  const {start,end,rows} = Motion.annual(year,bodies.slice(2));
  const fraction = ms => 100*(ms-start)/(end-start)+'%';
  const tracks = byId('tracks');
  const axis = document.querySelector('.axis div');
  byId('annualTitle').textContent = year+' 年逆行历';
  byId('prior').disabled = year===1900;
  byId('later').disabled = year===2100;
  axis.replaceChildren();
  for(let m=0; m<12; m++) {
    const label=document.createElement('span');
    label.textContent=m+1;
    label.style.left=fraction(Date.UTC(year,m,1)-8*3600000);
    axis.append(label);
  }
  tracks.replaceChildren();
  rows.forEach((row,i)=>{
    const button=document.createElement('button');
    const track=document.createElement('span');
    track.className='band';
    for(const [from,to] of row.ranges) {
      const stripe=document.createElement('i');
      stripe.style.left=fraction(from);
      stripe.style.width=100*(to-from)/(end-start)+"%";
      track.append(stripe);
    }
    const marker=document.createElement('b');
    marker.style.left=fraction(instant);
    track.append(marker);
    const direction=document.createElement('small');
    const rate=Motion.speed(row.key,instant.getTime());
    direction.textContent=rate<0?'逆行':'顺行';
    direction.classList.toggle('retro',rate<0);
    button.append(row.name,track,direction);
    button.onclick=()=>selectPlanet(i);
    tracks.append(button);
  });
  function selectPlanet(index) {
    planetIndex=index;
    Array.from(tracks.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
    const {name,key,ranges}=rows[index];
    const panel=byId('stations');
    panel.replaceChildren();
    const title=document.createElement('strong');
    const rate=Motion.speed(key,instant.getTime());
    title.textContent=name+' · '+(rate<0?'逆行':'顺行')+'　'+
      (Math.abs(rate)<0.0005?'接近静止':(rate>0?'+':'')+rate.toFixed(3)+'° / 日');
    panel.append(title);
    if (!ranges.length) panel.append('本年没有逆行区间。');
    for(const [from,to] of ranges) {
      const line=document.createElement('div');
      function endpoint(ms,label) {
        const btn=document.createElement('button');
        btn.textContent=Motion.local(ms).slice(5).replace('-','/');
        btn.setAttribute('aria-label',name+label+' '+Motion.local(ms));
        btn.onclick=()=>{
          selected=index+2;
          jumpTo(ms);
          byId('status').scrollIntoView({block:'start'});
        };
        return btn;
      }
      line.append(from===start?'上年延续':endpoint(from,'开始逆行'),'至',
        to===end?'延至年末':endpoint(to,'恢复顺行'));
      panel.append(line);
    }
  }
  selectPlanet(planetIndex);
}

byId('prior').onclick=()=>changeYear(-1);
byId('later').onclick=()=>changeYear(1);

// Keep the second chart in memory until edited or cleared.
const other = byId('other');
const firstBody = byId('firstBody'), secondBody = byId('secondBody'), orb = byId('orb');
const otherDate = byId('otherDate'), otherTime = byId('otherTime');
let comparisonPositions = null;
for (const filter of [firstBody,secondBody]) {
  filter.add(new Option('全部天体',''));
  bodies.forEach(([,name],index)=>filter.add(new Option(name,index)));
  filter.onchange = renderComparison;
}
orb.onchange = renderComparison;
byId('compareLink').onclick = () => { byId('compare').open = true; };
const otherCity = byId('otherCity'), otherLat = byId('otherLat'), otherLon = byId('otherLon');
const intoA = byId('intoA'), intoB = byId('intoB');
const gridOverlay = byId('overlayGrid');
let otherAxes = null;
let receiveB = false;
let overlayIndex = 0;
for (const name of Object.keys(cities)) otherCity.add(new Option(name,name));
function setOtherLocation(value) {
  const enabled = !!value;
  for (const input of [otherLat,otherLon]) input.disabled = input.parentElement.hidden = !enabled;
  if (value !== 'custom') [otherLat.value,otherLon.value] = cities[value] || ['',''];
}
otherCity.onchange = () => {
  setOtherLocation(otherCity.value);
  if (other.checkValidity()) other.requestSubmit();
};
otherLat.oninput = otherLon.oninput = () => { otherCity.value='custom'; };
intoA.onclick = () => { receiveB=false; renderOverlay(); };
intoB.onclick = () => { receiveB=true; renderOverlay(); };

function renderOverlay() {
  gridOverlay.replaceChildren();
  const hint = byId('overlayHint'), detail = byId('overlayDetail');
  detail.textContent = '';
  byId('directions').hidden = !axes && !otherAxes;
  if (!axes && !otherAxes) {
    hint.textContent = '请在甲盘或乙盘选择一个地点，即可查看落宫。';
    return;
  }
  intoA.disabled = !axes;
  intoB.disabled = !otherAxes;
  if (!axes || !otherAxes) receiveB = !!otherAxes;
  intoA.setAttribute('aria-pressed',!receiveB);
  intoB.setAttribute('aria-pressed',receiveB);
  const receiver = receiveB ? '乙' : '甲';
  const source = receiveB ? '甲' : '乙';
  const asc = (receiveB ? otherAxes : axes).asc;
  const start = Math.floor(asc/30);
  const place = (receiveB ? otherCity : city).value;
  hint.textContent = receiver+'盘 · '+(place==='custom'?'自定经纬度':place)+' · 上升 '+zodiac(asc)+'。点选天体查看宫位主题。';
  const stars = receiveB ? positions : comparisonPositions;
  function choose(index) {
    overlayIndex = index;
    const star = stars[index];
    const house = (Math.floor(star.longitude/30)-start+12)%12;
    Array.from(gridOverlay.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
    detail.textContent = source+'盘'+star.name+' · '+zodiac(star.longitude)+'，落入'+receiver+'盘第 '+(house+1)+' 宫。传统主题为'+themes[house]+'。';
  }
  for (const star of stars) {
    const sign = Math.floor(star.longitude/30);
    const house = (sign-start+12)%12;
    const button = document.createElement('button');
    const name = document.createElement('b');
    name.textContent = star.name;
    button.append(name, signs[sign]+' · '+(house+1)+'宫');
    button.onclick = () => choose(star.index);
    gridOverlay.append(button);
  }
  choose(overlayIndex);
}

function clearComparison() {
  otherAxes = null;
  gridOverlay.replaceChildren();
  byId('overlayDetail').textContent = byId('overlayHint').textContent = '';
  comparisonPositions = null;
  byId('comparison').hidden = true;
  byId('crossPairs').replaceChildren();
  byId('dates').replaceChildren();
  byId('pairCount').textContent = '';
}
other.oninput = clearComparison;
other.onreset = () => {
  setOtherLocation('');
  receiveB = false;
  overlayIndex = 0;
  clearComparison();
  firstBody.value = secondBody.value = '';
  orb.value = '5';
};
other.onsubmit = event => {
  event.preventDefault();
  const instant = new Date(otherDate.value+'T'+otherTime.value+'+08:00');
  comparisonPositions = atInstant(instant);
  otherAxes = otherCity.value ? chartAxes(instant,Number(otherLat.value),Number(otherLon.value)) : null;
  renderComparison();
  renderOverlay();
};
byId('compareNow').onclick = () => {
  [otherDate.value,otherTime.value] = Motion.local(Date.now()).split(' ');
  other.requestSubmit();
};

function renderComparison() {
  if (!comparisonPositions) return;
  const pick = (list,filter) => filter.value === '' ? list : [list[Number(filter.value)]];
  const left = pick(positions,firstBody);
  const right = pick(comparisonPositions,secondBody);
  const matches = [];
  for (const a of left) {
    for (const b of right) {
      const pair = findAspect(a,b,Number(orb.value));
      if (pair) matches.push(pair);
    }
  }
  matches.sort((a,b)=>a.deviation-b.deviation);
  const dates = byId('dates');
  dates.replaceChildren();
  for (const [title,date,time] of [['甲',dateField,timeField],['乙',otherDate,otherTime]]) {
    const tag = document.createElement('span');
    tag.textContent = title+' · '+date.value+' '+time.value;
    dates.append(tag);
  }
  const count = left.length*right.length;
  const list = byId('crossPairs');
  list.replaceChildren();
  byId('pairCount').textContent = '对照 '+count+' 组，符合 '+matches.length+' 组。'+
    (matches.length ? '左为甲盘，右为乙盘。' : '可切换天体或放宽偏差。');
  function cell(title,text) {
    const node = document.createElement('span');
    const strong = document.createElement('b');
    strong.textContent = title;
    node.append(strong,text);
    return node;
  }
  for (const {a,b,name,angle,deviation} of matches) {
    const row = document.createElement('div');
    row.append(cell(a.name,zodiac(a.longitude)),cell(name+' '+angle.toFixed(2)+'°','偏差 '+deviation.toFixed(2)+'°'),cell(b.name,zodiac(b.longitude)));
    list.append(row);
  }
  byId('comparison').hidden = false;
}

// Use the same apparent longitude as the wheel. Near the anniversary
// the signed difference increases through zero, including at 360°/0°.
// Mean tropical periods center the search. The actual time comes from the ephemeris.
const returnPeriods = {Sun:365.2422, Moon:27.321582};
function returnTime(start, longitude, count, body='Sun') {
  const center = start + count * returnPeriods[body] * day;
  let lo = center - 3 * day, hi = center + 3 * day;
  const delta = ms => {
    const vector = Astronomy.GeoVector(body, new Date(ms), true);
    return (Astronomy.Ecliptic(vector).elon - longitude + 540) % 360 - 180;
  };
  if (!(delta(lo) < 0 && delta(hi) >= 0)) return null;
  while (hi - lo > 100) {
    const mid = (lo + hi) / 2;
    if (delta(mid) < 0) lo = mid;
    else hi = mid;
  }
  // Compare the actual chart minutes, including when the root is near :30.
  const before = Math.floor((lo + hi) / 120000) * 60000;
  const after = before + 60000;
  return Math.abs(delta(before)) <= Math.abs(delta(after)) ? before : after;
}

const solarReturn = byId('solarReturn');
const returnCount = byId('returnCount');
const applyReturn = byId('applyReturn');
let returnStamp = '';
let returnBody = 'Sun';
const savedCounts = {Sun:'1',Moon:'1'};
function selectReturn(body) {
  savedCounts[returnBody] = returnCount.value;
  returnBody = body;
  const moon = body === 'Moon';
  byId('sunMode').setAttribute('aria-pressed', String(!moon));
  byId('moonMode').setAttribute('aria-pressed', String(moon));
  byId('sunNote').hidden = moon;
  byId('moonNote').hidden = !moon;
  returnCount.max = moon ? '2687' : '201';
  returnCount.value = savedCounts[body];
  updateReturn();
}
byId('sunMode').onclick = () => selectReturn('Sun');
byId('moonMode').onclick = () => selectReturn('Moon');

function returnAt(count) {
  const start = Date.parse(dateField.value + 'T' + timeField.value + '+08:00');
  const longitude = positions[returnBody==='Sun' ? 0 : 1].longitude;
  return returnTime(start, longitude, count, returnBody);
}

byId('upcoming').onclick = () => {
  const start = Date.parse(dateField.value + 'T' + timeField.value + '+08:00');
  const nowMs = Date.now();
  // Start one cycle early so the variable orbital speed cannot skip a return.
  let count = Math.max(1, Math.floor((nowMs-start)/(returnPeriods[returnBody]*day)));
  while (count < Number(returnCount.max) && returnAt(count) <= nowMs) count++;
  returnCount.value = count;
  updateReturn();
};
function updateReturn() {
  const count = returnCount.valueAsNumber;
  const output = byId('returnResult');
  returnStamp = '';
  applyReturn.disabled = true;
  byId('earlierReturn').disabled = !(count > 1);
  byId('laterReturn').disabled = true;
  if (!returnCount.validity.valid) {
    output.textContent = '请输入 1 至 ' + returnCount.max + ' 之间的整数。';
    return;
  }
  const target = positions[returnBody==='Sun' ? 0 : 1];
  const ms = returnAt(count);
  if (ms === null || Motion.local(ms).slice(0,10) > otherDate.max) {
    output.textContent = '星盘只支持到 2100 年底，请减少次数或选择更早的甲盘日期。';
    return;
  }
  returnStamp = Motion.local(ms);
  const stamp = document.createElement('strong');
  stamp.textContent = returnStamp;
  output.replaceChildren(stamp, '北京时间 · ' + target.name + ' ' + zodiac(target.longitude));
  applyReturn.disabled = false;
  byId('laterReturn').disabled = count >= Number(returnCount.max) || (returnStamp.startsWith('2100') && Motion.local(returnAt(count+1)).slice(0,10) > otherDate.max);
}
byId('solarLink').onclick = () => {
  byId('compare').open = true;
  solarReturn.open = true;
};
solarReturn.ontoggle = () => { if (solarReturn.open) updateReturn(); };
returnCount.oninput = updateReturn;
byId('earlierReturn').onclick = () => { returnCount.stepDown(); updateReturn(); };
byId('laterReturn').onclick = () => { returnCount.stepUp(); updateReturn(); };
applyReturn.onclick = () => {
  if (!returnStamp) return;
  [otherDate.value, otherTime.value] = returnStamp.split(' ');
  clearComparison();
  other.requestSubmit();
  if (!byId('comparison').hidden) byId('comparison').scrollIntoView({block:'start'});
};

// Astronomy Engine 2.1.19 (MIT). Use the wheel's UTC+8 and apparent longitude.
// Each body moves forward by less than one 30-degree sign per day.
function signChanges(year, month) {
  const start = Date.UTC(year,month,1)/60000 - 480;
  const end = Date.UTC(year,month+1,1)/60000 - 480;
  const events = [];
  for (const index of [0,1]) {
    const signAt = minute => {
      const vector = Astronomy.GeoVector(bodies[index][0],new Date(minute*60000),true);
      return Math.floor(Astronomy.Ecliptic(vector).elon / 30);
    };
    // Include changes at 00:00, but leave next month's midnight to that month.
    let previous = signAt(start-1);
    for (let last=start+1439; last<end; last+=1440) {
      const sign = signAt(last);
      if (sign === previous) continue;
      let lo = last-1440, hi = last;
      while (hi-lo > 1) {
        const mid = Math.floor((lo+hi)/2);
        if (signAt(mid) === previous) lo = mid;
        else hi = mid;
      }
      events.push({ms:hi*60000,index,previous,sign});
      previous = sign;
    }
  }
  return events.sort((a,b)=>a.ms-b.ms);
}

const ingress = byId('ingress');
const chartMonthIndex = () => {
  const [year,month] = dateField.value.split('-').map(Number);
  return year*12+month-1;
};
let displayedMonth;
function showMonth(value) {
  const year = Math.floor(value/12), month = value%12;
  const list = byId('entries');
  if (value !== displayedMonth) {
    const events = signChanges(year,month);
    displayedMonth = value;
    byId('monthLabel').textContent = year+' 年 '+(month+1)+' 月';
    byId('prevMonth').disabled = value === 1900*12;
    byId('nextMonth').disabled = value === 2100*12+11;
    list.replaceChildren();
    for (const {ms,index,previous,sign} of events) {
      const button = document.createElement('button');
      button.value = Motion.local(ms);
      const stamp = document.createElement('span');
      stamp.textContent = button.value.slice(5).replace('-','/');
      const body = document.createElement('strong');
      body.textContent = bodies[index][1];
      if (index===0) button.className = 'sunEntry';
      button.append(stamp,body,signs[previous]+' → '+signs[sign]);
      button.onclick = () => {
        selected = index;
        jumpTo(ms);
        byId('status').scrollIntoView({block:'start'});
        byId('bodies').children[index].focus({preventScroll:true});
      };
      list.append(button);
    }
  }
  const current = dateField.value+' '+timeField.value;
  for (const button of list.children) button.setAttribute('aria-pressed',button.value===current);
  byId('chartMonth').disabled = value===chartMonthIndex();
}
byId('ingressLink').onclick = () => { ingress.open = true; };
ingress.ontoggle = () => { if (ingress.open) showMonth(chartMonthIndex()); };
byId('prevMonth').onclick = () => showMonth(displayedMonth-1);
byId('nextMonth').onclick = () => showMonth(displayedMonth+1);
byId('chartMonth').onclick = () => showMonth(chartMonthIndex());

const balance = byId('balance');
const elements = ['火象','土象','风象','水象'];
const modes = ['基本','固定','变动'];
let groupKey = 'all';
function renderBalance() {
  const grid = byId('balanceGrid');
  const cells = [];
  // Aries starts both cycles. Each element/mode pair identifies exactly one sign.
  function cell(key, title, match, header) {
    const members = positions.filter(body => match(Math.floor(body.longitude / 30)));
    const button = document.createElement('button');
    const count = document.createElement('strong');
    count.textContent = members.length;
    button.append(title,count);
    button.setAttribute('aria-label',title+' · '+members.length+' 个天体');
    button.classList.toggle('groupHead',header);
    button.classList.toggle('occupied',members.length>0);
    button.dataset.key = key;
    button.onclick = () => choose(key);
    cells.push({key,button,title,members,match});
    grid.append(button);
  }
  function choose(key) {
    groupKey = key;
    const active = cells.find(c => c.key===key);
    for (const c of cells) {
      c.button.setAttribute('aria-pressed',String(c===active));
      c.button.classList.toggle('included',key!=='all' && c.key.startsWith('sign') && active.match(Number(c.key.slice(4))));
    }
    byId('balanceStatus').textContent = active.title+' · '+(active.members.length ? active.members.length+' 个天体' : '当前没有天体落入');
    const list = byId('members');
    list.replaceChildren();
    for (const body of active.members) {
      const button = document.createElement('button');
      const label = document.createElement('b');
      label.textContent = body.name;
      button.append(label,zodiac(body.longitude));
      button.onclick = () => {
        selected = body.index;
        refresh();
        byId('pairTitle').tabIndex = -1;
        byId('pairTitle').focus();
        byId('pairTitle').scrollIntoView({block:'start'});
      };
      list.append(button);
    }
  }
  grid.replaceChildren();
  cell('all','全部',()=>true,true);
  modes.forEach((name,m)=>cell('mode'+m,name,s=>s%3===m,true));
  elements.forEach((name,e)=>{
    cell('element'+e,name,s=>s%4===e,true);
    modes.forEach((_,m)=>{
      const index = signs.findIndex((_,s)=>s%4===e && s%3===m);
      cell('sign'+index,signs[index],s=>s===index,false);
    });
  });
  choose(groupKey);
}
byId('balanceLink').onclick = () => { balance.open = true; };
balance.ontoggle = () => { if (balance.open) renderBalance(); };
now();
