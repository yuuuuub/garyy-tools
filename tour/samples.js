// Only fetch the libraries for the chosen project. Reuse successful loads
// when revisiting a scene, but allow a failed request to be retried.
const loaded=new Map();
function library(url){
  if(!loaded.has(url)){
    const script=document.createElement('script');
    script.src=url;
    loaded.set(url,new Promise((resolve,reject)=>{
      script.onload=resolve;
      script.onerror=()=>{
        loaded.delete(url);
        script.remove();
        reject(new Error('Unavailable: '+url));
      };
      document.head.append(script);
    }));
  }
  return loaded.get(url);
}
const select=root=>selector=>root.querySelector(selector);
const pad=n=>String(n).padStart(2,'0');

async function night(root,copy,anchor){
  const el=select(root);
  // The cover and the first frame both show 2026-06-25 at 20:00 UTC+8.
  // Reuse the cover until the visitor requests a different lighting angle.
  const cover=new Image();
  cover.src='/assets/works/moon-320.webp';
  await Promise.all([
    library('/tools/sky-wheel/astronomy.min.js'),
    library('/tools/moon/surface.js?v=3'),
    cover.decode().catch(()=>{})
  ]);
  const canvas=el('canvas'),day=el('#day'),play=el('#play');
  const phases=[];
  let texture='idle';
  function render(phase){
    if(MoonSurface.draw(canvas,phase.fraction,phase.waxing))return;
    if(day.value===day.defaultValue&&cover.naturalWidth){
      const ctx=canvas.getContext('2d');
      ctx.resetTransform();
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(cover,0,0,canvas.width,canvas.height);
      return;
    }
    MoonSurface.paint(canvas,phase.fraction,phase.waxing);
    if(texture!=='idle')return;
    texture='loading';
    // A date can change before the texture arrives. Always draw the latest.
    MoonSurface.prepare(canvas.width).then(()=>{
      texture='ready';
      const latest=phases[Number(day.value)];
      MoonSurface.draw(canvas,latest.fraction,latest.waxing);
    }).catch(()=>{texture='unavailable'});
  }
  day.ariaLabel=pick('2026 年 6 月日期','Day in June 2026');
  function draw(){
    const n=Number(day.value);
    const phase=phases[n]??=MoonSurface.phaseAt(Date.UTC(2026,5,n,12));
    const date='2026-06-'+pad(day.value);
    render(phase);
    canvas.style.transform='scale('+355000/phase.km+')';
    const name=(phase.near?pick('近','Near '):'')+phase.name;
    const light=(phase.fraction*100).toFixed(1)+'%';
    el('#stamp').textContent=date.replaceAll('-','.')+' · 20:00 UTC+8';
    el('#phase').textContent=name;
    el('#fraction').textContent=light;
    day.style.setProperty('--elapsed',(day.value-1)/29*100+'%');
    day.setAttribute('aria-valuetext',[date,name,light].join(' · '));
    anchor(date);
  }
  let timer,firstPlay=true;
  const pause=()=>{
    clearInterval(timer);
    timer=null;
    play.ariaLabel=play.title=pick('播放六月的月相','Play the phases of June');
    el('#play path').setAttribute('d','M7 5v14l12-7z');
  };
  play.onclick=()=>{
    if(timer)return pause();
    if(texture==='unavailable')texture='idle';
    if(firstPlay||day.value==='30')day.value=1;
    firstPlay=false;
    draw();
    play.ariaLabel=play.title=pick('暂停播放','Pause');
    el('#play path').setAttribute('d','M6 5h4v14H6zM14 5h4v14h-4z');
    timer=setInterval(()=>{
      day.stepUp();
      draw();
      if(day.value==='30')pause();
    },400);
  };
  day.oninput=()=>{firstPlay=false;pause();draw()};
  day.onpointerdown=pause;
  window.addEventListener('online',()=>{
    if(texture==='unavailable'){
      texture='idle';
      draw();
    }
  });
  pause();
  draw();
  return {pause};
}

