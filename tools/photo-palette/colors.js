// Shared sRGB utilities and bounded Color Thief sampling.
const PaletteColors=(()=>{
  function hex(rgb) {
    return '#' + Array.from(rgb).slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  function rgb(c) {
    return c.match(/[0-9A-F]{2}/g).map(v=>parseInt(v,16));
  }
  // WCAG 2.2 relative luminance for sRGB. Use unrounded values when comparing.
  function contrast(color) {
    const [r,g,b]=rgb(color).map(v=>v/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    const l=.2126*r+.7152*g+.0722*b;
    const dark=(l+.05)/.05, light=1.05/(l+.05);
    return {ink:dark>light?'#000':'#fff',ratio:Math.max(dark,light).toFixed(2)};
  }
  // The tour loads the sampler and Color Thief in parallel. Check at use time.
  const hasColorThief=()=>typeof ColorThief==='function';
  // If the vendor script didn't load, sample real pixels from two rows of cells.
  function gridPalette(source,limit) {
    const context=source.getContext('2d');
    const columns=limit/2, picks=new Set();
    for(const row of [.25,.75]){
      const y=Math.floor(source.height*row);
      for(let i=0;i<columns;i++){
        const x=Math.floor(source.width*(i+.5)/columns);
        picks.add(hex(context.getImageData(x,y,1,1).data));
      }
    }
    return [...picks];
  }
  function extract(source,count) {
    if(!hasColorThief())return gridPalette(source,count);
    // Work on a bounded sample to avoid copying the full photo into Color Thief.
    const sample=document.createElement('canvas');
    const scale=Math.min(1,500/Math.max(source.width,source.height));
    sample.naturalWidth=sample.width=Math.max(1,Math.round(source.width*scale));
    sample.naturalHeight=sample.height=Math.max(1,Math.round(source.height*scale));
    sample.getContext('2d').drawImage(source,0,0,sample.width,sample.height);
    const auto=new ColorThief().getPalette(sample,count,4);
    return auto?.length?[...new Set(auto.map(hex))]:[hex(source.getContext("2d").getImageData(0,0,1,1).data)];
  }
  return {hex,rgb,contrast,extract,hasColorThief};
})();
