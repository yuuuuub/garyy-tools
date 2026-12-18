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

function show(i){
  records.forEach((r,n)=>r.cell.setAttribute('aria-pressed',n===i))
  const r=records[i],l=r.lunar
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
