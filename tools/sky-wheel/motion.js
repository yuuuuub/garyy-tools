'use strict';

// All annual boundaries follow the same fixed UTC+8 as the wheel.
const Motion = (() => {
  const hour = 3600000;
  const yearStart = year => Date.UTC(year,0,1)-8*hour;
  const local = ms => new Date(ms+8*hour).toISOString().slice(0,16).replace('T',' ');
  const longitude = (key,ms) => Astronomy.Ecliptic(Astronomy.GeoVector(key,new Date(ms),true)).elon;
  function speed(key, ms) {
    // Centered difference across two hours, unwrapped at the Aries boundary.
    const delta = longitude(key,ms+hour)-longitude(key,ms-hour);
    return ((delta+540)%360-180)*12;
  }
  function intervals(key,start,end) {
    const result = [];
    let retro = speed(key,start)<0;
    let from = retro ? start : null;
    // The shortest retrograde spell of these planets lasts well over 4 days.
    for (let left=start; left<end; left+=96*hour) {
      let lo=left, hi=Math.min(left+96*hour,end);
      if ((speed(key,hi)<0) === retro) continue;
      while (hi-lo>1000) {
        const mid = Math.floor((hi+lo)/2);
        if ((speed(key,mid)<0) === retro) lo=mid;
        else hi=mid;
      }
      // Jump to the first whole minute on the new side of a station.
      let turn = Math.ceil(hi/60000)*60000;
      if ((speed(key,turn-60000)<0)!==retro) turn-=60000;
      if (retro) result.push([from,turn]);
      else from=turn;
      retro=!retro;
    }
    if (retro && from<end) result.push([from,end]);
    return result;
  }
  const years = new Map();
  function annual(year, planets) {
    const id = year + ':' + planets.map(([key])=>key).join(',');
    if (years.has(id)) return years.get(id);
    const start=yearStart(year), end=yearStart(year+1);
    const rows=planets.map(([key,name])=>({key,name,ranges:intervals(key,start,end)}));
    if (years.size >= 8) years.delete(years.keys().next().value);
    const data={year,start,end,rows};
    years.set(id,data);
    return data;
  }
  return {speed,annual,local};
})();
