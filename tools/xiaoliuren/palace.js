'use strict';
// Adapted from TaiBu Core, packages/core/src/domains/xiaoliuren/calculate.ts
// Copyright (c) 2026 hhszzzz, MIT (LICENSE.txt).
const names = ['大安','留连','速喜','赤口','小吉','空亡'];
const branches = '子丑寅卯辰巳午未申酉戌亥';
const themes = ['安定','盘桓','早至','口舌','和合','落空'];
const notes = [
  '木 · 东方。取安稳静守之象，像一株已扎根的树。',
  '水 · 北方。取徘徊未定之象，像溪水在石间回旋。',
  '火 · 南方。取喜讯将至之象，像远处忽然亮起一盏灯。',
  '金 · 西方。取言语交锋之象，提醒人留意措辞。',
  '水 · 北方。取和合相助之象，像两条小溪汇向一处。',
  '土 · 中央。取音信稀少之象，也可理解为暂时留白。'
];
const prompts = [
  '眼下有哪些安排已经运转得很好，值得原样保留？',
  '反复搁置的那件事，还在等谁的一句话或哪一份资料？',
  '若期待的消息今天就到，你想先做哪件事？',
  '下一次开口之前，能否先用自己的话复述对方的意思？',
  '把眼前的事分成两份，哪一份可以邀请朋友一起做？',
  '如果计划临时取消，你最想把空出来的时间留给什么？'
];
const get = id => document.getElementById(id);
const form = document.querySelector('form');
const fields = [...document.querySelectorAll('#counts input')];
let timed = true;

function trace(counts) {
  let position = 0;
  return counts.map(count => {
    const start = position;
    position = (start + count - 1) % 6;
    return {start,count,position};
  });
}

function browse(i) {
  [...get('guide').children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  get('entry').textContent = names[i]+' · '+notes[i];
}
names.forEach((name,i)=>{
  const b=document.createElement('button');
  b.textContent=name;
  b.onclick=()=>browse(i);
  get('guide').append(b);
});
browse(0);

function clearReading(){
  get('status').textContent='';
  get('result').hidden=true;
  get('steps').replaceChildren();
  get('explain').textContent='';
  get('route').replaceChildren();
  get('answer').querySelector('h2').textContent='';
  get('answer').querySelector('p').textContent='';
}

function render(counts,labels) {
  const steps = trace(counts);
  const grid = get('steps');
  grid.replaceChildren();
  function view(i){
    const {start,count,position} = steps[i];
    [...grid.children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    const laps = Math.floor((count-1)/6);
    const rest = (count-1)%6;
    const route=Array.from({length:rest+1},(_,k)=>names[(start+k)%6]);
    get('explain').textContent='从'+names[start]+'数起，起点算一。'+
      (laps?'绕行 '+laps+' 圈。':'')+(rest?'再走 '+rest+' 步。':'停在起点。');
    get('route').replaceChildren(...route.map(palace=>{
      const node=document.createElement('li');
      node.textContent=palace;
      return node;
    }));
    browse(position);
  }
  steps.forEach(({position,count},i)=>{
    const button=document.createElement('button');
    const name=document.createElement('strong');
    name.textContent=names[position];
    button.append(labels[i]+' · '+count,name);
    button.onclick=()=>view(i);
    grid.append(button);
  });
  view(2);
  const final=steps[2].position;
  get('answer').querySelector('h2').textContent=names[final]+' · '+themes[final];
  get('answer').querySelector('p').textContent=prompts[final];
  get('result').hidden=false;
}

form.onsubmit=e=>{
  e.preventDefault();
  if (!timed) {
    get('status').textContent='三数起课 · 点选任一步查看数法';
    render(fields.map(input=>Number(input.value)),['一','二','三']);
    return;
  }
  if(typeof Solar==='undefined'){
    get('status').textContent='历法未能载入，请刷新重试，或切换到三数起课。';
    return;
  }
  const lunar=Solar.fromYmd(...get('date').value.split('-').map(Number)).getLunar();
  const hour=Number(get('time').value.slice(0,2));
  const branch=Math.floor((hour+1)/2)%12;
  const advance=lunar.getMonth()<0 && get('leap').value==='advance';
  const month=Math.abs(lunar.getMonth())+Number(advance);
  get('status').textContent='农历'+lunar.toString()+' · '+branches[branch]+'时'+(advance?' · 闰月加一':'')+'。点选任一步查看数法。';
  render([month,lunar.getDay(),branch+1],['月','日','时']);
};
function example(){
  if (timed) {
    const now=new Date(Date.now()+8*3600000).toISOString();
    get('date').value=now.slice(0,10);
    get('time').value=now.slice(11,16);
  } else {
    fields.forEach((input,i)=>input.value=[3,8,12][i]);
  }
  form.requestSubmit();
}
function mode(clock){
  if(timed===clock) return;
  timed=clock;
  clearReading();
  get('clock').setAttribute('aria-pressed',timed);
  get('numbers').setAttribute('aria-pressed',!timed);
  get('calendar').disabled=get('calendar').hidden=!timed;
  get('counts').disabled=get('counts').hidden=timed;
  get('sample').textContent=timed?'此刻':'试用示例';
}
get('clock').onclick=()=>mode(true);
get('numbers').onclick=()=>mode(false);
form.oninput=clearReading;
form.onreset=()=>{clearReading();browse(0)};
get('sample').onclick=example;
example();
