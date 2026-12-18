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

// Default star order from iztro 2.7.1 util.getMutagensByHeavenlyStem (MIT, LICENSE.txt).
// The browser bundle exports astro only. Resolve the star's palace from this chart.
const flightStars = {
  甲:['廉贞','破军','武曲','太阳'], 乙:['天机','天梁','紫微','太阴'],
  丙:['天同','天机','文昌','廉贞'], 丁:['太阴','天同','天机','巨门'],
  戊:['贪狼','太阴','右弼','天机'], 己:['武曲','贪狼','天梁','文曲'],
  庚:['太阳','武曲','太阴','天同'], 辛:['巨门','太阳','文曲','文昌'],
  壬:['天梁','紫微','左辅','武曲'], 癸:['破军','巨门','太阴','贪狼']
};
function flightPaths(palaces){
  const locations=new Map();
  for(const p of palaces){
    for(const star of [...p.majorStars,...p.minorStars]) locations.set(star.name,p);
  }
  return palaces.flatMap(from=>flightStars[from.heavenlyStem].map((star,k)=>({
    from,to:locations.get(star),star,kind:'禄权科忌'[k]
  })));
}

function draw(chart){
  const palaces=chart.palaces;
  const buttons=[];
  const changes=palaces.flatMap(p=>[...p.majorStars,...p.minorStars].filter(s=>s.mutagen).map(starName));
  const paths=flightPaths(palaces);
  const trail=[];
  let inbound=false;
  let current;
  function follow(index){
    select(index);
    byId('flightTitle').focus({preventScroll:true});
    byId('flightTitle').scrollIntoView({block:'start'});
  }
  function renderPaths(){
    const palace=palaces[current];
    const matches=paths.filter(path=>(inbound?path.to:path.from)===palace);
    byId('flightTitle').textContent=fullName(palace)+' · 宫干飞化';
    byId('outward').setAttribute('aria-pressed',!inbound);
    byId('inward').setAttribute('aria-pressed',inbound);
    byId('routeNote').textContent=inbound
      ? (matches.length?'共 '+matches.length+' 项飞入，点选可追溯来源宫。':'没有飞入此宫的四化。可切换方向查看飞出。')
      : '由宫干「'+palace.heavenlyStem+'」定四化，点选可前往落宫。';
    const list=byId('paths');
    list.replaceChildren();
    for(const {from,to,star,kind} of matches){
      const self=from===to;
      const next=inbound?from:to;
      const row=add(list,self?'div':'button','');
      add(row,'b','化'+kind);
      add(row,'strong',star);
      add(row,'span',self?'本宫自化':(inbound?'来自 ':'飞入 ')+fullName(next));
      add(row,'small',self?'自化':stem(next));
      if(!self) row.onclick=()=>{
        trail.push(current);
        if(trail.length>48) trail.shift();
        follow(next.index);
      };
    }
    const back=byId('returnPalace');
    back.hidden=!trail.length;
    back.textContent=trail.length?'← 返回'+fullName(palaces[trail[trail.length-1]]):'';
  }
  byId('outward').onclick=()=>{inbound=false;renderPaths()};
  byId('inward').onclick=()=>{inbound=true;renderPaths()};
  byId('returnPalace').onclick=()=>{if(trail.length) follow(trail.pop())};
  function select(i){
    current=i;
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
    row('生年四化',changes.join('、'));
    renderPaths();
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
    button.onclick=()=>{trail.length=0;select(i)};
  }
  select(palaces.findIndex(p=>p.name==='命宫'));
}

function clearChart(){
  board.replaceChildren(center);
  center.replaceChildren();
  detail.replaceChildren();
  byId('paths').replaceChildren();
  for(const id of ['outward','inward','returnPalace']) byId(id).onclick=null;
  byId('flightTitle').textContent='宫干飞化';
  byId('routeNote').textContent=byId('returnPalace').textContent='';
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
