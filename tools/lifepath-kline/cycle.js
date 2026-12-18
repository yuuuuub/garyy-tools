// Civil ages are deliberately omitted. The starting pillar identifies a year in
// the sexagenary cycle, not the century or an actual birthday.
class YearCycle extends HTMLElement {
  connectedCallback(){
    const stems='甲乙丙丁戊己庚辛壬癸',branches='子丑寅卯辰巳午未申酉戌亥';
    const types=['甲乙寅卯','丙丁巳午','戊己辰戌丑未','庚辛申酉','壬癸亥子'];
    const names=Array.from('木火土金水');
    const pillars=this.getAttribute('pillars');
    this.innerHTML=`
      <h2>流年五行 K 线</h2>
      <p>从年柱起算，按虚岁查看一百年间的五行变化。纵轴为流年和流月四个干支中，属于所选五行的字数。</p>
      <div class="variants">${names.map(n=>'<button type="button">'+n+'</button>').join('')}</div>
      <div class="graph">
        <div class="scale" aria-hidden="true"><span>4</span><span>3</span><span>2</span><span>1</span><span>0</span></div>
        <div class="series" aria-hidden="true">
          <div class="ages"><span>1 岁</span><span>25</span><span>50</span><span>75</span><span>100 岁</span></div>
        </div>
      </div>
      <output aria-live="polite"></output>
      <div class="scrub"><button type="button" aria-label="上一年">−</button>
        <input type="range" min="1" max="100" value="1" aria-label="虚岁">
        <button type="button" aria-label="下一年">+</button></div>
      <details><summary>如何读这张图</summary>
        <p>每年取十二个月，寅月为首、丑月为末。用五虎遁推月干，按各干支的本属五行逐月计数，范围 0 至 4。开、收对应首月和末月，高、低对应全年最多和最少。红色表示增加，蓝色表示减少，横线表示持平。</p>
        <p>例如庚辰年戊寅月，四字中辰、戊属土，土的计数为 2。此图仅展示干支周期，不衡量运气或预测个人经历。</p>
      </details>`;
    const bar=this.querySelector('.series'),age=this.querySelector('input'),out=this.querySelector('output');
    const [prev,next]=this.querySelectorAll('.scrub button');
    const variants=this.querySelectorAll('.variants button');
    const cache=[];
    const ages=bar.querySelector('.ages');
    let yearData,chosen;
    function select(i){
      i=Math.max(0,Math.min(99,i));
      const {pair,first,last,high,low}=yearData[i];
      age.value=i+1;
      age.setAttribute('aria-valuetext',(i+1)+' 岁，'+pair+'年');
      prev.disabled=i===0;next.disabled=i===99;
      bar.querySelector('.selected')?.classList.remove('selected');
      bar.children[i].classList.add('selected');
      out.textContent=`${i+1} 岁 · ${pair}年 · ${names[chosen]}　开 ${first}　高 ${high}　低 ${low}　收 ${last}`;
    }
    function draw(index){
      if(chosen===index) return;
      chosen=index;
      variants.forEach((b,k)=>b.setAttribute('aria-pressed',index===k));
      yearData=cache[index] ??= Array.from({length:100},(_,year)=>{
        const stem=(stems.indexOf(pillars[0])+year)%10;
        const pair=stems[stem]+branches[(branches.indexOf(pillars[1])+year)%12];
        const values=Array.from({length:12},(_,month)=>{
          // 五虎遁：甲己年丙作首，乙庚年戊作首，依次类推。
          const monthly=stems[(2*stem+2+month)%10]+branches[(month+2)%12];
          return Array.from(pair+monthly).filter(g=>types[index].includes(g)).length;
        });
        return {pair,first:values[0],last:values[11],low:Math.min(...values),high:Math.max(...values)};
      });
      bar.innerHTML=yearData.map(({first,last,high,low})=>
        `<i style="--l:${low*25}%;--h:${(high-low)*25}%;--b:${Math.min(first,last)*25}%;--r:${Math.abs(first-last)*25}%;color:${first<last?'#b84938':'#335875'}"></i>`
      ).join('');
      bar.append(ages);
      select(Number(age.value)-1);
    }
    variants.forEach((b,k)=>b.onclick=()=>draw(k));
    age.oninput=()=>select(Number(age.value)-1);
    prev.onclick=()=>select(Number(age.value)-2);
    next.onclick=()=>select(Number(age.value));
    bar.onclick=e=>{
      const rect=bar.getBoundingClientRect();
      select(Math.floor((e.clientX-rect.left)/rect.width*100));
    };
    draw(Math.max(0,types.findIndex(chars=>chars.includes(pillars[4]))));
  }
}
customElements.define('year-cycle',YearCycle);

// Availability only. No chart or user input leaves the browser for this check.
fetch('/api/deepseek',{cache:'no-store',signal:AbortSignal.timeout?.(7000)})
  .then(r=>r.ok?r.json():null)
  .then(status=>{if(status?.available)document.documentElement.classList.add('online-analysis')})
  .catch(()=>{});
