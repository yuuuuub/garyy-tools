// A live demo on demand. Resize the same browsing context instead of
// screenshotting or reloading it so edits survive a change of viewport.
(() => {
  const link=document.querySelector('.showcase');
  if(!link)return;
  if(!window.HTMLDialogElement)return;
  const project=document.querySelector('.pitch h1');
  const title=english?project.dataset.en:project.textContent;
  const hint=pick('交互预览','Live preview');
  const desktop=pick('桌面','Desktop'),mobile=pick('手机','Mobile');
  const launch=pick('独立打开','Open in a tab'),closeText=pick('关闭预览','Close preview');
  const icon=path=>'<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
  const play=icon('<path d="M7 4.8v14.4L19 12Z" fill="currentColor"/>');
  const screen=icon('<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8m-4 0v-3"/>');
  const phone=icon('<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 19h2"/>');
  document.querySelector('main').setAttribute('aria-label',pick('项目笔记','Case study')+' · '+title);
  link.setAttribute('aria-label',hint+' · '+title);
  link.setAttribute('aria-haspopup','dialog');
  link.insertAdjacentHTML('beforeend','<span class="preview-tag">'+play+hint+'</span>');

  const dialog=document.createElement('dialog');
  dialog.id='previewWindow';
  dialog.setAttribute('aria-label',hint+' · '+title);
  dialog.innerHTML='<div class="preview-bar">'+
    '<h2></h2>'+
    '<div class="sizes" role="group" aria-label="'+pick('预览宽度','Preview width')+'">'+
      '<button data-size="desktop" aria-pressed="true">'+screen+desktop+'</button>'+
      '<button data-size="mobile" aria-pressed="false">'+phone+mobile+'</button>'+
    '</div>'+
    '<div class="preview-actions"><a target="_blank" rel="noopener" aria-label="'+launch+'"><span>'+launch+'</span>'+glyph('arrow')+'</a>'+
      '<button id="exitPreview" aria-label="'+closeText+'" autofocus>'+glyph('close')+'</button></div>'+
    '</div>'+
    '<div class="preview-stage"><p role="status">'+pick('正在打开项目…','Loading project…')+'</p></div>';
  document.body.append(dialog);
  dialog.querySelector('h2').textContent=title;
  const stage=dialog.querySelector('.preview-stage');
  const status=stage.querySelector('p');
  const waiting=status.textContent;
  const openInTab=dialog.querySelector('a');
  const exit=dialog.querySelector('#exitPreview');
  const sizes=dialog.querySelectorAll('[data-size]');
  const frame=document.createElement('iframe');
  frame.title=hint+' · '+title;
  frame.referrerPolicy='same-origin';
  frame.addEventListener('load',()=>{
    // A visitor can close the dialog before its first load has finished.
    const doc=frame.contentDocument;
    const content=doc?.querySelector('main');
    if(!content||doc.body.dataset.page==='status'){
      frame.classList.remove('ready');
      frame.remove();
      status.textContent=pick('预览暂时无法加载，请独立打开。','Unable to load the preview. Open it in a new tab.');
      status.hidden=false;
      return;
    }
    status.hidden=true;
    content.setAttribute('aria-label',frame.title);
    const header=doc.querySelector('.mast');
    if(header)header.hidden=true;
    // Only the local invoice workflow is part of this demo.
    const modes=doc.querySelector('#modes [aria-controls="mail"]');
    if(modes)modes.closest('nav').hidden=true;
    doc.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!doc.querySelector('dialog[open]')){
        e.preventDefault();
        dialog.close();
      }
    });
    frame.classList.add('ready');
  });
  function openPreview(){
    if(dialog.open)return;
    openInTab.href=link.href;
    dialog.showModal();
    if(!frame.isConnected){
      status.textContent=waiting;
      status.hidden=false;
      frame.src=link.href;
      stage.append(frame);
    }
  }
  for(const size of sizes)size.onclick=()=>{
    stage.classList.toggle('narrow',size.dataset.size==='mobile');
    for(const button of sizes)button.setAttribute('aria-pressed',String(button===size));
  };
  exit.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    // Only unwind an entry created by the preview button. A shared link or
    // the PDF may have opened this page directly with no previous note.
    if(location.hash==='#preview'){
      if(history.state?.casePreview)history.back();
      else history.replaceState(null,'',location.pathname+location.search);
    }
    link.focus({preventScroll:true});
  });
  dialog.onclick=event=>{
    if(event.target!==dialog)return;
    const {left,right,top,bottom}=dialog.getBoundingClientRect();
    if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)dialog.close();
  };
  link.addEventListener('click',event=>{
    if(event.button||event.ctrlKey||event.shiftKey||event.altKey||event.metaKey)return;
    event.preventDefault();
    if(location.hash!=='#preview')history.pushState({casePreview:true},'','#preview');
    openPreview();
  });
  function fromLink(){
    if(location.hash==='#preview')openPreview();
    else if(dialog.open)dialog.close();
  }
  document.addEventListener('DOMContentLoaded',fromLink);
  window.addEventListener('hashchange',fromLink);
})();

