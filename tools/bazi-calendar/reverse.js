'use strict';

// Calendar and sexagenary cycle data: 6tail/lunar-javascript 1.7.9 (MIT).
const lookup = document.querySelector('#lookup');
const reverse = document.querySelector('#reverse');
const pairsInput = document.querySelector('#pairs');
const rule = document.querySelector('#rule');
const hits = document.querySelector('#hits');
const report = document.querySelector('#report');
const minuteText = m => [Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');

function searchPillars(pairs, sect) {
  const [year,,day,hour] = pairs;
  const target = pairs.join(' ');
  const branch = LunarUtil.ZHI.indexOf(hour[1])-1;
  // Split Zi at midnight. The civil date changes even when the day pillar does not.
  const slots = branch===0 ? [[0,59],[1380,1439]] : [[branch*120-60,branch*120+59]];
  const found = [];
  const yearIndex = LunarUtil.getJiaZiIndex(year);
  const dayIndex = LunarUtil.getJiaZiIndex(day);
  const msDay = 86400000;
  // 1984 was a Jia-Zi year. Include January and early February of the following year.
  for(let y=1900; y<=2099; y++){
    if ((y-4)%60 !== yearIndex) continue;
    const start = Date.UTC(Math.max(1901,y),0,1);
    const end = Math.min(Date.UTC(y+1,1,10), Date.UTC(2100,0,1));
    const jan = Solar.fromYmd(Math.max(1901,y),1,1).getLunar();
    const base = LunarUtil.getJiaZiIndex(jan.getDayInGanZhiExact2());
    for(const [lo,hi] of slots){
      const advance = sect===1 && lo===1380 ? 1 : 0;
      const offset = (dayIndex-base-advance+60)%60;
      for(let ms=start+offset*msDay; ms<end; ms+=60*msDay){
        const date = new Date(ms).toISOString().slice(0,10);
        const parts = date.split('-').map(Number);
        function matches(minute) {
          const chart = Solar.fromYmdHms(...parts,Math.floor(minute/60),minute%60,0).getLunar().getEightChar();
          chart.setSect(sect);
          return chart.toString()===target;
        }
        // Within one slot, only a solar term can change the chart, at most once.
        const first=matches(lo), last=matches(hi);
        if(!first && !last) continue;
        let from=lo, to=hi;
        if(first!==last){
          let left=lo, right=hi;
          while(right-left>1){
            const mid=Math.floor((left+right)/2);
            if(matches(mid)===first) left=mid;
            else right=mid;
          }
          if(first) to=left;
          else from=right;
        }
        found.push({date,from,to});
      }
    }
  }
  return found.sort((a,b)=>a.date.localeCompare(b.date)||a.from-b.from);
}

let lastSearch;
function clearMatches(){
  if (!pairsInput.value) lastSearch=null;
  hits.replaceChildren();
  report.textContent='';
}
reverse.oninput=()=>{
  clearMatches();
  reading.hidden=true;
};
reverse.onreset=()=>{
  lastSearch=null;
  clearMatches();
};
form.addEventListener('input',clearMatches);
form.addEventListener('reset',()=>reverse.reset());
document.querySelector('#sample').addEventListener('click',clearMatches);
reverse.onsubmit=event=>{
  event.preventDefault();
  withCalendar(runLookup);
};

function runLookup(){
  clearMatches();
  const value=pairsInput.value.replace(/[\s,，、·]+/g,'');
  if(value.length!==8){
    report.textContent='请按年月日时顺序输入八个干支字，可用空格分隔。';
    return;
  }
  const pairs=value.match(/../g);
  const invalid=pairs.findIndex(pair=>!LunarUtil.JIA_ZI.includes(pair));
  if(invalid!==-1){
    report.textContent='年月日时'[invalid]+'柱「'+pairs[invalid]+'」不在六十甲子中，请检查干支。';
    return;
  }
  const sect=Number(rule.value);
  const key=pairs.join(' ')+sect;
  if(lastSearch?.key!==key) lastSearch={key,matches:searchPillars(pairs,sect)};
  const {matches}=lastSearch;
  report.textContent=matches.length ? '找到 '+matches.length+' 个时段 · 点选一行，用起始分钟排盘核对。' :
    '此范围内未找到匹配时段。请检查四柱顺序或切换换日规则。';
  for(const {date,from,to} of matches){
    const button=document.createElement('button');
    const stamp=document.createElement('strong');
    stamp.textContent=date;
    button.append(stamp,minuteText(from)+' – '+minuteText(to));
    button.onclick=()=>{
      dateField.value=date;
      timeField.value=minuteText(from);
      document.querySelector('#sect').value=sect;
      calculate();
      for(const row of hits.children) row.setAttribute('aria-pressed',row===button);
      reading.scrollIntoView({block:'start'});
    };
    hits.append(button);
  }
};

document.querySelector('#example').onclick=()=>{
  reading.hidden=true;
  pairsInput.value='乙酉 戊子 辛巳 壬辰';
  reverse.requestSubmit();
};
document.querySelector('#find').onclick=()=>{
  lookup.open=true;
  pairsInput.value=result;
  rule.value=document.querySelector('#sect').value;
  reverse.requestSubmit();
  lookup.scrollIntoView({block:'start'});
};
