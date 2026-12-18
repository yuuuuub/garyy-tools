'use strict'
const get=id=>document.getElementById(id)
const year=get('year'),zone=get('zone'),list=get('list')
const signs='白羊 金牛 双子 巨蟹 狮子 处女 天秤 天蝎 射手 摩羯 水瓶 双鱼'.split(' ')
const names={solar:{total:'日全食',partial:'日偏食',annular:'日环食'},lunar:{total:'月全食',partial:'月偏食',penumbral:'半影月食'}}
const offset=()=>Number(zone.value)*3600000
const stamp=ms=>new Date(ms+offset()).toISOString().slice(0,16).replace('T',' ')
const contactTime=ms=>stamp(ms).slice(stamp(ms).startsWith(year.value)?5:0)
const label=r=>names[r.type][r.kind]
for(let y=1901;y<=2099;y++) year.add(new Option(y+'年',y))
year.value=stamp(Date.now()).slice(0,4)
let events=[]
const years=new Map()

function collect(type,search,next,start,end){
  // Begin before the boundary so the search cannot skip an eclipse already in progress.
  for(let e=search(new Date(start-86400000));+e.peak.date<end;e=next(e.peak)){
    const ms=+e.peak.date
    if(ms>=start) events.push({type,ms,kind:e.kind,data:e})
  }
}
function render(keep){
  const y=Number(year.value)
  const a=Astronomy
  const start=Date.UTC(y,0,1)-offset(),end=Date.UTC(y+1,0,1)-offset()
  get('prev').disabled=y===1901
  get('next').disabled=y===2099
  if(years.has(start)){
    events=years.get(start)
  }else{
    events=[]
    collect('solar',a.SearchGlobalSolarEclipse,a.NextGlobalSolarEclipse,start,end)
    collect('lunar',a.SearchLunarEclipse,a.NextLunarEclipse,start,end)
    events.sort((a,b)=>a.ms-b.ms)
    if(years.size>=8) years.delete(years.keys().next().value)
    years.set(start,events)
  }
  const solar=events.filter(r=>r.type==='solar').length
  get('count').textContent=`全球 · 日食 ${solar} 次，月食 ${events.length-solar} 次。点选查看详情。`
  list.replaceChildren()
  events.forEach((r,i)=>{
    const button=document.createElement('button')
    button.innerHTML=`<i aria-hidden="true" class="${r.type} ${r.kind}"></i><b>${label(r)}</b><span>${stamp(r.ms).slice(5)}</span>`
    button.onclick=()=>select(i)
    list.append(button)
  })
  const chosen=events.findIndex(r=>Math.abs(r.ms-keep)<60000)
  select(chosen>=0?chosen:Math.max(0,events.findIndex(r=>r.ms>=Date.now())))
}