async function palette(root,copy){
  const el=select(root);
  const photo=new Image();
  photo.src='/assets/works/arch.webp';
  await Promise.all([
    photo.decode(),
    library('/tools/photo-palette/colors.js?v=2'),
    library('/assets/vendor/color-thief-2.6.0.js').catch(()=>{}) // Optional: grid sampling works without it.
  ]);
  const canvas=el('canvas'),button=el('#sampler'),spot=el('#spot'),sample=el('#color');
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(photo,0,0,canvas.width,canvas.height);
  let x=Math.floor(canvas.width*.495),y=Math.floor(canvas.height*.53),color;
  let scale,cropX,cropY;
  const copyColor=hex=>copy(hex,pick('已复制 ','Copied ')+hex);
  function preview(hex){
    const {ink,ratio}=PaletteColors.contrast(hex);
    el('#hex').textContent=hex;
    Object.assign(el('#color i').style,{background:hex,color:ink});
    el('#ratio').textContent=ratio+':1';
    el('#ratio').ariaLabel=pick('文字对比度 ','Text contrast ')+ratio+':1';
    sample.ariaLabel=hex+pick('，复制色值',', copy color');
    color=hex;
  }
  // Store source pixels, not viewport percentages. Keep the crop centered
  // until a rotation would push the selected pixel outside the viewport.
  function layout(){
    const {width,height}=button.getBoundingClientRect();
    if(!width||!height)return;
    scale=Math.max(width/canvas.width,height/canvas.height);
    const crop=(size,view,point)=>{
      const extra=Math.max(0,size*scale-view);
      const position=(point+.5)*scale;
      const start=Math.max(position+17-view,Math.min(extra/2,position-17));
      return Math.min(extra,Math.max(0,start));
    };
    cropX=crop(canvas.width,width,x);
    cropY=crop(canvas.height,height,y);
    canvas.style.objectPosition=(-cropX)+'px '+(-cropY)+'px';
    read();
  }
  function read(){
    preview(PaletteColors.hex(context.getImageData(x,y,1,1).data));
    Object.assign(spot.style,{
      left:((x+.5)*scale-cropX)+'px',
      top:((y+.5)*scale-cropY)+'px',
      background:color
    });
    button.ariaLabel=pick('点图取色，方向键微调，回车复制。当前 ','Pick a color. Arrow keys fine-tune, Enter copies. Current color ')+color;
  }
  function point(left,top){
    const rect=button.getBoundingClientRect();
    const pixel=(n,view,offset,limit)=>{
      const visible=Math.max(0,Math.min(view,n));
      return Math.max(0,Math.min(limit-1,Math.floor((visible+offset)/scale)));
    };
    x=pixel(left,rect.width,cropX,canvas.width);
    y=pixel(top,rect.height,cropY,canvas.height);
    read();
  }
  button.onclick=event=>{
    if(!event.detail)return copyColor(color);
    const rect=button.getBoundingClientRect();
    point(event.clientX-rect.left,event.clientY-rect.top);
  };
  button.onkeydown=e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!delta)return;
    e.preventDefault();
    const step=e.shiftKey?10:1;
    point((x+.5+delta[0]*step)*scale-cropX,(y+.5+delta[1]*step)*scale-cropY);
  };
  sample.onclick=()=>copyColor(color);
  for(const hex of PaletteColors.extract(canvas,6)){
    const chip=document.createElement('button');
    chip.style.background=hex;
    chip.title=chip.ariaLabel=pick('复制色值 ','Copy color ')+hex;
    chip.onclick=()=>copyColor(hex);
    el('#chips').append(chip);
  }
  new ResizeObserver(layout).observe(button);
  const method=PaletteColors.hasColorThief()?null:pick('网格取色 · WCAG','Grid sampling · WCAG');
  return {show:layout,method};
}

