'use strict';

const byId = id => document.getElementById(id);
const source = byId('source');
const context = source.getContext('2d', {willReadFrequently:true});
const count = byId('count');
const format = byId('format');
const statusText = byId('status');
const feedback = byId('feedback');
const upload = byId('photo');
const samples = [
  ['example', '/assets/works/arch.webp',pick('夏日海岸','Summer coast')],
  ['lake','/assets/lake.webp',pick('山水画','Ink landscape')]
];
let colors = [], manual = [], cursor = [0,0], selected, flatColors;
let request = 0, timer, usingFile=false;
document.addEventListener('beforelanguagechange',event=>{
  if((usingFile||manual.length)&&!confirm(pick('切换语言会清除当前图片和手动取色，继续吗？','Switching languages will clear this photo and your samples. Continue?')))event.preventDefault();
});
const all = () => [...manual,...colors.filter(c=>!manual.includes(c))];

const {hex,rgb,contrast}=PaletteColors;
const hasColorThief=typeof ColorThief==='function';
function formatColor(color) {
  if(format.value==='HEX')return color;
  const bytes=rgb(color);
  if(format.value==='RGB')return 'rgb('+bytes.join(' ')+')';
  const [r,g,b]=bytes.map(v=>v/255);
  const high=Math.max(r,g,b),low=Math.min(r,g,b),diff=high-low;
  const light=(high+low)/2;
  const saturation=diff?diff/(1-Math.abs(2*light-1)):0;
  const hue=diff===0?0:high===r?(g-b)/diff:high===g?(b-r)/diff+2:(r-g)/diff+4;
  // Keep enough precision for the CSS color to round-trip to the sampled 8-bit RGB.
  const round=value=>Math.round(value*100)/100;
  return 'hsl('+round((hue*60+360)%360)%360+' '+round(saturation*100)+'% '+round(light*100)+'%)';
}
function message(text, delay=2300) {
  clearTimeout(timer);
  feedback.hidden=false;
  feedback.textContent=text;
  timer=setTimeout(()=>{feedback.hidden=true},delay);
}
async function copyColor(color) {
  const text=formatColor(color);
  try {
    await navigator.clipboard.writeText(text);
    message(pick('已复制 ','Copied ')+text);
  } catch {
    message(text,7000);
    const range=document.createRange();
    range.selectNodeContents(feedback);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
}
function setPoint(x,y) {
  x=Math.min(source.width-1,Math.max(0,Math.floor(x)));
  y=Math.min(source.height-1,Math.max(0,Math.floor(y)));
  cursor=[x,y];
  selected=hex(context.getImageData(x,y,1,1).data);
  Object.assign(byId('marker').style,{left:100*(x+.5)/source.width+'%',top:100*(y+.5)/source.height+'%',background:selected,opacity:1});
  byId('sample').firstElementChild.style.background=selected;
  byId('sample').querySelector('span').textContent=formatColor(selected);
  byId('sample').setAttribute('aria-label',pick('复制 ','Copy ')+formatColor(selected));
  byId('pick').setAttribute('aria-label',pick('点取颜色，当前 ','Eyedropper, current color ')+formatColor(selected));
}
function render(){
  const swatches=byId('swatches');
  swatches.replaceChildren();
  for(const color of all()) {
    const row=document.createElement('div');
    row.className='row';
    const chip=document.createElement('button');
    chip.className='chip';
    const {ink,ratio}=contrast(color);
    const value=formatColor(color);
    chip.innerHTML='<span aria-hidden="true" style="background:'+color+';color:'+ink+'">Aa</span>'+value+'<small>'+ratio+':1</small>'+glyph('copy');
    const hint=document.createElement('i');
    hint.className='visually-hidden';
    hint.textContent=pick('，复制色值',', copy color');
    chip.append(hint);
    chip.onclick=()=>copyColor(color);
    row.append(chip);
    if(manual.includes(color)){
      const remove=document.createElement('button');
      remove.className='remove';
      remove.innerHTML=glyph('close');
      remove.setAttribute('aria-label',pick('移除手动取色 ','Remove sample ')+color);
      remove.onclick=()=>{
        manual=manual.filter(c=>c!==color);
        render();
        (swatches.querySelector('.remove')||byId('pin')).focus({preventScroll:true});
      };
      row.append(remove);
    }
    swatches.append(row);
  }
}
// Flat graphics can lose white or a one-pixel detail when sampled. Read
// small strips of the opaque canvas and stop at the ninth distinct color.
function flatPalette() {
  const totals=new Map();
  let previous=-1,entry;
  for(let y=0;y<source.height;y+=32){
    const data=context.getImageData(0,y,source.width,Math.min(32,source.height-y)).data;
    for(let i=0;i<data.length;i+=4){
      const key=(data[i]<<16)|(data[i+1]<<8)|data[i+2];
      if(key!==previous){
        previous=key;
        entry=totals.get(key);
        if(!entry){
          if(totals.size===8)return null;
          entry={color:hex(data.subarray(i,i+3)),pixels:0};
          totals.set(key,entry);
        }
      }
      entry.pixels++;
    }
  }
  return [...totals.values()].sort((a,b)=>b.pixels-a.pixels).map(item=>item.color);
}
// If the vendor script didn't load, sample real pixels from two rows of cells.
function gridPalette(limit) {
  const columns=limit/2, picks=new Set();
  for(const row of [.25,.75]){
    const y=Math.floor(source.height*row);
    for(let i=0;i<columns;i++){
      const x=Math.floor(source.width*(i+.5)/columns);
      picks.add(hex(context.getImageData(x,y,1,1).data));
    }
  }
  return [...picks];
}
function extract() {
  const limit=Number(count.value);
  if(flatColors)colors=flatColors.slice(0,limit);
  else colors=hasColorThief?PaletteColors.extract(source,limit):gridPalette(limit);
  render();
}
async function loadPhoto(url,name,id) {
  const token=++request;
  statusText.textContent=pick('正在取色…','Sampling…');
  const controls=[count,byId('pin'),byId('pick'),byId('sample'),byId('export'),byId('saveCard')];
  controls.forEach(b=>b.disabled=true);
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    if(token!==request)return;
    const scale=Math.min(1,1440/Math.max(image.width,image.height));
    source.width=Math.max(1,Math.round(image.width*scale));
    source.height=Math.max(1,Math.round(image.height*scale));
    context.fillStyle='#fff';
    context.fillRect(0,0,source.width,source.height);
    context.drawImage(image,0,0,source.width,source.height);
    manual=[];
    usingFile=!id;
    flatColors=usingFile?flatPalette():null;
    for(const [key] of samples)byId(key).setAttribute('aria-pressed',String(id===key));
    setPoint(source.width*.45,source.height*.51);
    extract();
    statusText.textContent=flatColors||hasColorThief?name:name+pick(' · 网格取色',' · Grid sampling');
  } catch {
    if(token===request)statusText.textContent=pick('图片无法读取，请更换。','Could not read image. Try another.');
  } finally {
    if(url.startsWith('blob:'))URL.revokeObjectURL(url);
    if(token===request&&colors.length)controls.forEach(b=>b.disabled=false);
  }
}
function accept(file,name){
  if(!file)return;
  if(file.size>18*1024**2||!/^image\/(jpeg|png|webp|avif)$/.test(file.type)){
    message(pick('请选择不超过 18 MB 的 JPEG、PNG、WebP 或 AVIF。','Choose a JPEG, PNG, WebP or AVIF up to 18 MB.'),5000);
    return;
  }
  loadPhoto(URL.createObjectURL(file),name||file.name);
}

