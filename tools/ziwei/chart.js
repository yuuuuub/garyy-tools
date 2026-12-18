'use strict';
const byId = id => document.getElementById(id);
const form = document.querySelector('form');
const board = byId('board');
const center = byId('center');
const detail = byId('detail');
const statusLine = byId('status');
const order = [3,4,5,6,2,7,1,8,0,11,10,9]; // 巳午未申在上，寅丑子亥在下
const fullName = p => p.name==='命宫' ? p.name : p.name+'宫';
const stem = p => p.heavenlyStem+p.earthlyBranch;
const starName = s => s.name+(s.mutagen?'化'+s.mutagen:'');
function add(parent,tag,text){
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}

function draw(chart){
  const palaces=chart.palaces;
  const buttons=[];
  const changes=palaces.flatMap(p=>[...p.majorStars,...p.minorStars].filter(s=>s.mutagen).map(starName));
  function select(i){
    const p=palaces[i];
    const at=offset=>palaces[(i+offset)%12];
    buttons.forEach((btn,j)=>{
      btn.setAttribute('aria-pressed',String(i===j));
      btn.classList.toggle('related',[4,6,8].includes(Math.abs(i-j)));
    });
    center.replaceChildren();
    add(center,'small',chart.fiveElementsClass+' · '+chart.time);
    add(center,'strong',fullName(p));
    add(center,'span','对宫 · '+fullName(at(6)));
    add(center,'span','三合 · '+at(4).name+'、'+at(8).name);
    const jump=add(center,'a','查看星曜 ↓');
    jump.href='#detail';
    detail.replaceChildren();
    add(detail,'h2',fullName(p)+' · '+stem(p)+(p.isBodyPalace?'（身宫）':''));
    const list=add(detail,'dl','');
    function row(title,value){
      add(list,'dt',title);
      add(list,'dd',value||'无');
    }
    row('主星',p.majorStars.map(s=>starName(s)+(s.brightness?'（'+s.brightness+'）':'')).join('、')||'空宫');
    row('辅星',p.minorStars.map(starName).join('、'));
    row('杂曜',p.adjectiveStars.map(s=>s.name).join('、'));
    row('大限',p.decadal.range.join(' 至 ')+' 岁');
    row('全盘四化',changes.join('、'));
    row('命主 / 身主',chart.soul+' / '+chart.body);
  }
  board.replaceChildren(center);
  for(const i of order){
    const p=palaces[i];
    const button=add(board,'button','');
    buttons[i]=button;
    add(button,'small',stem(p)+(p.isBodyPalace?' · 身':''));
    add(button,'b',p.name);
    add(button,'span',p.majorStars.map(s=>s.name).join(' ')||'空宫');
    button.setAttribute('aria-controls','detail');
    button.onclick=()=>select(i);
  }
  select(palaces.findIndex(p=>p.name==='命宫'));
}

function clearChart(){
  board.replaceChildren(center);
  center.replaceChildren();
  detail.replaceChildren();
  byId('result').hidden=true;
  statusLine.textContent='填写日期和时间后排盘，或先看看示例。';
}
function calculate(example){
  clearChart();
  const hour=Number(byId('clock').value.slice(0,2));
  try{
    const chart=iztro.astro.bySolar(byId('birth').value,Math.floor((hour+1)/2),byId('gender').value,true,'zh-CN');
    draw(chart);
    statusLine.textContent=(example?'示例 · ':'')+chart.lunarDate+' · '+chart.time+' · '+chart.gender+'盘';
    byId('result').hidden=false;
  }catch(error){
    statusLine.textContent='排盘失败，请检查日期或刷新页面重试。';
    console.error(error);
  }
}
form.oninput=clearChart;
form.onreset=clearChart;
form.onsubmit=e=>{e.preventDefault();calculate(false)};
byId('example').onclick=()=>{
  byId('birth').value='2000-01-01';
  byId('clock').value='12:00';
  byId('gender').value='女';
  calculate(true);
};
byId('example').click();
