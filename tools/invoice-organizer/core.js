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
      const text=(await page.getTextContent()).items.map(i=>i.str).join('').normalize('NFKC').replace(/\s+/g,'');
      const d=text.match(/(?:开票日期:?)?(20\d{2})[年.\/-](\d{1,2})[月.\/-](\d{1,2})/);
      // A date may immediately follow the invoice number after whitespace removal.
      const numberText=text.replace(/20\d{2}[年.\/-]\d{1,2}[月.\/-]\d{1,2}/g,' ');
      const number=numberText.match(/(?:发票号(?:码)?|票据号码|Invoice(?:No\.?|Number|#))[:：]?(\d{8,20})/i);
      const amount=text.match(/(?:小写\)?|价税合计|Total(?:Amount)?):?[¥￥]?[+-]?[\d,]+\.\d{2}/i)?.[0].match(/[+-]?[\d,]+\.\d{2}/)?.[0];
      return {date:d?d[1]+'-'+d[2].padStart(2,'0')+'-'+d[3].padStart(2,'0'):'',number:number?.[1]||'',amount:amount?.replaceAll(',','')||''};
    } finally {await loading.destroy()}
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
  return {extract,samples,review,csv};
})();
