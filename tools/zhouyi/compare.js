import {nuclear, opposite, inverse} from '../plum-oracle/derive.js';

const get = id => document.getElementById(id);
const byBits = new Map(book.hexagrams.map(h=>[h.binary,h]));
const options = [
  ['互卦', nuclear, '取本卦的二、三、四爻作下卦，三、四、五爻作上卦。'],
  ['错卦', opposite, '把本卦每一爻的阴阳都反转。'],
  ['综卦', inverse, '把本卦上下颠倒，初爻变为上爻，二爻变为五爻，依此类推。']
];
const positions = ['初爻','二爻','三爻','四爻','五爻','上爻'];
const target = get('target');
const openTarget = get('openTarget');
let source, other, language, mode = 1;
const title = h => h.name[language]+'卦';
const flip = (bits,i) => bits.slice(0,i)+(bits[i]==='1'?'0':'1')+bits.slice(i+1);

function choose(index) {
  mode=index;
  other=byBits.get(options[index][1](source.binary));
  update();
}
function manual(h) {
  mode=-1;
  other=h;
  update();
}

for (const [i,[name]] of options.entries()) {
  const button=document.createElement('button');
  button.textContent=name;
  button.onclick=()=>choose(i);
  get('shortcuts').append(button);
}

for(let i=5; i>=0; i--){
  const button=document.createElement('button');
  const label=document.createElement('span');
  label.textContent=positions[i];
  button.value=i;
  button.append(document.createElement('i'),label,document.createElement('i'));
  button.onclick=()=>manual(byBits.get(flip(other.binary,i)));
  get('diff').append(button);
}

target.onchange=()=>manual(book.hexagrams.find(h=>h.number===Number(target.value)));

function update(){
  target.value=other.number;
  Array.from(get('shortcuts').children).forEach((button,i)=>{
    const related=byBits.get(options[i][1](source.binary));
    button.setAttribute('aria-pressed',mode===i);
    button.textContent=options[i][0]+' · '+related.name[language];
  });
  get('method').textContent=mode<0?'按相同爻位对照，从下往上依次为初爻至上爻。':options[mode][2];
  get('from').textContent=title(source);
  get('to').textContent=title(other);
  const changes=[];
  for(const row of get('diff').children){
    const i=Number(row.value);
    const a=source.binary[i], b=other.binary[i];
    row.classList.toggle('different',a!==b);
    row.firstElementChild.classList.toggle('yin',a==='0');
    row.lastElementChild.classList.toggle('yin',b==='0');
    row.setAttribute('aria-label',positions[i]+'，左'+(a==='0'?'阴':'阳')+'右'+(b==='0'?'阴':'阳')+'，切换右爻');
    if(a!==b) changes.unshift(positions[i]);
  }
  get('changes').textContent=changes.length ? changes.length+' 爻不同 · '+changes.join('、') : '两卦相同，六爻均一致。';
  const [left,right]=document.querySelectorAll('.verses p');
  left.textContent=source.judgment[language];
  right.textContent=other.judgment[language];
  openTarget.disabled=source===other;
  openTarget.textContent=source===other?'已是当前卦':'读'+title(other)+'全文 →';
}

export function compare(h,lang,goToEntry){
  openTarget.onclick=()=>{
    history.replaceState({base:source.number,other:other.number,mode},'','#gua-'+source.number);
    if(goToEntry)goToEntry(other.number);
    else location.hash='gua-'+other.number;
  };
  if(language!==lang){
    language=lang;
    target.replaceChildren();
    for(const entry of book.hexagrams) target.add(new Option(entry.number+' · '+title(entry),entry.number));
  }
  if(source!==h){
    source=h;
    const saved=history.state;
    if(saved?.base===h.number && saved.mode===-1){
      manual(book.hexagrams.find(x=>x.number===saved.other));
    }else{
      choose(saved?.base===h.number ? saved.mode : mode<0?1:mode);
    }
  }else update();
}