function lunarRows(r){
  const rows=[[0,'食甚']]
  for(const [minutes,begin,end] of [[r.data.sd_total,'食既','生光'],[r.data.sd_partial,'初亏','复圆'],[r.data.sd_penum,'半影食始','半影食终']]){
    if(minutes>0){
      rows.unshift([-minutes,begin])
      rows.push([minutes,end])
    }
  }
  return rows
}
function phases(r){
  const rows=lunarRows(r)
  const duration=r.data.sd_total?`全食约 ${Math.round(2*r.data.sd_total)} 分钟`:`含半影约 ${Math.round(2*r.data.sd_penum)} 分钟`
  return `<h3>月食过程 · ${duration}</h3><ol>${rows.map(([mins,title])=>`<li class="${mins===0?"max":""}"><span>${title}</span>${contactTime(r.ms+mins*60000)}</li>`).join('')}</ol>`
}
function locationNote(e){
  if(e.kind==='partial') return '<p>月球的半影扫过地球，影轴未与地表相交，全球只有部分地区能看到日偏食。</p>'
  const lat=Math.abs(e.latitude).toFixed(2)+'°'+(e.latitude<0?'S':'N')
  const lon=Math.abs(e.longitude).toFixed(2)+'°'+(e.longitude<0?'W':'E')
  return `<h3>食甚时的月影中心</h3><p>${lat}　${lon}</p><p class="note">这是月影轴线与地表的交点。各地所见的时间与遮挡程度会有差异。</p>`
}
let current
function select(i){
  current=events[i]
  localView()
  const r=events[i]
  get('event').dataset.peak=r.ms
  Array.from(list.children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  const pos=body=>Astronomy.Ecliptic(Astronomy.GeoVector(body,r.data.peak,true)).elon
  const sun=pos('Sun'),moon=pos('Moon')
  const diff=Math.abs(sun-moon)
  function sign(lon){
    const minutes=Math.round(lon*60)%21600
    return signs[Math.floor(minutes/1800)]+'座 '+Math.floor(minutes%1800/60)+'°'+String(minutes%60).padStart(2,'0')+'′'
  }
  get('event').innerHTML=`<div class="peak"><h2>${label(r)} · 全球食甚</h2>${stamp(r.ms)} ${zone.value==='8'?'北京时间':'UTC'}</div>
    <div class="positions"><div>太阳<b>${sign(sun)}</b></div><div>月亮<b>${sign(moon)}</b></div></div>
    <p class="angle">黄经夹角 ${Math.min(diff,360-diff).toFixed(2)}° · ${r.type==='solar'?'朔附近 · 合相':'望附近 · 对冲'}</p>
    ${r.type==='solar'?locationNote(r.data):phases(r)}`
}
year.onchange=()=>render()
get('thisYear').onclick=()=>{
  year.value=stamp(Date.now()).slice(0,4)
  render()
}
zone.onchange=()=>{
  const keep=Number(get('event').dataset.peak)
  year.value=stamp(keep).slice(0,4)
  render(keep)
}
get('prev').onclick=()=>{year.value--;render()}
get('next').onclick=()=>{year.value++;render()}

const cities={
  北京:[39.904,116.407],上海:[31.23,121.474],广州:[23.129,113.264],深圳:[22.543,114.058],
  杭州:[30.274,120.155],南京:[32.06,118.797],武汉:[30.593,114.305],成都:[30.573,104.067],
  重庆:[29.563,106.552],西安:[34.341,108.94],昆明:[25.033,102.833],拉萨:[29.652,91.14],
  乌鲁木齐:[43.825,87.617],哈尔滨:[45.804,126.643],香港:[22.319,114.17],台北:[25.033,121.565],
  东京:[35.68,139.69],新加坡:[1.29,103.85],伦敦:[51.507,-0.128],纽约:[40.713,-74.006],
  达拉斯:[32.78,-96.8],悉尼:[-33.869,151.209]
}
const city=get('city'),lat=get('lat'),lon=get('lon'),view=get('view')
for(const name of Object.keys(cities)) city.add(new Option(name,name))
city.add(new Option('自填经纬度','custom'))
city.onchange=()=>{
  get('coords').hidden=city.value!=='custom'
  localView()
}
let pendingView
lat.oninput=lon.oninput=()=>{
  clearTimeout(pendingView)
  view.textContent='正在更新观测条件…'
  pendingView=setTimeout(localView,160)
}

function moonHeight(ms,observer){
  const time=new Date(ms)
  const eq=Astronomy.Equator('Moon',time,observer,true,true)
  return Astronomy.Horizon(time,observer,eq.ra,eq.dec,'normal').altitude
}
function localView(){
  clearTimeout(pendingView)
  const custom=city.value==='custom'
  if(custom&&(!lat.validity.valid||!lon.validity.valid)){
    view.textContent='请填写纬度（−90 至 90）与经度（−180 至 180）。'
    return
  }
  const [north,east]=custom?[lat.valueAsNumber,lon.valueAsNumber]:cities[city.value]
  const observer=new Astronomy.Observer(north,east,0)
  const solar=current.type==='solar'
  const tz=zone.value==='8'?'北京时间':'UTC'
  let rows,title
  if(solar){
    if(current.local?.north!==north||current.local.east!==east){
      current.local={north,east,eclipse:Astronomy.SearchLocalSolarEclipse(new Date(current.ms-86400000),observer)}
    }
    const e=current.local.eclipse
    // The search may return the next eclipse visible here, even years later.
    if(Math.abs(+e.peak.time.date-current.ms)>86400000){
      view.textContent='本次日食在此地预计不可见。可切换城市或选择其他食象。'
      return
    }
    const annular=e.kind==='annular'
    rows=[['初亏',e.partial_begin],[annular?'环食始':'食既',e.total_begin],['食甚',e.peak],
      [annular?'环食终':'生光',e.total_end],['复圆',e.partial_end]]
      .filter(([,phase])=>phase).map(([name,phase])=>[name,+phase.time.date,phase.altitude])
    title='当地'+names.solar[e.kind]
  }else{
    rows=lunarRows(current).map(([mins,name])=>{
      const ms=current.ms+mins*60000
      return [name,ms,moonHeight(ms,observer)]
    })
    title=label(current)
  }
  const peak=rows.find(([name])=>name==='食甚')
  const status=peak[2]>0?'食甚可见':rows.some(r=>r[2]>0)?'部分阶段可见':'所列时刻均不可见'
  view.innerHTML=`<h3>${title} · ${status}</h3>
    <table><thead><tr><th>阶段</th><th>${tz}</th><th>${solar?'太阳':'月亮'}高度</th></tr></thead>
    <tbody>${rows.map(([name,ms,alt])=>`<tr class="${name==='食甚'?'focus':''}"><th scope="row">${name}</th><td>${contactTime(ms)}</td><td>${alt>0?'可见':'未见'} ${alt.toFixed(1)}°</td></tr>`).join('')}</tbody></table>`
}
render()
