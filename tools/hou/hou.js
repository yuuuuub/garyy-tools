'use strict';
// Tyme numbers its cycle from the preceding winter solstice.
const notes = [
  ['泥土封冻，蚯蚓蜷曲在土里。','古人记下麋鹿脱角的时节。','地下阳气萌动，泉水似有暖意。'],
  ['古人认为大雁感知阳气，开始向北。乡，通“向”。','喜鹊衔枝，在高树上修巢。','雄雉开始鸣叫。雊，读 gòu。'],
  ['母鸡开始孵育后代。','鹰隼等猛禽加紧捕食。','水面下的冰层越结越厚。'],
  ['东风带来暖意，河冰渐渐融化。','冬眠的小虫在地下苏醒。','鱼儿游近水面，碎冰仿佛背在身上。'],
  ['水獭把捕来的鱼摆在岸上，形似陈列祭品。','候鸟大雁开始北归。','枝条与泥土间冒出嫩芽。'],
  ['桃花初放。华，在这里指开花。','黄鹂开声，在林间鸣唱。','鹰渐少见，鸠鸟渐多，古人想象二者相化。'],
  ['燕子从南方飞回。玄鸟是燕子的古称。','春雷开始响起。','雷雨中开始见到闪电。'],
  ['桐树绽开第一批花。','田鼠藏身，鴽鸟出现，古人以变化相喻。','雨后天空开始出现彩虹。'],
  ['水面长出浮萍。','鸠鸟振动翅膀，梳理羽毛。','戴胜鸟飞落到桑树上。'],
  ['田间传来蝼蝈的叫声。','蚯蚓钻出松暖的泥土。','王瓜的藤蔓开始生长。'],
  ['苦菜抽薹开花。','喜凉的草渐渐枯萎。','麦子进入收获季，故称麦秋。'],
  ['小螳螂从卵鞘中孵出。','伯劳鸟开始鸣叫。鵙，读 jú。','善于模仿鸟鸣的反舌鸟逐渐安静。'],
  ['鹿角开始脱落，与冬至的麋角解相对。','树上传来蝉鸣。蜩，读 tiáo。','半夏这种草本植物开始生长。'],
  ['迎面吹来的风已有暑气。','蟋蟀移到墙边阴凉处。','幼鹰开始练习扑击猎物。'],
  ['萤火虫出现在腐草间，古人以为它由草变化而来。','土壤湿润，天气闷热。溽，读 rù。','时常有大雨降下。'],
  ['风里开始有一丝凉意。','清晨的水汽在草叶上凝成露珠。','秋蝉开始鸣叫。'],
  ['鹰把猎物陈列起来，古人看作祭礼。','暑气渐退，天地间生出肃静的秋意。','谷物开始成熟。登，有丰收之意。'],
  ['鸿雁从北方飞来。','燕子启程南归。','群鸟储备过冬食物。羞，通“馐”。'],
  ['雷声渐渐沉寂。','小虫用泥土封住洞口，准备越冬。','一些浅水处开始干涸。'],
  ['后来的雁群像宾客一样陆续抵达。','雀鸟少见而水边多蛤，古人想象雀化为蛤。','菊花绽放，秋野点起一片金黄。'],
  ['豺陈列捕获的猎物，形似祭祀。','草木变黄，叶子飘落。','蛰居的小虫低头伏藏。'],
  ['水面开始结薄冰。','地表土壤开始冻结。','雉鸟藏匿，水中大贝显现，古人将二者相联。'],
  ['雨后彩虹渐难见到。','古人以天地之气上下分离描写深冬将至。','万物收敛，进入冬藏。'],
  ['古称鹖鴠的寒号虫停止鸣叫。','老虎进入交配期。','名叫荔挺的草在寒冬中抽出新芽。']
];
const get = id => document.getElementById(id);
const pad = n => String(n).padStart(2,'0');
const labels = ['初候','二候','三候'];
const seasons = ['春','夏','秋','冬'];
const angle = i => (270 + i*15)%360;
const supported = stamp => stamp >= '1901' && stamp < '2100';
function stampOf(item) {
  const t=item.getJulianDay().getSolarTime();
  return t.getYear()+'-'+pad(t.getMonth())+'-'+pad(t.getDay())+'T'+
    [t.getHour(),t.getMinute(),t.getSecond()].map(pad).join(':');
}
function termAt(year,i){
  const t=Tyme.SolarTerm.fromIndex(year,i);
  return {name:t.getName(),start:stampOf(t),index:t.getIndex(),year:t.getYear()};
}
function jump(stamp) {
  get('date').value=stamp.slice(0,10);
  get('time').value=stamp.slice(11);
  render();
}
function bind(button,stamp){
  button.disabled=!supported(stamp);
  button.onclick=()=>jump(stamp);
  button.title=stamp.replace('T',' ');
}
function label(button,text){
  const small=document.createElement('small');
  small.textContent=text;
  button.append(small);
}
// Tyme 1.5.6 SolarDay.getDogDay/getNineDay (MIT). Index 0 is the
// December solstice preceding the requested solar-term year.
const winterStart = y => Tyme.SolarTerm.fromIndex(y+1,0).getSolarDay();
const ymd = d => d.getYear()+'-'+pad(d.getMonth())+'-'+pad(d.getDay());
const ranges = new Map();
function periods(y,winter){
  const key = y+(winter?'cold':'hot');
  if(ranges.has(key)) return ranges.get(key);
  const start = winter ? winterStart(y) : Tyme.SolarTerm.fromIndex(y,12).getSolarDay().next(20);
  const result = [];
  // The third Geng day is 20–29 days after the summer solstice.
  // Once found, jump by whole periods instead of looking up every day.
  let d=start;
  if(!winter) {
    for(let i=0;i<9 && !d.getDogDay();i++) d=d.next(1);
  }
  for(let i=0;i<(winter?9:3);i++){
    const stage=winter?d.getNineDay():d.getDogDay();
    let length=winter?9:10;
    if(!winter && i===1 && d.next(10).getDogDay().getDayIndex()===10) length=20;
    result.push({name:stage.getName(),from:ymd(d),to:ymd(d.next(length-1)),length});
    d=d.next(length);
  }
  ranges.set(key,result);
  return result;
}
let cycleDate;
function showCycles(date){
  if(date===cycleDate) return;
  cycleDate=date;
  const y=Number(date.slice(0,4));
  const winter = date<=ymd(winterStart(y-1).next(80)) ? y-1 : y;
  let active='';
  for(const [id,yr] of [['hot',y],['cold',winter]]){
    const stages=periods(yr,id==='cold');
    const total=stages.reduce((sum,t)=>sum+t.length,0);
    get(id+'Title').textContent=(id==='hot'?yr+' 年三伏':yr+' – '+(yr+1)+' 年数九')+' · '+total+' 天';
    const grid=get(id);
    stages.forEach(({name,from,to,length},i)=>{
      const button=grid.children[i]||document.createElement('button');
      if(!button.parentNode) grid.append(button);
      const selected=from<=date && date<=to;
      if(selected) active=name+'第 '+(1+(Date.parse(date)-Date.parse(from))/86400000)+' 天';
      button.replaceChildren(name);
      label(button,from.slice(5).replace('-','/')+' – '+to.slice(5).replace('-','/'));
      button.disabled=!supported(from);
      button.setAttribute('aria-pressed',String(selected));
      button.setAttribute('aria-label',name+' '+from+' 至 '+to+'，共 '+length+' 天');
      button.onclick=()=>jump(from+'T'+get('time').value.padEnd(8,':00'));
    });
  }
  get('cycleDay').textContent=active||'查看起止日期';
}
let year, terms;
function render(){
  const date=get('date'), time=get('time');
  if(!date.reportValidity() || !time.reportValidity()) return;
  const stamp=date.value+'T'+time.value.padEnd(8,':00');
  const y=Number(date.value.slice(0,4));
  if(y!==year){
    year=y;
    terms=Array.from({length:26},(_,i)=>termAt(year,i));
    get('year').textContent=year+' 年';
    get('terms').replaceChildren();
    for(const t of terms.slice(1,25)){
      const button=document.createElement('button');
      button.append(t.name);
      label(button,t.start.slice(5,10).replace('-','/'));
      get('terms').append(button);
      bind(button,t.start);
      t.button=button;
    }
  }
  showCycles(date.value);
  const n=terms.findIndex(t=>t.start>stamp)-1;
  const term=terms[n];
  for(const t of terms) if(t.button) t.button.setAttribute('aria-pressed',t===term);
  get('prev').disabled=n===0 ? y===1901 : !supported(terms[n-1].start);
  get('prev').onclick=()=>jump(n===0?termAt(y-1,23).start:terms[n-1].start);
  get('next').disabled=!supported(terms[n+1].start);
  get('next').onclick=()=>jump(terms[n+1].start);
  const signs=term.signs??=labels.map((_,i)=>{
    const p=Tyme.Phenology.fromIndex(term.year,term.index*3+i);
    return {name:p.getName(),start:i===0?term.start:stampOf(p)};
  });
  const j=stamp>=signs[2].start?2:stamp>=signs[1].start?1:0;
  const buttons=get('signs');
  signs.forEach((s,i)=>{
    const button=buttons.children[i]||document.createElement('button');
    if(!button.parentNode) buttons.append(button);
    button.replaceChildren();
    label(button,labels[i]);
    button.append(s.name);
    label(button,s.start.slice(5,10).replace('-','/')+' '+s.start.slice(11,16));
    bind(button,s.start);
    button.setAttribute('aria-pressed',i===j);
  });
  const next=signs[j+1]||terms[n+1];
  const start=Date.parse(signs[j].start+'+08:00');
  const end=Date.parse(next.start+'+08:00');
  get('elapsed').value=(Date.parse(stamp+'+08:00')-start)/(end-start);
  get('upcoming').textContent=(j===2?'下一气':'下一候')+' · '+next.name+' · '+next.start.slice(5,16).replace('T',' ');
  const season=seasons[Math.floor((term.index+21)%24/6)];
  get('dial').style.setProperty('--angle',(angle(term.index)+j*5)+'deg');
  get('dial').querySelector('b').textContent=term.name;
  get('season').textContent=season+' · '+labels[j]+' · 黄经 '+(angle(term.index)+j*5)+'°';
  get('card').querySelector('h2').textContent=signs[j].name;
  get('gloss').textContent=notes[term.index][j];
  get('period').textContent='交节 '+term.start.replace('T',' ')+(j?'\n入候 '+signs[j].start.replace('T',' '):' · 初候开始');
}
get('date').onchange=get('time').onchange=render;
get('now').onclick=()=>jump(new Date(Date.now()+8*3600000).toISOString().slice(0,19));
get('now').click();
