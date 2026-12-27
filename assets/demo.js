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

// Print the case study and its public example, never the contents of the
// visitor's live preview. Load the QR generator only for this action.
(() => {
  const aside=document.querySelector('.notes aside');
  if(!aside||!window.print)return;
  const button=document.createElement('button');
  button.id='printNote';
  button.type='button';
  button.innerHTML='<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h1"/></svg>'+
    pick('打印笔记','Print case study');
  aside.append(button);
  const address=document.createElement('a');
  address.className='print-address';
  const publicPage=new URL(document.querySelector('link[rel=canonical]').href);
  if(english)publicPage.searchParams.set('lang','en');
  publicPage.hash='preview';
  address.href=publicPage.href;
  address.textContent=publicPage.host+publicPage.pathname;
  aside.append(address);

  button.onclick=async()=>{
    button.disabled=true;
    if(!address.querySelector('svg')){
      if(!window.qrcode)await new Promise(resolve=>{
        const script=document.createElement('script');
        script.src='/assets/vendor/qrcode-generator-2.0.4.js';
        script.onload=script.onerror=resolve;
        document.head.append(script);
        setTimeout(resolve,3000);
      });
      if(window.qrcode){
        const qr=window.qrcode(0,'M');
        qr.addData(publicPage.href);
        qr.make();
        address.insertAdjacentHTML('afterbegin',qr.createSvgTag(3,12));
      }
    }
    button.disabled=false;
    window.print();
  };
})();
