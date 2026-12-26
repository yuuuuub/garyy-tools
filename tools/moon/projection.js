// Orthographic projection of the NASA SVS CGI Moon Kit, LROC / NASA / GSFC / ASU.
// https://svs.gsfc.nasa.gov/4720/ — fixed near side, no local rotation or libration.
// Used from a dedicated worker, or as a cooperative fallback on the page.
const onPage = typeof document !== 'undefined';

export async function project(map, size) {
  const buffer = onPage ? document.createElement('canvas') : new OffscreenCanvas(1,1);
  const width = buffer.width = map.naturalWidth || map.width;
  const height = buffer.height = map.naturalHeight || map.height;
  const ctx = buffer.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(map, 0, 0);
  const data = ctx.getImageData(0,0,width,height).data;
  const surface = new Float32Array(size * size * 3);
  const r = size / 2;
  let start = performance.now();
  for (let y = 0; y < size; ++y) {
    // Older browsers can yield to input between batches of rows.
    if (onPage && !(y%16) && performance.now()-start > 8) {
      if (globalThis.scheduler?.yield) await scheduler.yield();
      else await new Promise(resolve=>setTimeout(resolve,0));
      start = performance.now();
    }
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
  return surface;
}

if (!onPage) self.onmessage = async ({data:{map,size}}) => {
  try {
    const surface = await project(map,size);
    self.postMessage(surface,[surface.buffer]);
  } catch {
    self.postMessage(null);
  } finally {
    map.close();
  }
};
