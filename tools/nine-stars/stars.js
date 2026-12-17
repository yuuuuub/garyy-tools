'use strict';
const get = id => document.getElementById(id);
const form = document.querySelector('form');
const date = get('date');
const time = get('time');
const grid = get('grid');
const layout = [4,9,2,3,5,7,8,1,6];
const stars = Array.from({length:9}, (_,i) => NineStar.fromIndex(i));
const label = star => star.getNumber()+star.getColor();
const nameOf = n => stars[n-1].getPositionDesc();
const offset = n => (n+4)%9;
const fly = (center,n) => stars[(center.getIndex()+offset(n))%9];
let yearStar, monthStar, selected = 5, north = false;

function select(n) {
  selected = n;
  for (const button of grid.children) button.setAttribute('aria-pressed',Number(button.value)===n);
  const palace = stars[n-1];
  get('place').textContent = nameOf(n)+(n===5?'':' · '+palace.getPosition()+'宫')+' · 洛书数 '+n;
  const comparison = get('comparison');
  comparison.replaceChildren();
  for (const [title,center] of [['年星',yearStar],['月星',monthStar]]) {
    const star = fly(center,n);
    const row = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = label(star)+' · '+star.getNameInXuanKong();
    row.append(title,name,'属'+star.getWuXing());
    comparison.append(row);
  }
  const route = Array.from({length:offset(n)+1},(_,i)=>nameOf((4+i)%9+1));
  get('flight').textContent = n===5 ? '飞布起点 · 年星和月星分别从这里出发。' :
    '从中宫顺飞 '+offset(n)+' 步 · '+route.join(' → ');
}

function draw() {
  get('rotate').textContent = north?'改为南在上':'改为北在上';
  get('legend').textContent = (north?'上北下南':'上南下北')+' · 大字为年星，小字为月星。点方位看详情。';
  grid.replaceChildren();
  for (const n of north ? layout.slice().reverse() : layout) {
    const button = document.createElement('button');
    button.value = n;
    const year = document.createElement('strong');
    year.textContent = label(fly(yearStar,n));
    const month = document.createElement('small');
    month.textContent = '月 · '+label(fly(monthStar,n));
    button.append(nameOf(n),year,month);
    button.onclick = () => select(n);
    grid.append(button);
  }
  select(selected);
}

function jump(stamp) {
  date.value = stamp.slice(0,10);
  time.value = stamp.slice(11,19);
  calculate();
}

function calculate() {
  if (!form.reportValidity()) return;
  const parts = (date.value+'-'+time.value.padEnd(8,':00')).split(/[-:]/).map(Number);
  const lunar = Solar.fromYmdHms(...parts).getLunar();
  yearStar = lunar.getYearNineStar(3);
  monthStar = lunar.getMonthNineStar(3);
  const current = lunar.getPrevJie();
  const next = lunar.getNextJie();
  const previous = current.getSolar().next(-1).getLunar().getPrevJie();
  for (const [id,jie] of [['prev',previous],['next',next]]) {
    const stamp = jie.getSolar().toYmdHms();
    get(id).disabled = stamp.slice(0,10)<date.min || stamp.slice(0,10)>date.max;
    get(id).onclick = () => jump(stamp);
  }
  get('period').textContent = lunar.getYearInGanZhiExact()+'年 · '+lunar.getMonthInGanZhiExact()+'月';
  get('status').textContent = '本月始于'+current.getName()+' · '+current.getSolar().toYmdHms();
  draw();
  get('result').hidden = false;
}

get('rotate').onclick = () => {north=!north; draw()};
form.oninput = () => {
  get('result').hidden = true;
  get('prev').disabled = get('next').disabled = true;
  get('status').textContent = '时间已更改，请重新排盘。';
};
form.onsubmit = e => {e.preventDefault(); calculate()};
get('now').onclick = () => jump(new Date(Date.now()+8*3600000).toISOString());
get('now').click();