byId('pick').onclick=e=>{
  if(!e.detail)return copyColor(selected);
  const bounds=source.getBoundingClientRect();
  setPoint((e.clientX-bounds.left)*source.width/bounds.width,(e.clientY-bounds.top)*source.height/bounds.height);
};
byId('pick').onkeydown=e=>{
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!delta)return;
  e.preventDefault();
  const step=e.shiftKey?10:1;
  setPoint(cursor[0]+delta[0]*step,cursor[1]+delta[1]*step);
};
byId('sample').onclick=()=>copyColor(selected);
byId('pin').onclick=()=>{
  if(all().includes(selected))return message(pick('色板中已有这个颜色。','That color is already in the palette.'));
  if(manual.length>=4)return message(pick('最多加入 4 个自选颜色，请先移除一个。','Remove a sample first. Up to 4 custom colors.'));
  manual.unshift(selected);
  render();
  message(pick('已加入色板 ','Added ')+formatColor(selected));
};
byId('upload').onclick=()=>upload.click();
upload.onchange=()=>{accept(upload.files[0]);upload.value=''};
// Use only files delivered by a paste gesture. Never read clipboard text or
// load an address from pasted HTML.
document.addEventListener('paste',e=>{
  if(e.defaultPrevented||e.target.isContentEditable||e.target.closest?.('input,textarea,select'))return;
  const image=Array.from(e.clipboardData?.files||[]).find(file=>file.type.startsWith('image/'));
  if(!image)return;
  e.preventDefault();
  accept(image,pick('粘贴的图片','Pasted image'));
});
document.addEventListener('dragover',e=>{e.preventDefault();byId('picker').classList.add('over')});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)byId('picker').classList.remove('over')});
document.addEventListener('drop',e=>{
  e.preventDefault();
  byId('picker').classList.remove('over');
  accept(e.dataTransfer.files[0]);
});
count.onchange=extract;
format.onchange=()=>{if(selected){render();setPoint(...cursor)}};
count.setAttribute('aria-label',pick('自动取色上限','Automatic color limit'));
format.setAttribute('aria-label',pick('颜色格式','Color format'));
byId('export').onclick=()=>{
  const css=':root {\n'+all().map((c,i)=>'  --palette-'+(i+1)+': '+formatColor(c)+';').join('\n')+'\n}\n';
  downloadFile('garyy-palette.css',new Blob([css],{type:'text/css'}));
};
byId('saveCard').onclick=()=>{
  const card=document.createElement('canvas');
  card.width=1200;
  const list=all();
  const columns=list.length>8?4:list.length>6?4:list.length>4?3:list.length;
  card.height=844+Math.ceil(list.length/columns)*154;
  const ctx=card.getContext('2d');
  ctx.fillStyle='#faf9f6';
  ctx.fillRect(0,0,card.width,card.height);
  const ratio=Math.min(1104/source.width,688/source.height);
  const w=ratio*source.width,h=ratio*source.height;
  ctx.drawImage(source,(1200-w)/2,48+(688-h)/2,w,h);
  const cell=1116/columns;
  list.forEach((color,i)=>{
    const top=768+154*Math.floor(i/columns),left=48+(i%columns)*cell;
    ctx.fillStyle=color;
    ctx.fillRect(left,top,cell-12,142);
    ctx.font='bold 29px monospace';
    ctx.fillStyle=contrast(color).ink;
    ctx.fillText(color,left+18,top+112);
  });
  ctx.fillStyle='#242424';
  ctx.font='600 24px Manrope, sans-serif';
  ctx.fillText('Gary.    /    PHOTO PALETTE',48,card.height-36);
  ctx.textAlign='right';
  ctx.fillText('garyy.top',1152,card.height-36);
  card.toBlob(blob=>{if(blob)downloadFile('garyy-palette.png',blob)});
};
for(const [id,url,name] of samples) {
  byId(id).querySelector('img').alt=name;
  byId(id).onclick=()=>loadPhoto(url,name,id);
}
count.disabled=true;
byId('example').click();
