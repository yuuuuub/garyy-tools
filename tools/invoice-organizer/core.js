// The full ledger and interactive tour use the same parser and validation.
// Resolve vendor assets relative to this script, independent of the hosting page.
const InvoiceCore=(()=>{
  const base=new URL('.',document.currentScript.src);
  async function extract(file){
    const pdf=await import('./vendor/pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',base).href;
    const loading=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,
        cMapUrl:new URL('./vendor/cmaps/',base).href,cMapPacked:true});
    try{
      const doc=await loading.promise;
      const page=await doc.getPage(1);
      const {items}=await page.getTextContent();
      return parseText(items.map(i=>i.str+(i.hasEOL?'\n':'')).join(''));
    } finally {await loading.destroy()}
  }

  function issueDate(text){
    // Keep the date on its own line. A quantity below a single-digit day
    // must not turn June 1 into June 12. Labels can wrap to the next line.
    const source=text.replace(/[^\S\n]+/g,' ');
    const explicit=/(?:开\s*票\s*(?:日\s*期|时\s*间)|开\s*具\s*日\s*期|填\s*开\s*日\s*期|\b(?:invoice\s*date|issue\s*date|date\s*of\s*issue|date\s*issued|issued\s*on)(?![a-z]))/gi;
    let labels=[...source.matchAll(explicit)];
    if(!labels.length)labels=[...source.matchAll(/^ *(?:日期|date)(?=[:\s\d])/gim)];
    // Never borrow a due or service date when the invoice date is absent.
    if(!labels.length&&!/date|日期|到期|期限/i.test(source)){
      labels=[...source.matchAll(/^ *(?=20\d{2} *[年.\/-])/gm)];
    }
    const dates=new Set();
    for(const label of labels){
      const offset=label.index+label[0].length;
      const match=source.slice(offset,offset+48).match(/^ *:? *\n? *(20\d{2}) *(年|[.\/-]) *(\d{1,2}) *(月|[.\/-]) *(\d{1,2})(?!\d)/);
      if(!match)return '';
      const [,year,a,month,b,day]=match;
      if((a==='年'?'月':a)!==b)return '';
      const iso=year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');
      if(new Date(Date.UTC(+year,+month-1,+day)).toISOString().slice(0,10)!==iso)return '';
      dates.add(iso);
    }
    return dates.size===1?[...dates][0]:'';
  }

  function parseText(raw){
    // Keep PDF line boundaries for totals. A substring match on "Total"
    // also accepts "Subtotal", "Sub-total" and unrelated tax subtotals.
    const normalized=raw.normalize('NFKC').replace(/\r\n?/g,'\n');
    const lines=normalized.replace(/[^\S\n]+/g,'');
    const totals=new Set();
    // The ledger is denominated in yuan. Do not truncate extra decimals
    // or treat a foreign currency code following a number as CNY.
    const label=/(?:小写\)?|价税合计|^(?:Grand)?Total(?:Amount)?):?\n?(?:CNY|RMB|¥)?([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})(?:CNY|RMB)?(?![.,\da-z$€£%])/gim;
    for(const match of lines.matchAll(label)){
      totals.add(match[1].replaceAll(',',''));
    }
    // Conflicting amounts need a human check before either export is enabled.
    const amount=totals.size===1?[...totals][0]:'';
    // A label can wrap, but digits on the next line may be a quantity.
    // Separate adjacent dates and validate the entire number before accepting it.
    const numberText=lines.replace(/20\d{2}[年.\/-]\d{1,2}[月.\/-]\d{1,2}/g,' ');
    const numberLabel=/(?:发票\n?号码?|票据\n?号码|Invoice\n?(?:No\.?|Number|#)):?\n*(\d+)/gi;
    const numbers=new Set();
    for(const match of numberText.matchAll(numberLabel))numbers.add(match[1]);
    const [candidate]=numbers;
    const number=numbers.size===1&&/^\d{8,20}$/.test(candidate)?candidate:'';
    return {date:issueDate(normalized),number,amount};
  }

  function samples(){
    return Promise.all(['01','02','03'].map(async id=>{
      const name='sample-'+id+'.pdf';
      const response=await fetch(new URL('demo/'+name,base));
      if(!response.ok)throw new Error('Demo unavailable');
      return new File([await response.blob()],name,{type:'application/pdf'});
    }));
  }

  function review(rows){
    const counts=new Map();
    for(const row of rows){
      const id=row.number.trim();
      if(id)counts.set(id,(counts.get(id)||0)+1);
    }
    let pending=0,cents=0;
    const repeated=rows.map(row=>{
      const id=row.number.trim();
      const duplicate=counts.get(id)>1;
      const validSum=row.amount!==''&&Number.isFinite(Number(row.amount));
      if(!id||duplicate||!row.date||!validSum)pending++;
      if(validSum)cents+=Math.round(Number(row.amount)*100);
      return duplicate;
    });
    const total='¥'+(cents/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
    return {pending,repeated,total};
  }

  function csv(rows){
    const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
    const safe=v=>quote(/^[\s=+@-]/.test(v)?"'"+v:v);
    return '\uFEFF文件名,开票日期,发票号码,含税金额（元）\r\n'+rows.map(e=>{
      const n=e.number.trim();
      return [safe(e.name),e.date,/^\d+$/.test(n)?quote('="'+n+'"'):safe(n),e.amount===''?'':Number(e.amount).toFixed(2)].join(',');
    }).join('\r\n');
  }
  return {extract,parseText,samples,review,csv};
})();
