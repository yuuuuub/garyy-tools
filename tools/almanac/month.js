'use strict'
const byId=id=>document.getElementById(id)
const year=byId('year'),month=byId('month'),act=byId('act'),kind=byId('kind'),weekend=byId('weekend')
for(let y=1901;y<=2099;y++) year.add(new Option(y+'年',y))
for(let m=1;m<=12;m++) month.add(new Option(m+'月',m))
for(const name of '嫁娶 纳采 订盟 入宅 移徙 安床 修造 动土 安门 开市 交易 立券 纳财 出行 会亲友 祭祀 祈福 入学 栽种 理发 扫舍'.split(' ')) act.add(new Option(name,name))

let records=[]
const beijingDate=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
function loadMonth(y,m,preferred){
  year.value=y
  month.value=m
  byId('prev').disabled=y===1901&&m===1
  byId('next').disabled=y===2099&&m===12
  const days=byId('days')
  days.replaceChildren()
  const today=beijingDate()
  const count=new Date(Date.UTC(y,m,0)).getUTCDate()
  records=Array.from({length:count},(_,i)=>{
    const solar=Solar.fromYmd(y,m,i+1)
    const lunar=solar.getLunar()
    const week=solar.getWeek()
    const date=lunar.getMonthInChinese()+'月'+lunar.getDayInChinese()
    const notes=[...lunar.getFestivals(),lunar.getJieQi()].filter(Boolean)
    const caption=notes.find(x=>x.length<=3)||(lunar.getDay()===1?date.slice(0,-2):lunar.getDayInChinese())
    const cell=document.createElement('button')
    if(solar.toYmd()===today) cell.setAttribute('aria-current','date')
    if(week===0||week===6) cell.className='weekend'
    if(!i) cell.style.gridColumnStart=(week+6)%7+1
    cell.innerHTML=`<b>${i+1}</b><small>${caption}</small>`
    cell.onclick=()=>show(i)
    days.append(cell)
    // Most days only need a caption until a filter or the detail view requests a list.
    let yi,ji
    return {cell,lunar,week,date,notes,solar,
      get 宜(){return yi??=lunar.getDayYi()},
      get 忌(){return ji??=lunar.getDayJi()}}
  })
  filter(preferred)
}

function filter(preferred){
  kind.disabled=!act.value
  const active=act.value||weekend.checked
  byId('reset').hidden=!active
  let matches=0,first=-1
  records.forEach((r,i)=>{
    const match=(!weekend.checked||[0,6].includes(r.week))&&(!act.value||r[kind.value].includes(act.value))
    if(match){
      matches++
      if(first<0) first=i
    }
    r.cell.classList.toggle('hit',Boolean(active&&match))
    r.cell.setAttribute('aria-label',r.solar.toYmd()+' 农历'+r.date+(active&&match?' 符合筛选':''))
  })
  const term=(act.value?kind.value+act.value:'')+(weekend.checked?' 周末':'')
  byId('summary').textContent=active?term+' · '+matches+' 天符合'+(matches?'，圆点标记':'，可换月或调整筛选'):'点选日期查看当日宜忌，或选择事项筛选。'
  const selected=records.findIndex(r=>r.cell.getAttribute('aria-pressed')==='true')
  const keep=selected>=0&&(!active||records[selected].cell.classList.contains('hit'))
  show(preferred??(keep?selected:Math.max(0,first)))
}

const hours=byId('hours'),hourAct=byId('hourAct'),slots=byId('slots')
let selectedDay,periods,selectedSlot=0
hours.ontoggle=()=>{if(hours.open) loadHours()}

function loadHours(){
  const saved=hourAct.value
  const items=new Set()
  periods=selectedDay.lunar.getTimes().map(time=>{
    const yi=time.getYi(),ji=time.getJi()
    for(const item of [...yi,...ji]) if(item!=='无') items.add(item)
    return {time,yi,ji}
  })
  hourAct.replaceChildren(new Option('全部事项',''))
  if(saved) items.add(saved)
  for(const item of items) hourAct.add(new Option(item,item))
  hourAct.value=saved
  drawHours()
}

