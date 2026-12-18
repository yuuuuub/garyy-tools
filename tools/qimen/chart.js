import {getQimenBureau,calculateFlyingBoard,QIMEN_HIDDEN_JIA} from './rules.js'

const el=id=>document.getElementById(id)
const names=['坎一','坤二','震三','巽四','中五','乾六','兑七','艮八','离九']
const directions=['北','西南','东','东南','中央','西北','西','东北','南']
const beijing=date=>new Date(+date+8*3600000).toISOString().slice(0,19).replace('T',' ')
const form=document.querySelector('form')
const date=el('date'), time=el('time')
const allowed=stamp=>stamp.slice(0,10)>=date.min && stamp.slice(0,10)<=date.max

function draw(board){
  const grid=el('grid')
  grid.replaceChildren()
  function select(p){
    const i=p-1
    for(const cell of grid.children) cell.setAttribute('aria-pressed',cell.value===String(p))
    for(const chief of el('chiefs').children) chief.setAttribute('aria-pressed',chief.value===String(p))
    document.querySelector('#detail h3').textContent=names[i]+'宫 · '+directions[i]
    const items={'九星':board.stars[i],'八门':board.gates[i]||'虚中','九神':board.gods[i],'天盘':board.heaven[i],'地盘':board.earth[i]}
    document.querySelector('#detail dl').innerHTML=Object.entries(items).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
  }
  for(const p of [4,9,2,3,5,7,8,1,6]){
    const i=p-1
    const cell=document.createElement('button')
    cell.value=p
    cell.innerHTML=`<small>${names[i]} · ${directions[i]}</small><strong>${board.stars[i]}</strong><span>${board.gates[i]||'虚中'} · ${board.gods[i]}</span>`
    cell.onclick=()=>select(p)
    grid.append(cell)
  }
  for(const [id,label,value,p] of [['star','值符',board.zhiFu.star,board.zhiFu.palace],['gate','值使',board.zhiShi.gate,board.zhiShi.palace]]){
    el(id).value=p
    el(id).innerHTML=`<small>${label} · ${names[p-1]}宫</small><strong>${value}</strong>`
    el(id).onclick=()=>select(p)
  }
  select(board.zhiFu.palace)
}

el('grid').onkeydown=event=>{
  const offset={ArrowUp:-3,ArrowDown:3,ArrowLeft:-1,ArrowRight:1}[event.key]
  if(!offset) return
  event.preventDefault()
  const cells=[...event.currentTarget.children]
  const i=cells.indexOf(event.target.closest('button'))
  if((offset===-1 && i%3===0)||(offset===1 && i%3===2)) return
  const next=cells[i+offset]
  if(next){next.focus();next.click()}
}

function invalidate(message){
  el('result').hidden=true
  el('status').textContent=message
  el('prev').disabled=el('next').disabled=true
}

function calculate(){
  if(!form.reportValidity()) return
  const stamp=date.value+'T'+time.value.padEnd(8,':00')
  const instant=new Date(stamp+'+08:00')
  try {
    const lunar=Solar.fromYmdHms(...stamp.split(/[-T:]/).map(Number)).getLunar()
    const pillars=lunar.getEightChar()
    pillars.setSect(1)
    const bureau=getQimenBureau({juMethod:el('method').value},instant,pillars.getDayGan(),pillars.getDayZhi(),lunar)
    const {round,yuan,solarTerm,start,end}=bureau
    const xun=pillars.getTimeXun()
    const hidden=QIMEN_HIDDEN_JIA[xun]
    const board=calculateFlyingBoard(round,pillars.getTimeGan(),xun,'yin-reverse')
    el('round').textContent=solarTerm+' · '+'上中下'[yuan]+'元 · '+(round>0?'阳':'阴')+'遁'+'一二三四五六七八九'[Math.abs(round)-1]+'局'
    el('pillars').textContent=pillars.toString()
    el('head').textContent='旬首 '+xun+' 遁'+hidden+' · 地盘在'+names[board.earth.indexOf(hidden)]+'宫'
    el('period').textContent='本节气自 '+beijing(start)+' 起，下次交节于 '+beijing(end)+'。'
    draw(board)
    for(const [id,step] of [['prev',-1],['next',1]]){
      const target=beijing(+instant+step*7200000)
      el(id).disabled=!allowed(target)
      el(id).onclick=()=>setTime(target)
    }
    el('result').hidden=false
    el('status').textContent=beijing(instant)+' · '+el('method').selectedOptions[0].text
  } catch(error){
    console.error(error)
    invalidate('排盘失败，请检查时间或刷新页面重试。')
  }
}
function setTime(stamp){
  if(!allowed(stamp)) return
  ;[date.value,time.value]=stamp.split(' ')
  calculate()
}
form.oninput=()=>invalidate('时间或方法已变更，请重新排盘。')
form.onsubmit=event=>{event.preventDefault();calculate()}
el('method').onchange=calculate
el('now').onclick=()=>setTime(beijing(Date.now()))
el('now').click()
