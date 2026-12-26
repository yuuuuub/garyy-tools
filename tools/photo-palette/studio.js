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
let colors = [], manual = [], cursor = [0,0], selected;
let request = 0, timer, usingFile=false;
document.addEventListener('beforelanguagechange',event=>{
  if((usingFile||manual.length)&&!confirm(pick('切换语言会清除当前图片和手动取色，继续吗？','Switching languages will clear this photo and your samples. Continue?')))event.preventDefault();
});
const all = () => [...manual,...colors.filter(c=>!manual.includes(c))];

function hex(rgb) {
  return '#' + Array.from(rgb).slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
}
function rgb(c) {
  return c.match(/[0-9A-F]{2}/g).map(v=>parseInt(v,16));
}
function formatColor(color) {
  if(format.value==='HEX')return color;
  const bytes=rgb(color);
  if(format.value==='RGB')return 'rgb('+bytes.join(' ')+')';
  const [r,g,b]=bytes.map(v=>v/255);
  const high=Math.max(r,g,b),low=Math.min(r,g,b),diff=high-low;
  const light=(high+low)/2;
  const saturation=diff?diff/(1-Math.abs(2*light-1)):0;
  const hue=diff===0?0:high===r?(g-b)/diff:high===g?(b-r)/diff+2:(r-g)/diff+4;
  return 'hsl('+Math.round((hue*60+360)%360)%360+' '+Math.round(saturation*100)+'% '+Math.round(light*100)+'%)';
}
// WCAG 2.2 relative luminance for sRGB. Use unrounded values when comparing.
function contrast(color) {
  const [r,g,b]=rgb(color).map(v=>v/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  const l=.2126*r+.7152*g+.0722*b;
  const dark=(l+.05)/.05, light=1.05/(l+.05);
  return {ink:dark>light?'#000':'#fff',ratio:Math.max(dark,light).toFixed(2)};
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
function extract() {
  // Work on a bounded sample to avoid copying the full photo into Color Thief.
  const sample=document.createElement('canvas');
  const scale=Math.min(1,500/Math.max(source.width,source.height));
  sample.naturalWidth=sample.width=Math.max(1,Math.round(source.width*scale));
  sample.naturalHeight=sample.height=Math.max(1,Math.round(source.height*scale));
  sample.getContext('2d').drawImage(source,0,0,sample.width,sample.height);
  const auto=new ColorThief().getPalette(sample,Number(count.value),4);
  colors=auto?.length?[...new Set(auto.map(hex))]:[hex(context.getImageData(0,0,1,1).data)];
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
    for(const [key] of samples)byId(key).setAttribute('aria-pressed',String(id===key));
    setPoint(source.width*.45,source.height*.51);
    extract();
    statusText.textContent=name;
  } catch {
    if(token===request)statusText.textContent=pick('图片无法读取，请更换。','Could not read image. Try another.');
  } finally {
    if(url.startsWith('blob:'))URL.revokeObjectURL(url);
    if(token===request&&colors.length)controls.forEach(b=>b.disabled=false);
  }
}
function accept(file){
  if(!file)return;
  if(file.size>18*1024**2||!/^image\/(jpeg|png|webp|avif)$/.test(file.type)){
    message(pick('请选择不超过 18 MB 的 JPEG、PNG、WebP 或 AVIF。','Choose a JPEG, PNG, WebP or AVIF up to 18 MB.'),5000);
    return;
  }
  loadPhoto(URL.createObjectURL(file),file.name);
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
document.addEventListener('dragover',e=>{e.preventDefault();byId('picker').classList.add('over')});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)byId('picker').classList.remove('over')});
document.addEventListener('drop',e=>{
  e.preventDefault();
  byId('picker').classList.remove('over');
  accept(e.dataTransfer.files[0]);
});
count.onchange=extract;
format.onchange=()=>{if(selected){render();setPoint(...cursor)}};
count.setAttribute('aria-label',pick('自动取色数量','Palette size'));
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