async function ledger(root){
  const el=select(root);
  await library('/tools/invoice-organizer/core.js?v=4');
  const files=await InvoiceCore.samples();
  const rows=[];
  for(const file of files){
    const data=await InvoiceCore.extract(file);
    if(!data.number||!data.date||!data.amount)throw new Error('Incomplete sample');
    rows.push({...data,name:file.name});
  }
  const fields=[],duplicate=el('#duplicate'),csv=el('#csv'),verdict=el('#verdict');
  // Restore the last checked set together, including edits made before the demo.
  let lastValid=rows;
  function data(){
    return rows.map((row,i)=>({...row,number:fields[i].validity.valid?fields[i].value:''}));
  }
  function refresh(){
    const current=data();
    const {pending,repeated,total}=InvoiceCore.review(current);
    if(!pending)lastValid=current;
    el('#sum').textContent=total;
    verdict.dataset.issue=String(!!pending);
    verdict.textContent=current.some(row=>!row.number)
      ?pick('请填 8 位半角数字','Use 8 digits (0–9)')
      :pending?pick(pending+' 份待核对',pending+' to review'):pick('已核对','Checked');
    fields.forEach((field,i)=>field.setAttribute('aria-invalid',String(repeated[i]||!field.validity.valid)));
    duplicate.textContent=pending?pick('还原号码','Restore numbers'):pick('模拟重复号码','Try a duplicate');
    csv.disabled=!!pending;
    return pending;
  }
  for(const row of rows){
    const tr=document.createElement('tr');
    // Validate the whole input. maxlength would silently accept the first eight digits of a longer paste.
    tr.innerHTML='<td></td><td><input type="text" inputmode="numeric" pattern="[0-9]{8}" required></td><td></td>';
    tr.cells[0].textContent=row.date.slice(5).replace('-','/');
    const field=tr.querySelector('input');
    field.value=row.number;
    field.ariaLabel=pick('示例发票号码，第 '+(fields.length+1)+' 行，8 位数字','Invoice number '+(fields.length+1)+', 8 digits');
    field.oninput=refresh;
    tr.cells[2].textContent=Number(row.amount).toFixed(2);
    fields.push(field);
    el('tbody').append(tr);
  }
  duplicate.onclick=()=>{
    if(refresh())fields.forEach((field,i)=>{field.value=lastValid[i].number});
    else fields[0].value=fields[1].value;
    refresh();
  };
  csv.onclick=()=>{
    if(refresh())return;
    const url=URL.createObjectURL(new Blob([InvoiceCore.csv(data())],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;
    a.download='Gary-Sample-Invoices.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  refresh();
}

async function classic(root,copy,anchor){
  const el=select(root);
  await library('/tools/zhouyi/book.js?v=8');
  const table=new Map(book.hexagrams.map(g=>[g.binary,g]));
  const start=book.hexagrams.find(g=>g.number===3);
  let entry=start;
  const bars=el('#lines');
  const tags=['初','二','三','四','五','上'];
  bars.ariaLabel=pick('从下往上点击爻画','Change a line, counted from the bottom');
  for(let i=5;i>=0;i--){
    const button=document.createElement('button');
    button.dataset.index=i;
    button.onclick=()=>{
      const bits=Array.from(entry.binary);
      bits[i]=bits[i]==='1'?'0':'1';
      entry=table.get(bits.join(''));
      draw();
    };
    bars.append(button);
  }
  function draw(){
    for(const btn of bars.children){
      const i=Number(btn.dataset.index);
      const solid=entry.binary[i]==='1';
      btn.ariaLabel=pick(tags[i]+'爻，'+(solid?'阳':'阴'),'Line '+(i+1)+(solid?', solid':', broken'));
      btn.setAttribute('aria-pressed',String(solid));
    }
    el('#sequence').textContent='第 '+entry.number+' 卦';
    el('#character').textContent=entry.name.zh_hans;
    el('#sound').textContent=entry.name.pinyin;
    el('#text').textContent=entry.judgment.zh_hans;
    const count=Array.from(entry.binary).filter((bit,i)=>bit!==start.binary[i]).length;
    el('#change').textContent=count?
      pick('屯 → '+entry.name.zh_hans+' · '+count+' 爻变化',start.name.pinyin+' → '+entry.name.pinyin+' · '+count+(count===1?' change':' changes')):
      pick('水雷屯 · 初始卦象','Zhūn · Original');
    el('#reset').disabled=!count;
    anchor('gua-'+entry.number);
  }
  el('#reset').onclick=()=>{entry=start;draw()};
  draw();
}

export const setup={night,palette,ledger,classic};
