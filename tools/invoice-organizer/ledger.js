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
  let busy=false, demoMode=false;
  document.addEventListener('beforelanguagechange',event=>{
    if((busy||entries.length||get('password').value)&&!confirm(pick('切换语言会清空当前文件和未保存的修改，继续吗？','Changing language clears the current files and edits. Continue?')))event.preventDefault();
  });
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
    const counts=new Map();
    for(const {number} of entries){
      const n=number.value.trim();
      if(n)counts.set(n,(counts.get(n)||0)+1);
    }
    let pending=0, duplicate=false, cents=0;
    for(const {number,warning,amount,date} of entries){
      const repeated=counts.get(number.value.trim())>1;
      if(repeated)duplicate=true;
      warning.hidden=!repeated;
      if(repeated||!date.validity.valid||!number.value.trim()||!amount.validity.valid)pending++;
      if(amount.validity.valid)cents+=Math.round(Number(amount.value)*100);
    }
    if(!entries.length&&!busy)demoMode=false;
    get('quantity').textContent=entries.length+pick(' 份','');
    get('sum').textContent='¥'+(cents/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
    get('pending').textContent=pending+pick(' 份','');
    get('pending').classList.toggle('attention',!!pending);
    get('review').textContent=pending?(duplicate?pick('号码重复，请修改或移除重复项。','Please fix or remove duplicate numbers.'):pick('请补全标记的字段再导出。','Complete the marked fields to export.')):'';
    get('ledger').hidden=!entries.length;
    get('local').classList.toggle('populated',entries.length>0);
    get('local').classList.toggle('demo',demoMode);
    get('demoLabel').hidden=!demoMode;
    get('clear').textContent=demoMode?pick('退出示例','Exit demo'):pick('清空列表','Clear all');
    get('demo').disabled=busy;
    files.disabled=busy||demoMode;
    get('clear').disabled=busy;
    get('zip').disabled=get('csv').disabled=busy||!!pending;
    rows.querySelectorAll('button').forEach(b=>b.disabled=busy);
  }
  function add(file,values){
    const row=document.createElement('div');
    row.className='entry';
    row.innerHTML='<div><a target="_blank" rel="noopener"></a><button>移除</button></div>'+
      '<label>开票日期<input required type="date"></label><label>发票号码<input required type="text" pattern=".*\\S.*" maxlength="40" placeholder="待核对"><small hidden>号码重复</small></label>'+
      '<label>含税金额（元）<input required type="number" step="0.01" placeholder="待核对" min="-9999999999" max="9999999999"></label>';
    if(english){
      row.querySelector('button').textContent='Remove';
      row.querySelector('small').textContent='Duplicate';
      row.querySelectorAll('label').forEach((label,i)=>{
        label.firstChild.textContent=['Date','Invoice number','Total (CNY)'][i];
        label.querySelector('input').placeholder='Review';
      });
    }
    const a=row.querySelector('a');
    a.textContent=file.name;a.href=URL.createObjectURL(file);
    const [date,number,amount]=row.querySelectorAll('input');
    date.value=values.date||'';number.value=values.number||'';amount.value=values.amount||'';
    const entry={file,date,number,amount,url:a.href,warning:row.querySelector("small")};
    row.oninput=update;
    row.querySelector('button').setAttribute('aria-label',pick('移除 ','Remove ')+file.name);
    row.querySelector('button').onclick=()=>{
      entries.splice(entries.indexOf(entry),1);URL.revokeObjectURL(entry.url);row.remove();update();
      if(!entries.length)info.textContent=pick('列表已清空。请选择文件或重新体验示例。','List cleared. Choose files or reload samples.');
    };
    entries.push(entry);rows.append(row);
  }
  async function process(list, demo=false){
    if(busy||demoMode||!list.length)return;
    demoMode=demo;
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
        info.textContent=pick('正在读取 ','Reading ')+(i+1)+' / '+list.length;
        const values=await extract(file).catch(()=>({}));
        total+=file.size;
        add(file,values);
      }
      info.textContent=demo?pick('这三份 PDF 为虚构示例。试着改一笔金额，或输入相同的发票号码。退出示例后可添加自己的文件。','Sample files only. Try editing a total or entering a duplicate number. Exit the demo to import your own files.'):(skipped?pick('已跳过 ','Skipped ')+skipped+pick(' 个重复、超额或非 PDF 文件。',' duplicate, oversized or non-PDF file(s). '):'')+pick('每份仅读取第一页，请核对原件。未识别的字段可手动补录。','Only the first page is read. Check each original and enter any missing details.');
    }finally{
      progress.hidden=true;
      busy=false;files.disabled=get('clear').disabled=false;files.value='';update();
    }
  }
  get('demo').onclick=async()=>{
    if(busy||entries.length)return;
    busy=true;
    update();
    info.textContent=pick('正在准备示例文件…','Preparing examples…');
    try {
      const list=await Promise.all(['01','02','03'].map(async id=>{
        const name='sample-'+id+'.pdf';
        const response=await fetch('demo/'+name);
        if(!response.ok)throw new Error('Demo unavailable');
        return new File([await response.blob()],name,{type:'application/pdf'});
      }));
      busy=false;
      await process(list,true);
    } catch {
      busy=false;
      update();
      info.textContent=pick('示例文件暂时不可用。请联网后重试，或选择本地文件。','Samples unavailable. Reconnect and try again or use your own files.');
    }
  };
  files.onchange=()=>process(Array.from(files.files));
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');process(Array.from(e.dataTransfer.files))};
  get('clear').onclick=()=>{
    if(location.hash==='#demo')history.replaceState(null,'',location.pathname+location.search);
    entries.forEach(e=>URL.revokeObjectURL(e.url));entries.length=0;rows.replaceChildren();update();info.textContent=pick('列表已清空。请选择文件或重新体验示例。','List cleared. Choose files or reload samples.');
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
      get('zip').textContent=pick('正在打包…','Creating ZIP…');
      await loadZip();
      const data={'发票台账.csv':fflate.strToU8(csv())};
      for(const [i,e] of entries.entries()){
        const name=[e.date.value||'日期待核对',e.number.value.replace(/[^0-9a-z_-]/gi,'')||'待核对',e.amount.value||'待核对',i+1].join('_');
        data[name+'.pdf']=new Uint8Array(await e.file.arrayBuffer());
      }
      save('发票归档.zip',new Blob([fflate.zipSync(data,{level:0})],{type:'application/zip'}));
    }catch{info.textContent=pick('打包失败，请减少文件数量后重试。','Could not create ZIP. Try fewer files.')}
    finally{get('zip').textContent=pick('打包发票与台账','Download ZIP');busy=false;get('local').inert=false;update()}
  };
})();
