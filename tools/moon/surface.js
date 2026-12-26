// Orthographic disk from NASA SVS CGI Moon Kit, LROC / NASA / GSFC / ASU.
// https://svs.gsfc.nasa.gov/4720/ — fixed near side, no local rotation or libration.
// Cache texture coordinates and normals. Only the Sun direction changes on scrub.
const MoonSurface = (() => {
  let disk;
  const projection = new URL('projection.js?v=1',document.currentScript.src).href;

  async function offThread(map, size) {
    if (!window.Worker || !window.createImageBitmap || !window.OffscreenCanvas) return;
    let bitmap, worker, timer;
    try {
      bitmap = await createImageBitmap(map);
      worker = new Worker(projection,{type:'module'});
      return await new Promise(resolve => {
        worker.onmessage = event => resolve(event.data);
        worker.onerror = event => { event.preventDefault(); resolve(null); };
        worker.onmessageerror = () => resolve(null);
        timer = setTimeout(()=>resolve(null),6000);
        worker.postMessage({map:bitmap,size},[bitmap]);
      });
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      worker?.terminate();
      bitmap?.close();
    }
  }

  async function prepare(size) {
    const map = new Image();
    map.src = '/assets/works/lroc.webp';
    await map.decode();
    // Only the projection is expensive. Transfer the normals once and keep
    // local draws synchronous for scrubbing and poster export.
    let surface = await offThread(map,size);
    if (!surface) {
      const {project} = await import(projection);
      surface = await project(map,size);
    }
    disk = {surface, pixels: new ImageData(size,size)};
  }

  // Project a lit sphere onto a disk. The terminator is an ellipse.
  function paint(canvas, fraction, waxing){
    const r = canvas.width/2;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(r,0,0,r,r,r);
    ctx.clearRect(-1,-1,2,2);
    ctx.save();
    if(!waxing) ctx.scale(-1,1);
    ctx.beginPath();
    ctx.arc(0,0,.96,0,2*Math.PI);
    ctx.fillStyle='#142a42';
    ctx.fill();
    ctx.strokeStyle='#8192a2';
    ctx.lineWidth=.024;
    ctx.stroke();
    const k=1-2*fraction;
    ctx.beginPath();
    ctx.arc(0,0,.96,-Math.PI/2,Math.PI/2);
    ctx.ellipse(0,0,.96*Math.abs(k),.96,0,Math.PI/2,-Math.PI/2,k>0);
    const glow=ctx.createRadialGradient(.25,-.2,0,0,0,1);
    glow.addColorStop(0,'#fff');
    glow.addColorStop(1,'#bbc5d7');
    ctx.fillStyle=glow;
    ctx.fill();
    ctx.clip();
    if(!waxing) ctx.scale(-1,1);
    if(r>60){
      ctx.fillStyle='#836e5020';
      for(const [x,y,size] of [[-.44,-.29,.27],[-.24,-.42,.17],[-.67,.04,.15],[-.44,.2,.1],[.2,-.38,.14],[.42,-.15,.2],[.7,-.29,.08],[.56,.12,.1],[.02,.24,.07],[-.15,.6,.06]]){
        ctx.beginPath();
        ctx.arc(x,y,size,0,Math.PI*2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function draw(canvas, fraction, waxing) {
    if (!disk) return false;
    const {surface, pixels} = disk;
    const colors = pixels.data;
    // Dot product with the projected Sun vector. Its z component determines illuminated area.
    const z = 2*fraction-1;
    const x = (waxing?1:-1)*Math.sqrt(Math.max(0,1-z*z));
    for (let i=0, p=0; i<surface.length; i+=3,p+=4) {
      const albedo = surface[i+2];
      if(!albedo) continue;
      const light = surface[i]*x + surface[i+1]*z;
      const sun = Math.sqrt(Math.max(0, light));
      const gray = albedo * (.105 + sun*(1.6-.59*sun));
      colors[p] = gray + 1;
      colors[p+1] = gray*.991 + 3;
      colors[p+2] = gray*.967 + 10;
      colors[p+3] = 255;
    }
    canvas.getContext('2d').putImageData(pixels,0,0);
    return true;
  }
  const phases = english ? ['New Moon','Waxing Crescent','First Quarter','Waxing Gibbous','Full Moon','Waning Gibbous','Last Quarter','Waning Crescent'] : ['新月','蛾眉月','上弦月','盈凸月','满月','亏凸月','下弦月','残月'];
  function phaseAt(ms){
    const time = new Date(ms);
    const angle = Astronomy.MoonPhase(time);
    const light = Astronomy.Illumination('Moon',time);
    const fraction = light.phase_fraction;
    const km = light.geo_dist * Astronomy.KM_PER_AU;
    const index=Math.round(angle/45)%8;
    return {fraction,km,waxing:angle<180,name:phases[index],near:index%2===0};
  }

  return {prepare,draw,paint,phaseAt};
})();
