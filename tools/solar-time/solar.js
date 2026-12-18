'use strict';
const get = id => document.getElementById(id);
const form = document.querySelector('form');
const cities = {北京:116.407,上海:121.474,广州:113.264,深圳:114.058,杭州:120.155,
  南京:118.797,武汉:114.305,成都:104.067,重庆:106.552,西安:108.94,昆明:102.833,
  拉萨:91.14,乌鲁木齐:87.617,哈尔滨:126.643,香港:114.17,台北:121.565};
const hour = 3600000;
const branches = '子丑寅卯辰巳午未申酉戌亥';
const stamp = ms => new Date(Math.round(ms/1000)*1000).toISOString().slice(0,19).replace('T',' ');
const branch = d => branches[Math.floor((d.getUTCHours()+1)/2)%12];
function duration(ms) {
  const seconds = Math.abs(Math.round(ms/1000));
  return (seconds ? ms<0?'−':'+' : '') + Math.floor(seconds/60)+' 分 '+seconds%60+' 秒';
}

function equation(ms) {
  const t = new Date(ms);
  const apparent = Astronomy.GeoVector('Sun', t, true);
  const ofDate = Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(t), apparent);
  const ra = Astronomy.EquatorFromVector(ofDate).ra;
  const solarHour = Astronomy.SiderealTime(t)-ra+12;
  const meanHour = (ms-Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate()))/hour;
  return ((solarHour-meanHour+60)%24-12)*hour;
}

function calculate(){
  const input = get('date').valueAsNumber+get('time').valueAsNumber;
  const utc = input-8*hour;
  const east = Number(get('lon').value)*hour/15;
  const correction = east-8*hour;
  const e = equation(utc);
  const solar = new Date(Math.round((utc+east+e)/1000)*1000);
  const day = stamp(+solar).slice(0,10);
  const meanNoon = Date.parse(day+'T12:00:00Z')-east;
  let transit = meanNoon;
  for(let i=0;i<3;i++) transit=meanNoon-equation(transit);
  get('solarDay').textContent='真太阳时 · '+day;
  get('solarTime').textContent=stamp(+solar).slice(11);
  get('transfer').textContent=branch(new Date(input))+'时 → '+branch(solar)+'时';
  get('longitude').textContent=duration(correction);
  get('mean').textContent=stamp(input+correction);
  get('equation').textContent=duration(e);
  get('total').textContent=duration(correction+e);
  get('noon').textContent=stamp(transit+8*hour);
  const angle=(solar.getUTCHours()+solar.getUTCMinutes()/60+solar.getUTCSeconds()/3600)*15+180;
  get('dial').style.setProperty('--angle',angle+'deg');
  get('dial').querySelector('b').textContent=branch(solar);
  const difference=+solar-input;
  const comparison=difference===0?'与北京时间相同':'比北京时间'+(difference<0?'慢 ':'快 ')+duration(Math.abs(difference)).replace('+','');
  const crossed=day!==get('date').value;
  get('notice').classList.toggle('crossed',crossed);
  get('notice').textContent=comparison+(crossed?'，已跨日，请核对日期。':'。');
  get('result').hidden=false;
}
function clear() {
  if (get('result').hidden) return;
  get('result').hidden=true;
  get('notice').textContent='';
  document.querySelectorAll('#result dd,#hero small,#hero h2,#transfer,#dial b').forEach(el=>el.textContent='');
  get('dial').style.removeProperty('--angle');
}
for(const [name,lon] of Object.entries(cities)) get('city').add(new Option(name,lon));
Array.from(branches).forEach((name,i)=>{
  const mark=document.createElement('span');
  mark.textContent=name;
  mark.style.setProperty('--tick',(180+i*30)+'deg');
  get('dial').append(mark);
});
form.oninput=clear;
form.onreset=clear;
form.onsubmit=event=>{event.preventDefault();calculate()};
get('city').onchange=()=>{
  get('lon').value=get('city').value;
  if(form.checkValidity()) calculate();
  else clear();
};
get('lon').oninput=()=>get('city').value='';
get('now').onclick=()=>{
  const local=stamp(Date.now()+8*hour);
  get('date').value=local.slice(0,10);
  get('time').value=local.slice(11);
  if(!get('lon').value) {
    get('city').value=cities.北京;
    get('lon').value=cities.北京;
  }
  form.requestSubmit();
};
get('now').click();
