// Compose the current reading locally. No screenshotting service or user data in URLs.
document.querySelector('#save').addEventListener('click', () => {
  const canvas = document.createElement('canvas');
  canvas.width=1080;
  canvas.height=1350;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(700,390,40,650,340,1180);
  glow.addColorStop(0,'#23344f');
  glow.addColorStop(1,'#070b14');
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,1080,1350);
  ctx.fillStyle='#ffffff80';
  for(let i=1; i<360; i++){
    ctx.beginPath();
    ctx.arc((i**3%1093),(i*i*41%947),i%13===0?2.3:1.1,0,Math.PI*2);
    ctx.fill();
  }
  function text(str,x,y,size,color='#fff',weight=500) {
    ctx.fillStyle=color;
    ctx.font=weight+' '+size+'px '+getComputedStyle(document.body).fontFamily;
    ctx.fillText(str,x,y);
  }
  const content=id=>document.getElementById(id).textContent;
  const stamp=content('stamp');
  text('Gary.   /   LUNAR PHASES',70,105,28);
  ctx.textAlign='right';
  text(stamp,1010,105,25);
  ctx.textAlign='center';
  const r=300*355000/currentPhase.km;
  ctx.drawImage(document.querySelector('#night canvas'),540-r,520-r,r*2,r*2);
  ctx.beginPath();
  ctx.arc(540,520,330,0,Math.PI*2);
  ctx.strokeStyle='#ffffff35';
  ctx.stroke();
  text(content('name'),540,985,67,'#fff',700);
  document.querySelectorAll('.readings div').forEach((row,i)=>{
    const x=158+255*i;
    text(row.firstElementChild.textContent,x,1090,24,'#cbd8ea');
    text(row.lastElementChild.textContent,x,1145,30);
  });
  text('garyy.top/tools/moon/',540,1255,24);
  text('Map · NASA SVS / GSFC / ASU (LROC)     •     Astronomy Engine',540,1308,20,'#b7c6d9');
  canvas.toBlob(blob=>{
    if(!blob)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='moon-'+stamp.slice(0,10)+'.png';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
});
