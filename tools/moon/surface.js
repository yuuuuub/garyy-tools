// Orthographic disk from NASA SVS CGI Moon Kit, LROC / NASA / GSFC / ASU.
// https://svs.gsfc.nasa.gov/4720/ — fixed near side, no local rotation or libration.
// Cache texture coordinates and normals. Only the Sun direction changes on scrub.
const MoonSurface = (() => {
  let disk;
  async function prepare(size) {
    const map = new Image();
    map.src = '/assets/works/lroc.webp';
    await map.decode();
    const buffer = document.createElement('canvas');
    const width = buffer.width = map.naturalWidth;
    const height = buffer.height = map.naturalHeight;
    const ctx = buffer.getContext('2d', {willReadFrequently:true});
    ctx.drawImage(map, 0, 0);
    const data = ctx.getImageData(0,0,width,height).data;
    const surface = new Float32Array(size * size * 3);
    const r = size / 2;
    for (let y = 0; y < size; ++y) {
      const ny = (y+.5-r)/r;
      const row = Math.floor(height*(.5 + Math.asin(ny)/Math.PI));
      for (let x = 0; x < size; ++x) {
        const nx = (x+.5-r)/r;
        const z2 = 1 - nx*nx - ny*ny;
        if (z2 <= 0) continue;
        const nz = Math.sqrt(z2);
        const col = Math.floor(width*(.5 + Math.atan2(nx,nz)/(2*Math.PI)));
        const i = 4*(row*width+col);
        const pixel = 3*(y*size+x);
        const gray = .3*data[i]+.6*data[i+1]+.1*data[i+2];
        surface[pixel] = nx;
        surface[pixel+1] = nz;
        surface[pixel+2] = Math.max(35,(gray-175)*1.54+194);
      }
    }
    disk = {surface, pixels: new ImageData(size,size)};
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

  return {prepare,draw,phaseAt};
})();
