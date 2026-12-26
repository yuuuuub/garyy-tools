'use strict';
const get = id => document.getElementById(id);
const dateInput = get('date');
const grid = get('grid');
const events = get('events');
const day = 86400000;
const offset = 8*3600000;
const local = ms => new Date(ms+offset).toISOString();
const midnight = date => Date.parse(date+'T00:00:00+08:00');
const phases = english ? ['New Moon','Waxing Crescent','First Quarter','Waxing Gibbous','Full Moon','Waning Gibbous','Last Quarter','Waning Crescent'] : ['新月','蛾眉月','上弦月','盈凸月','满月','亏凸月','下弦月','残月'];
const quarters = english ? ['New','First','Full','Last'] : ['朔','上弦','望','下弦'];
let visibleMonth, selectedDate, currentPhase;
if(english) {
  const labels = {date:'Date',prev:'Previous month',next:'Next month',earlier:'Previous day',later:'Next day',grid:'Use arrow keys to move between dates',scrub:'Browse distance by day'};
  for (const [id,label] of Object.entries(labels)) get(id).setAttribute('aria-label',label);
}
const nights = new Map();

// Project a lit sphere onto a disk. The terminator is an ellipse.
function paint(canvas, fraction, waxing){
  const r = canvas.width/2;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(r,0,0,r,r,r);
  ctx.clearRect(-1,-1,2,2);
  ctx.save();
  if(!waxing) ctx.scale(-1,1);
  ctx.beginPath();
  ctx.arc(0,0,.96,0,2*Math.PI);
  ctx.fillStyle='#142a42';
  ctx.fill();
  ctx.strokeStyle='#8192a2';
  ctx.lineWidth=.024;
  ctx.stroke();
  const k=1-2*fraction;
  ctx.beginPath();
  ctx.arc(0,0,.96,-Math.PI/2,Math.PI/2);
  ctx.ellipse(0,0,.96*Math.abs(k),.96,0,Math.PI/2,-Math.PI/2,k>0);
  const glow=ctx.createRadialGradient(.25,-.2,0,0,0,1);
  glow.addColorStop(0,'#fff');
  glow.addColorStop(1,'#bbc5d7');
  ctx.fillStyle=glow;
  ctx.fill();
  ctx.clip();
  if(!waxing) ctx.scale(-1,1);
  if(r>60){
    ctx.fillStyle='#836e5020';
    for(const [x,y,size] of [[-.44,-.29,.27],[-.24,-.42,.17],[-.67,.04,.15],[-.44,.2,.1],[.2,-.38,.14],[.42,-.15,.2],[.7,-.29,.08],[.56,.12,.1],[.02,.24,.07],[-.15,.6,.06]]){
      ctx.beginPath();
      ctx.arc(x,y,size,0,Math.PI*2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function phaseAt(ms){
  const time = new Date(ms);
  const angle = Astronomy.MoonPhase(time);
  const light = Astronomy.Illumination('Moon',time);
  const fraction = light.phase_fraction;
  const km = light.geo_dist * Astronomy.KM_PER_AU;
  return {fraction,km,waxing:angle<180,name:phases[Math.round(angle/45)%8]};
}

function buildMonth(year,month){
  const start=Date.UTC(year,month,1)-offset;
  const end=Date.UTC(year,month+1,1)-offset;
  get('month').textContent=english ? new Date(Date.UTC(year,month,1)).toLocaleString('en',{month:'long',year:'numeric',timeZone:'UTC'}) : year+' 年 '+(month+1)+' 月';
  get('prev').disabled=year===1900 && month===0;
  get('next').disabled=year===2100 && month===11;
  grid.replaceChildren();
  nights.clear();
  const today=local(Date.now()).slice(0,10);
  for(const label of (english ? ['Mo','Tu','We','Th','Fr','Sa','Su'] : '一二三四五六日')){
    const span=document.createElement('span');
    span.textContent=label;
    grid.append(span);
  }
  for(let t=start;t<end;t+=day){
    const date=local(t).slice(0,10);
    const button=document.createElement('button');
    const disk=document.createElement('canvas');
    disk.width=disk.height=96;
    disk.setAttribute('aria-hidden','true');
    const phase=phaseAt(t+20*3600000);
    nights.set(date,phase);
    paint(disk,phase.fraction,phase.waxing);
    if(date===today) button.setAttribute('aria-current','date');
    button.append(disk,String(Number(date.slice(-2))));
    button.dataset.date=date;
    button.setAttribute('aria-label',button.textContent+' · '+phase.name+' · '+date);
    if(t===start) button.style.gridColumnStart=(new Date(t+offset).getUTCDay()+6)%7+1;
    button.onclick=()=>show(date);
    grid.append(button);
  }
  buildOrbit(start,end);
  events.replaceChildren();
  for(let q=Astronomy.SearchMoonQuarter(new Date(start)); q.time.date.getTime()<end; q=Astronomy.NextMoonQuarter(q)){
    const ms=q.time.date.getTime();
    const rounded=local(ms+30000);
    const button=document.createElement('button');
    const name=document.createElement('b');
    name.textContent=quarters[q.quarter];
    button.append(name,rounded.slice(5,10).replace('-','/')+' '+rounded.slice(11,16));
    const date=local(ms).slice(0,10);
    const cell=grid.querySelector('[data-date="'+date+'"]');
    const marker=document.createElement('small');
    marker.textContent=name.textContent;
    cell.append(marker);
    cell.setAttribute('aria-label',cell.textContent+' · '+date+' '+rounded.slice(11,16));
    button.onclick=()=>show(date,ms,button,q.quarter);
    events.append(button);
  }
}

const scrub=get('scrub');
const kmText=km=>Math.round(km).toLocaleString('en')+pick(' 公里',' km');
const height=km=>5+80*(410000-km)/60000;
function buildOrbit(start,end){
  scrub.max=nights.size;
  const points=[];
  // Sample at six-hour intervals, including both month boundaries.
  for(let t=start;t<=end;t+=day/4){
    const km=Astronomy.GeoMoon(new Date(t)).Length()*Astronomy.KM_PER_AU;
    points.push((310*(t-start)/(end-start)).toFixed(2)+','+height(km).toFixed(2));
  }
  get('curve').setAttribute('d','M'+points.join('L'));
  const list=get('apsides');
  list.replaceChildren();
  for(let a=Astronomy.SearchLunarApsis(new Date(start));a.time.date.getTime()<end;a=Astronomy.NextLunarApsis(a)){
    const ms=a.time.date.getTime();
    const stamp=local(ms+30000);
    const button=document.createElement('button');
    const title=document.createElement('b');
    title.textContent=a.kind===0?pick('近地点','Perigee'):pick('远地点','Apogee');
    const km=document.createElement('span');
    km.textContent=kmText(a.dist_km);
    button.append(title,stamp.slice(5,10).replace('-','/')+' '+stamp.slice(11,16),km);
    button.onclick=()=>show(local(ms).slice(0,10),ms,button);
    list.append(button);
  }
}
scrub.oninput=()=>show(visibleMonth+'-'+scrub.value.padStart(2,'0'));

function show(date,ms=midnight(date)+20*3600000,eventButton,quarter){
  selectedDate=date;
  dateInput.value=date;
  const key=date.slice(0,7);
  if(visibleMonth!==key){
    buildMonth(Number(date.slice(0,4)),Number(date.slice(5,7))-1);
    visibleMonth=key;
  }
  for(const b of grid.querySelectorAll('button')){
    const active=b.dataset.date===date;
    b.setAttribute('aria-pressed',String(active));
    b.tabIndex=active?0:-1;
  }
  for(const b of document.querySelectorAll("#events button,#apsides button")) b.setAttribute('aria-pressed',String(b===eventButton));
  const phase=eventButton?phaseAt(ms):nights.get(date);
  currentPhase=phase;
  get('earlier').disabled=date===dateInput.min;
  get('later').disabled=date===dateInput.max;
  const disk=document.querySelector('#night canvas');
  if(!MoonSurface.draw(disk,phase.fraction,phase.waxing))paint(disk,phase.fraction,phase.waxing);
  disk.style.transform='scale('+(355000/phase.km)+')';
  const distance=kmText(phase.km);
  get('distance').textContent=distance;
  get('diameter').textContent=(2*Math.asin(1737.4/phase.km)*10800/Math.PI).toFixed(1)+'′';
  const x=(ms-midnight(key+'-01'))/(day*nights.size);
  get('cursor').setAttribute('d','M'+(310*x)+' 5v80');
  get('spot').style.left=(100*x)+'%';
  get('spot').style.top=(100*height(phase.km)/90)+'%';
  scrub.value=Number(date.slice(-2));
  scrub.setAttribute('aria-valuetext',date+' 20:00 '+kmText(nights.get(date).km));
  get('orbitValue').textContent=local(ms+30000).slice(5,16).replace('T',' ')+' · '+distance;
  const lastNew=Astronomy.SearchMoonPhase(0,new Date(ms),-32);
  const age=quarter===0?0:(ms-lastNew.date.getTime())/day;
  get('stamp').textContent=local(ms+30000).slice(0,16).replace('T',' ')+'  ·  UTC+8';
  const near = quarter===undefined && phases.indexOf(phase.name)%2===0;
  get('name').textContent=(near?pick('近','Near '):'')+phase.name;
  if(eventButton && get('night').getBoundingClientRect().top<0) get('night').scrollIntoView({block:'center'});
  get('light').textContent=(phase.fraction*100).toFixed(1)+'%';
  get('age').textContent=age.toFixed(1)+pick(' 天',' d');
}

grid.onkeydown=event=>{
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
  if(!delta||event.altKey||event.ctrlKey||event.metaKey) return;
  event.preventDefault();
  const date=local(midnight(event.target.dataset.date)+delta*day).slice(0,10);
  if(date<dateInput.min||date>dateInput.max) return;
  show(date);
  grid.querySelector('[aria-pressed=true]').focus();
};

function shift(delta){
  const [year,month,date]=selectedDate.split('-').map(Number);
  const last=new Date(Date.UTC(year,month+delta,0)).getUTCDate();
  show(local(Date.UTC(year,month-1+delta,Math.min(date,last))).slice(0,10));
}
get('prev').onclick=()=>shift(-1);
get('next').onclick=()=>shift(1);
dateInput.onchange=()=>{if(dateInput.reportValidity())show(dateInput.value)};
get('today').onclick=()=>show(local(Date.now()).slice(0,10));
function changeDay(delta){
  show(local(midnight(selectedDate)+delta*day).slice(0,10));
}
get('earlier').onclick=()=>changeDay(-1);
get('later').onclick=()=>changeDay(1);
document.addEventListener('beforelanguagechange',()=>{
  history.replaceState(null,'','#'+selectedDate);
});
const requestedDate=location.hash.slice(1);
dateInput.value=requestedDate;
if(requestedDate && dateInput.validity.valid)show(requestedDate);
else get('today').click();
const moonCanvas = document.querySelector('#night canvas');
MoonSurface.prepare(moonCanvas.width).then(()=>{
  MoonSurface.draw(moonCanvas,currentPhase.fraction,currentPhase.waxing);
}).catch(()=>{ /* Keep the vector phase illustration if the texture isn't cached. */ })
  .finally(()=>{get('save').disabled=false});
