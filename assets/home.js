'use strict';
const computer = document.getElementById('computer');
const bubble = computer.querySelector('.greeting');
computer.setAttribute('aria-label',pick('和小电脑打招呼','Say hello to the computer'));
const replies = ['Hello, World!', 'pixel', pick('你好呀！','Hi there!'), '(^‿^)'];
let reply = 0;
let timer;
computer.addEventListener('click', () => {
  clearTimeout(timer);
  const word = replies[reply++ % replies.length];
  bubble.classList.toggle('pixel',word === 'pixel');
  bubble.textContent = word === 'pixel'?'':word;
  document.getElementById('reply').textContent = word === 'pixel' ? pick('一颗像素爱心','A pixel heart') : word;
  computer.classList.add('awake');
  timer = setTimeout(() => computer.classList.remove('awake'), 2100);
});

const copyLink=document.getElementById('copyLink');
const shareUrl=document.getElementById('shareUrl');
let resetCopy;
copyLink.hidden=false;
copyLink.onclick=async()=>{
  // Share just the published address and language, never a visitor's query string.
  const language=english||explicitLanguage?'?lang='+pick('zh-CN','en'):'';
  const url='https://garyy.top/'+language;
  const label=copyLink.querySelector('span');
  clearTimeout(resetCopy);
  try {
    await navigator.clipboard.writeText(url);
    label.textContent=pick('链接已复制','Link copied');
    resetCopy=setTimeout(()=>label.textContent=pick('复制作品集链接','Copy link'),2400);
  } catch {
    shareUrl.value=url;
    shareUrl.setAttribute('aria-label',pick('作品集链接','Portfolio link'));
    copyLink.hidden=true;
    shareUrl.hidden=false;
    shareUrl.focus();
    shareUrl.select();
    shareUrl.onblur=()=>{shareUrl.hidden=true;copyLink.hidden=false};
  }
};

document.addEventListener('DOMContentLoaded',()=>{
  for(const project of document.querySelectorAll('.projects article')){
    const note=project.querySelector('.summary a');
    note.setAttribute('aria-label',note.textContent+' · '+project.querySelector('h3').textContent);
  }
});