// Sharing and printing use the same public example. Never read the iframe,
// visitor-supplied query parameters or files when constructing this address.
(() => {
  const aside=document.querySelector('.notes aside');
  if(!aside)return;
  const publicPage=new URL(document.querySelector('link[rel=canonical]').href);
  if(english||explicitLanguage)publicPage.searchParams.set('lang',pick('zh-CN','en'));
  publicPage.hash='preview';
  const qrIcon='<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM21 15v6h-6"/></svg>';
  const printer='<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1"/></svg>';
  const shareLabel=pick('分享示例','Share demo');
  const copyLabel=pick('复制链接','Copy link');
  const qrTitle=pick('手机扫码体验','Scan to try');
  aside.insertAdjacentHTML('beforeend',
    '<div class="note-actions">'+
      '<button id="printNote" type="button">'+printer+pick('打印笔记','Print case study')+'</button>'+
      '<button id="shareNote" type="button" aria-expanded="false" aria-controls="noteShare">'+qrIcon+shareLabel+'</button>'+
    '</div>'+
    '<div id="noteShare" hidden>'+
      '<div id="noteQR" aria-hidden="true"></div>'+
      '<div><strong>'+qrTitle+'</strong>'+
        '<p>'+pick('只分享公开示例，修改留在本页。','Your edits stay on this page.')+'</p>'+
        '<button type="button" id="copyNote">'+glyph('copy')+'<span role="status">'+copyLabel+'</span></button>'+
      '</div>'+
      '<input type="text" readonly hidden aria-label="'+pick('公开示例链接','Public demo link')+'">'+
    '</div><a class="print-address"></a>');
  const address=aside.querySelector('.print-address');
  address.href=publicPage.href;
  address.textContent=publicPage.host+publicPage.pathname;
  const share=aside.querySelector('#shareNote');
  const panel=aside.querySelector('#noteShare');
  const qrBox=aside.querySelector('#noteQR');
  const copy=aside.querySelector('#copyNote');
  const input=panel.querySelector('input');
  const print=aside.querySelector('#printNote');
  print.hidden=!window.print;

  // One on-demand local script for both actions. A blocked download must
  // leave the text link usable and never hold up printing indefinitely.
  let loading;
  async function prepareQR(){
    if(address.querySelector('svg'))return;
    if(!window.qrcode){
      loading??=new Promise(resolve=>{
        const script=document.createElement('script');
        const timer=setTimeout(resolve,3000);
        script.src='/assets/vendor/qrcode-generator-2.0.4.js';
        script.onload=script.onerror=()=>{clearTimeout(timer);resolve()};
        document.head.append(script);
      });
      await loading;
      loading=null;
    }
    if(!window.qrcode){
      qrBox.hidden=true;
      panel.querySelector('strong').textContent=pick('公开示例','Public demo');
      return;
    }
    if(address.querySelector('svg'))return;
    const qr=window.qrcode(0,'M');
    qr.addData(publicPage.href);
    qr.make();
    qrBox.innerHTML=qr.createSvgTag(3,12);
    panel.querySelector('strong').textContent=qrTitle;
    qrBox.hidden=false;
    address.prepend(qrBox.firstElementChild.cloneNode(true));
  }

  share.onclick=()=>{
    panel.hidden=!panel.hidden;
    share.setAttribute('aria-expanded',String(!panel.hidden));
    if(!panel.hidden)prepareQR();
  };
  aside.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!panel.hidden){
      panel.hidden=true;
      share.setAttribute('aria-expanded','false');
      share.focus();
    }
  });
  let timer;
  copy.onclick=async()=>{
    const label=copy.querySelector('span');
    try{
      await navigator.clipboard.writeText(publicPage.href);
      input.hidden=true;
      label.textContent=pick('已复制','Copied');
      clearTimeout(timer);
      timer=setTimeout(()=>label.textContent=copyLabel,2400);
    }catch{
      label.textContent=copyLabel;
      input.value=publicPage.href;
      input.hidden=false;
      input.focus();
      input.select();
    }
  };
  print.onclick=async()=>{
    print.disabled=true;
    try{await prepareQR()}finally{print.disabled=false;window.print()}
  };
})();
