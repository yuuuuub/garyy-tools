'use strict';
(() => {
  const get=id=>document.getElementById(id);
  const files=get('files'), rows=get('rows'), info=get('info'), drop=get('drop');
  const entries=[];
  const progress=get('readProgress');
  async function loadZip(){
    if(window.fflate)return;
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='vendor/fflate.js';
      script.onload=resolve;
      script.onerror=reject;
      document.head.append(script);
    });
  }
  let busy=false;
  for(const mode of document.querySelectorAll('#modes button')){
    mode.onclick=()=>{
      for(const button of mode.parentNode.children){
        button.setAttribute('aria-pressed',button===mode);
        get(button.getAttribute('aria-controls')).hidden=button!==mode;
      }
    };
  }
  async function extract(file){
    const pdf=await import('./vendor/pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',location.href).href;
    const loading=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,
        cMapUrl:new URL('./vendor/cmaps/',location.href).href,cMapPacked:true});
    try{
      const doc=await loading.promise;
      const page=await doc.getPage(1);
      const text=(await page.getTextContent()).items.map(i=>i.str).join('').normalize('NFKC').replace(/\s+/g,'');
      const d=text.match(/(?:开票日期:?)?(20\d{2})[年.\/-](\d{1,2})[月.\/-](\d{1,2})/);
      // A date may immediately follow the invoice number after whitespace removal.
      const numberText=text.replace(/20\d{2}[年.\/-]\d{1,2}[月.\/-]\d{1,2}/g,' ');
      const number=numberText.match(/(?:发票号(?:码)?|票据号码|Invoice(?:No\.?|Number|#))[:：]?(\d{8,20})/i);
      const amount=text.match(/(?:小写\)?|价税合计|Total(?:Amount)?):?[¥￥]?[+-]?[\d,]+\.\d{2}/i)?.[0].match(/[+-]?[\d,]+\.\d{2}/)?.[0];
      return {date:d?d[1]+'-'+d[2].padStart(2,'0')+'-'+d[3].padStart(2,'0'):'',number:number?.[1]||'',amount:amount?.replaceAll(',','')||''};
    } finally {await loading.destroy()}
  }
  function update(){
    const complete=entries.filter(e=>e.amount.value!==''&&e.amount.validity.valid);
    const cents=complete.reduce((sum,e)=>sum+Math.round(Number(e.amount.value)*100),0);
    const counts=new Map();
    for(const {number} of entries){
      const n=number.value.trim();
      if(n)counts.set(n,(counts.get(n)||0)+1);
    }
    let duplicate=false;
    for(const {number,warning} of entries){
      const repeated=counts.get(number.value.trim())>1;
      if(repeated)duplicate=true;
      warning.hidden=!repeated;
    }
    get('summary').textContent=entries.length+' 份发票 · 已填合计 ¥'+(cents/100).toFixed(2)
      +(complete.length<entries.length?' · '+(entries.length-complete.length)+' 份金额待核对':'')
      +(duplicate?' · 号码重复，请核对':'');
    get('ledger').hidden=!entries.length;
    get('zip').disabled=get('csv').disabled=busy||entries.some(e=>!e.amount.validity.valid);
  }
  function add(file,values){
    const row=document.createElement('div');
    row.className='entry';
    row.innerHTML='<div><a target="_blank" rel="noopener"></a><button>移除</button></div>'+
      '<label>开票日期<input type="date"></label><label>发票号码<input type="text" maxlength="40" placeholder="待核对"><small hidden>号码重复</small></label>'+
      '<label>含税金额（元）<input type="number" step="0.01" placeholder="待核对" min="-9999999999" max="9999999999"></label>';
    const a=row.querySelector('a');
    a.textContent=file.name;a.href=URL.createObjectURL(file);
    const [date,number,amount]=row.querySelectorAll('input');
    date.value=values.date||'';number.value=values.number||'';amount.value=values.amount||'';
    const entry={file,date,number,amount,url:a.href,warning:row.querySelector("small")};
    row.oninput=update;
    row.querySelector('button').onclick=()=>{
      entries.splice(entries.indexOf(entry),1);URL.revokeObjectURL(entry.url);row.remove();update();
    };
    entries.push(entry);rows.append(row);update();
  }
  async function process(list){
    if(busy)return;
    busy=true;files.disabled=get('clear').disabled=true;update();
    progress.max=list.length;
    progress.value=0;
    progress.hidden=false;
    let skipped=0,total=entries.reduce((sum,e)=>sum+e.file.size,0);
    try{
      for(const [i,file] of list.entries()){
        progress.value=i;
        if(!/\.pdf$/i.test(file.name)||total+file.size>100*1024**2||
           entries.some(e=>e.file.name===file.name&&e.file.size===file.size&&e.file.lastModified===file.lastModified)){
          skipped++;continue;
        }
        info.textContent='正在读取 '+(i+1)+' / '+list.length;
        const values=await extract(file).catch(()=>({}));
        total+=file.size;
        add(file,values);
      }
      info.textContent=(skipped?'已跳过 '+skipped+' 个重复、超额或非 PDF 文件。':'')+'每份仅读取第一页，请核对原件。未识别的字段可手动补录。';
    }finally{
      progress.hidden=true;
      busy=false;files.disabled=get('clear').disabled=false;files.value='';update();
    }
  }
  files.onchange=()=>process(Array.from(files.files));
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');process(Array.from(e.dataTransfer.files))};
  get('clear').onclick=()=>{
    entries.forEach(e=>URL.revokeObjectURL(e.url));entries.length=0;rows.replaceChildren();update();info.textContent='列表已清空。原始文件仍保留在设备上。';
  };
  function csv(){
    const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
    const safe=v=>quote(/^[\s=+@-]/.test(v)?"'"+v:v);
    return '\uFEFF文件名,开票日期,发票号码,含税金额（元）\r\n'+entries.map(e=>{
      const n=e.number.value.trim();
      return [safe(e.file.name),e.date.value,/^\d+$/.test(n)?quote('="'+n+'"'):safe(n),e.amount.value===''?'':Number(e.amount.value).toFixed(2)].join(',');
    }).join('\r\n');
  }
  function save(name,blob){
    const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  get('csv').onclick=()=>save('发票台账.csv',new Blob([csv()],{type:'text/csv;charset=utf-8'}));
  get('zip').onclick=async()=>{
    if(busy)return;
    busy=true;update();get('local').inert=true;
    try{
      get('zip').textContent='正在打包…';
      await loadZip();
      const data={'发票台账.csv':fflate.strToU8(csv())};
      for(const [i,e] of entries.entries()){
        const name=[e.date.value||'日期待核对',e.number.value.replace(/[^0-9a-z_-]/gi,'')||'待核对',e.amount.value||'待核对',i+1].join('_');
        data[name+'.pdf']=new Uint8Array(await e.file.arrayBuffer());
      }
      save('发票归档.zip',new Blob([fflate.zipSync(data,{level:0})],{type:'application/zip'}));
    }catch{info.textContent='打包失败，请减少文件数量后重试。'}
    finally{get('zip').textContent='打包发票与台账';busy=false;get('local').inert=false;update()}
  };
})();