function drawHours(){
  const query=hourAct.value
  slots.replaceChildren()
  let countYi=0,countJi=0,first=-1
  periods.forEach(({time,yi,ji},i)=>{
    const label=i===0?'早子':i===12?'晚子':time.getZhi()+'时'
    const start=time.getMinHm()
    const button=document.createElement('button')
    const good=query&&yi.includes(query),bad=query&&ji.includes(query)
    if(good) countYi++
    if(bad) countJi++
    if((good||bad)&&first<0) first=i
    const tag=good&&bad?'宜忌':good?'宜':bad?'忌':''
    button.innerHTML='<b>'+label+'</b><small>'+start+'</small>'
    if(query){
      const mark=document.createElement('span')
      mark.textContent=tag||'—'
      mark.className=good?"suitable":bad?"avoid":"unlisted"
      button.append(mark)
    }
    button.setAttribute('aria-label',label+' '+start+' 至 '+time.getMaxHm()+(query?' '+(tag?tag+query:'未列'+query):''))
    button.onclick=()=>selectHour(i)
    slots.append(button)
  })
  byId('hourStatus').textContent=query?query+' · 宜 '+countYi+' 段，忌 '+countJi+' 段，— 表示未列':'选择时段查看原条目，或按事项标出宜忌。'
  selectHour(first<0?selectedSlot:first)
}
hourAct.onchange=drawHours

function selectHour(i){
  selectedSlot=i
  Array.from(slots.children).forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)))
  const {time,yi,ji}=periods[i]
  const list=entries=>entries.map(x=>x===hourAct.value?'<mark>'+x+'</mark>':'<span>'+x+'</span>').join(' ')
  byId('hourDetail').innerHTML=`
    <div class="heading"><h2>${time.getGanZhi()}时 · ${time.getMinHm()}–${time.getMaxHm()}</h2>
    值神 · ${time.getTianShen()}（${time.getTianShenLuck()}）　冲${time.getChongDesc()} 煞${time.getSha()}</div>
    <dl><dt>宜</dt><dd>${list(yi)}</dd><dt>忌</dt><dd>${list(ji)}</dd></dl>`
}

function show(i){
  records.forEach((r,n)=>r.cell.setAttribute('aria-pressed',n===i))
  const r=records[i],l=r.lunar
  selectedDay=r
  byId('hourDate').textContent=r.solar.toYmd()
  if(hours.open) loadHours()
  const list=key=>r[key].map(x=>x===act.value?'<mark>'+x+'</mark>':'<span>'+x+'</span>').join(' ')
  byId('day').innerHTML=`
    <div class="heading"><h2>${r.solar.toYmd()}　周${'日一二三四五六'[r.week]}</h2>
    农历${r.date} · ${l.getDayInGanZhi()}日 ${r.notes.join(' · ')}</div>
    <p><span>建除 · ${l.getZhiXing()}日</span> <span>值神 · ${l.getDayTianShen()}</span> <span>冲${l.getDayChongDesc()} 煞${l.getDaySha()}</span></p>
    <dl><dt>宜</dt><dd>${list('宜')}</dd><dt>忌</dt><dd>${list('忌')}</dd></dl>`
}
function shift(offset){
  const d=new Date(Date.UTC(+year.value,+month.value-1+offset,1))
  loadMonth(d.getUTCFullYear(),d.getUTCMonth()+1)
}
byId('prev').onclick=()=>shift(-1)
byId('next').onclick=()=>shift(1)
year.onchange=month.onchange=()=>shift(0)
act.onchange=kind.onchange=weekend.onchange=()=>filter()
byId('reset').onclick=()=>{
  act.value=''
  kind.selectedIndex=0
  weekend.checked=false
  filter()
  act.focus()
}
byId('today').onclick=()=>{
  const now=new Date(Date.now()+28800000)
  loadMonth(now.getUTCFullYear(),now.getUTCMonth()+1,now.getUTCDate()-1)
}
byId('today').click()
