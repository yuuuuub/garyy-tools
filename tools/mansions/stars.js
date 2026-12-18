'use strict';
const get = id => document.getElementById(id);
const date = get('date');
const day = 86400000;
const anchor = Date.UTC(2024,1,8);
const sounds = 'jiǎo kàng dī fáng xīn wěi jī dǒu niú nǚ xū wēi shì bì kuí lóu wèi mǎo bì zī shēn jǐng guǐ liǔ xīng zhāng yì zhěn'.split(' ');
const wrap = n => (n%28+28)%28;
const full = i => mansions[i].slice(0,3).join('');
const zone = i => mansions[i][3]+'方'+mansions[i][4];
const buttons = [], dots = [], headings = [];
let viewed;
let current;

mansions.forEach(([name,star],i)=>{
  if (i%7===0) {
    const heading = document.createElement('strong');
    heading.textContent=zone(i);
    headings.push(heading);
    get('catalog').append(heading);
  }
  const button=document.createElement('button');
  const small=document.createElement('small');
  small.textContent=star;
  button.append(name,small);
  button.setAttribute('aria-label',full(i));
  button.onclick=()=>select(i);
  buttons.push(button);
  get('catalog').append(button);
  const dot=document.createElement('i');
  dot.style.transform='rotate('+i*360/28+'deg)';
  get('ring').append(dot);
  dots.push(dot);
});

function select(i){
  const [name]=mansions[i];
  get('ring').querySelector('strong').textContent=name;
  if(viewed!==undefined){
    dots[viewed].classList.remove('lit');
    headings[Math.floor(viewed/7)].textContent=zone(viewed);
  }
  viewed=i;
  dots[i].classList.add('lit');
  const reading=document.createElement('span');
  reading.textContent=full(i)+' · '+sounds[i]+' xiù';
  headings[Math.floor(i/7)].append(reading);
  get('zone').textContent=zone(i)+' · 第 '+(i%7+1)+' 宿';
  get('title').textContent=full(i);
  get('sound').textContent=name+'宿（'+sounds[i]+' xiù）';
  get('duty').textContent=i===current?'所选日值宿':'所选日值宿 · '+full(current);
  buttons.forEach((button,j)=>{
    button.setAttribute('aria-pressed',i===j);
    button.setAttribute('aria-current',current===j?'date':'false');
  });
  for (const sign of [-1,1]){
    const button=get(sign<0?'prev':'next');
    const delta=sign*(wrap(sign*(i-current))||28);
    const target=new Date(date.valueAsNumber+delta*day).toISOString().slice(0,10);
    button.disabled=target<date.min||target>date.max;
    button.textContent=(sign<0?'上次':'下次')+name+'宿';
    const stamp=document.createElement('small');
    stamp.textContent=button.disabled?'超出范围':target;
    button.append(stamp);
    button.onclick=()=>show(target);
  }
}

function show(value){
  date.value=value;
  date.defaultValue=value;
  current=wrap((date.valueAsNumber-anchor)/day);
  select(current);
}
date.onchange=()=>{
  if(date.reportValidity()) show(date.value);
  else date.value=date.defaultValue;
};
get('today').onclick=()=>show(new Date(Date.now()+8*3600000).toISOString().slice(0,10));
get('today').click();

let deck=[],correct=0,answered=0;
function ask(){
  if(!deck.length){
    deck=mansions.map((_,i)=>i);
    correct=answered=0;
  }
  get('progress').value=answered;
  const i=deck.splice(Math.floor(Math.random()*deck.length),1)[0];
  const answers=get('answers');
  answers.replaceChildren();
  get('question').textContent='第 '+(answered+1)+' / 28 题 · '+full(i)+' 属于哪一象？';
  get('feedback').textContent='';
  get('again').hidden=true;
  for (const start of [0,7,14,21]){
    const option=document.createElement('button');
    option.textContent=zone(start);
    option.onclick=()=>{
      const hit=zone(start)===zone(i);
      if(hit) correct++;
      get('progress').value=++answered;
      for(const button of answers.children){
        button.disabled=true;
        button.classList.toggle('answer',button.textContent===zone(i));
      }
      get('feedback').textContent=(hit?'答对了。':'再记一次。')+full(i)+' 属于'+zone(i)+'，本轮答对 '+correct+' / '+answered+' 题。';
      get('again').textContent=deck.length?'下一题':'再练一轮';
      get('again').hidden=false;
      get('again').focus({preventScroll:true});
    };
    answers.append(option);
  }
}
get('again').onclick=()=>{
  ask();
  get('answers').firstElementChild.focus();
};
ask();
