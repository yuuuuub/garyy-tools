// The worker owns the list of allowed files. The page sends only an action.
(() => {
  const byId=id=>document.getElementById(id);
  const trigger=byId('openPack');
  const dialog=byId('offlinePack');
  const status=byId('packStatus');
  const save=byId('savePack');
  const check=byId('checkPack');
  const remove=byId('removePack');
  const tour=byId('startTour');
  const pdf=document.querySelector('.bio a[download]');
  let returnPoint;
  // kit.js registers the worker. Without it, only an existing controller
  // can serve a saved presentation or answer a status request.
  const supported='serviceWorker' in navigator && 'caches' in window &&
    (typeof mountMast==='function' || !!navigator.serviceWorker.controller);
  let busy=false;
  let saved=false;

  byId('closePack').setAttribute('aria-label',pick('关闭','Close'));
  dialog.querySelector('nav').setAttribute('aria-label',pick('演示项目','Demo projects'));

  function display(state,text) {
    status.dataset.state=state;
    status.textContent=text;
    if(check){
      check.hidden=!supported||(!saved&&state!=='error');
      check.setAttribute('aria-disabled',String(busy));
    }
    remove.disabled=busy;
    remove.hidden=!saved;
    if(tour)tour.hidden=state!=='ready';
    refreshDownloads();
  }

  async function askWorker(action) {
    let timeout,port,recheck;
    const deadline=new Promise((_,reject)=>{
      timeout=setTimeout(()=>reject(new Error('No reply')), action==='save'?120000:15000);
    });
    try{
      const registration=await Promise.race([navigator.serviceWorker.ready,deadline]);
      const response=new Promise((resolve,reject)=>{
        const send=worker=>{
          if(!worker)return;
          port?.close();
          const channel=new MessageChannel();
          port=channel.port1;
          port.onmessage=({data})=>{
            if(data.error)reject(Object.assign(new Error('Cache unavailable'),data));
            else resolve(data);
          };
          worker.postMessage({type:'showcase',action},[channel.port2]);
        };
        // A returning visitor may still be controlled by a version that did
        // not understand this request. Only replay a read, never a mutation.
        if(action==='status'){
          recheck=()=>send(navigator.serviceWorker.controller);
          navigator.serviceWorker.addEventListener('controllerchange',recheck);
        }
        send(registration.active);
      });
      return await Promise.race([response,deadline]);
    }finally{
      clearTimeout(timeout);
      if(recheck)navigator.serviceWorker.removeEventListener('controllerchange',recheck);
      port?.close();
    }
  }

  function inventory(result) {
    if(!Number.isInteger(result.total))return '';
    return pick('已缓存 '+result.present+' / '+result.total+' 个文件。',result.present+' of '+result.total+' files cached. ');
  }

  async function update(action) {
    if(busy)return;
    if(!supported){
      display('error',pick('此浏览器无法保存离线包。可以返回首页下载 PDF。','Offline storage is unavailable here. You can download the PDF on the homepage.'));
      save.hidden=true;
      return;
    }
    busy=true;
    if(action==='save')display('saving',pick('正在保存作品和示例，可以关闭窗口。','Saving the projects and samples. You can close this dialog.'));
    else display('checking',pick('正在检查离线文件…','Checking offline files…'));
    try{
      const result=await askWorker(action);
      // Older workers only report ready, even if the pack predates the tour.
      saved=result.stored??result.ready;
      busy=false;
      if(result.ready&&result.stored)display('ready',inventory(result)+pick('离线包已就绪。','Ready for offline use.'));
      else if(saved)display('outdated',inventory(result)+pick('离线包不完整，请联网更新。','Incomplete copy. Go online to update.'));
      else if(action==='remove')display('empty',pick('离线包已移除。收藏和浏览记录仍保留。','Offline copy removed. Favorites and history are unchanged.'));
      else display('empty',pick('约 5 MB，仅含公开资源。个人文件不会被保存。','About 5 MB. Only public resources are saved. Your files stay out of the copy.'));
    }catch(error){
      busy=false;
      if(typeof error.stored==='boolean'||typeof error.ready==='boolean')saved=error.stored??error.ready;
      if(action==='save'&&error.ready&&error.stored){
        display('error',inventory(error)+pick('更新失败，原离线包仍齐全。','Update failed. The previous copy is complete.'));
        if(tour)tour.hidden=false;
      }else if(action==='save'&&error.stored){
        display('error',inventory(error)+pick('更新失败，离线包不完整，请联网重试。','Update failed. Your copy is incomplete. Try again online.'));
      }else{
        display('error',pick('未能完成，请检查网络和浏览器存储空间后重试。','Please check your connection and browser storage, then try again.'));
      }
    }
  }
  function open(source){
    if(dialog.open)return;
    if(source)history.pushState({offlinePack:{source,top:window.scrollY}},'','#offline');
    returnPoint=history.state?.offlinePack;
    dialog.showModal();
    update('status');
  }
  trigger.hidden=!supported;
  trigger.onclick=()=>open('footer');
  save.onclick=()=>update('save');
  remove.onclick=()=>update('remove');
  if(check)check.onclick=()=>update('status');
  if(supported)navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(dialog.open&&!busy)update('status');
  });
  dialog.addEventListener('close',()=>{
    if(dialog.open||location.hash!=='#offline')return;
    // A link straight to #offline has no opener to go back to.
    if(returnPoint)history.back();
    else history.replaceState(history.state,'',location.pathname+location.search);
  });
  function fromLink(){
    if(location.hash==='#offline')return open();
    if(dialog.open)dialog.close();
    if(!returnPoint)return;
    // Returning to a fragment can scroll to its heading instead of the button.
    const target=returnPoint.source==='pdf'?pdf:trigger;
    window.scrollTo({top:returnPoint.top,behavior:'instant'});
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest',behavior:'instant'});
    returnPoint=null;
  }
  window.addEventListener('hashchange',fromLink);
  document.addEventListener('DOMContentLoaded',fromLink);

  // The longer casebook is a separate online download. The offline copy
  // already contains each printable note and both one-page summaries.
  const book=byId('casebook');
  function refreshDownloads(){
    const online=navigator.onLine;
    book.hidden=!online;
    save.disabled=busy||!online;
    let label=saved?pick('更新离线包','Update copy'):pick('保存到此设备','Save on device');
    if(!online)label=saved?pick('联网后可更新','Go online to update'):pick('联网后可保存','Go online to save');
    if(status.dataset.state==='saving')label=pick('正在保存…','Saving…');
    save.querySelector('span').textContent=label;
  }
  refreshDownloads();
  window.addEventListener('online',refreshDownloads);
  window.addEventListener('offline',refreshDownloads);

  // Download links can bypass service workers. Make the saved PDF available
  // as a short-lived blob when the browser reports that it is offline.
  pdf.addEventListener('click',async event=>{
    if(navigator.onLine||!supported)return;
    event.preventDefault();
    const response=await caches.match(pdf.href).catch(()=>null);
    if(!response){
      open('pdf');
      return;
    }
    const file=document.createElement('a');
    file.href=URL.createObjectURL(await response.blob());
    file.download=pdf.pathname.split('/').pop();
    document.body.append(file);
    file.click();
    file.remove();
    setTimeout(()=>URL.revokeObjectURL(file.href),30000);
  });
})();
