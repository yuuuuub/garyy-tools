'use strict'
const $ = selector => document.querySelector(selector)
const en = document.documentElement.lang === 'en'
const label = (zh, english) => en ? english : zh
const canvas = $('canvas')
const ctx = canvas.getContext('2d')
const sky = document.createElement('canvas')
const bg = sky.getContext('2d')
const cyan = '#71ffff', red = '#ff496e'
let w, h, unit, frame, last, state, elapsed, next, score, lives, x, target, objects, sparks
const bestKey = 'star-tide.best'
let best = 0, pageOnly = false
function readBest() {
  try {
    const value = Number(localStorage.getItem(bestKey))
    best = Number.isSafeInteger(value) && value > 0 ? value : 0
  } catch {
    pageOnly = true
  }
}
function finishRun() {
  // Another tab may have set a higher score since this page opened.
  if (!pageOnly) readBest()
  const record = score > best
  if (record) {
    best = score
    if (!pageOnly) {
      try { localStorage.setItem(bestKey, String(best)) }
      catch { pageOnly = true }
    }
  }
  showResult(record)
  hud()
}
function showResult(record) {
  const difference = best - score
  let detail = label('收集 '+score/10+' 颗星晶', 'Gems: '+score/10)
  if (record) detail = label('新纪录！', 'New record!')
  else if (difference > 0) detail = label('距纪录 '+difference+' 分', difference+' points below best')
  else if (score > 0 && difference === 0) detail = label('追平纪录', 'Matched your best')
  const seconds = Math.floor(elapsed*10)/10
  $('#result').textContent = label('飞行 '+seconds+' 秒', seconds+' s')+' · '+detail
  $('#result').classList.toggle('record', record)
}
readBest()
window.addEventListener('storage', event => {
  if (pageOnly || (event.key !== bestKey && event.key !== null)) return
  readBest()
  hud()
  if (state === 'done') showResult(false)
})
const keys = new Set()
function reset() {
  elapsed = score = 0
  next = .3
  lives = 3
  x = target = .5
  objects = []
  sparks = []
  hud()
}
function hud() {
  $('#score').textContent = String(score).padStart(4,'0')
  $('#life').textContent = '♥'.repeat(lives) + '♡'.repeat(3-lives)
  $('#life').setAttribute('aria-label', label('剩余生命 '+lives, 'Lives left: '+lives))
  $('#best').textContent = (pageOnly ? label('本页最高分 ', 'Page best ') : label('最高分 ', 'Best ')) + best
}
function resize() {
  w = canvas.clientWidth
  h = canvas.clientHeight
  unit = Math.min(w/340,h/420,1.5)
  const scale = Math.min(2,devicePixelRatio)
  for (const layer of [sky,canvas]) {
    layer.width = w*scale
    layer.height = h*scale
    layer.getContext('2d').scale(scale,scale)
  }
  const gradient = bg.createLinearGradient(0,0,0,h)
  for (const [stop,color] of [[0,'#080b23'],[.28,'#322369'],[.49,'#c35592'],[.61,'#201842'],[1,'#090c23']])
    gradient.addColorStop(stop,color)
  bg.fillStyle = gradient
  bg.fillRect(0,0,w,h)
  for (let i=0;i<230;i++) {
    bg.fillStyle = i%5 ? '#ffffff66' : '#fff'
    bg.fillRect(Math.random()*w,Math.random()*h*.48,i%3?1:2,1.5)
  }
  const r = unit*79
  bg.save()
  bg.translate(w/2,h*.34)
  bg.beginPath()
  bg.arc(0,0,r,0,Math.PI*2)
  bg.clip()
  const sun = bg.createLinearGradient(0,-r,0,r)
  sun.addColorStop(0,'#ffdc95')
  sun.addColorStop(1,'#fb407f')
  bg.fillStyle = sun
  bg.fillRect(-r,-r,2*r,r)
  for(let i=0;i<12;i++) bg.fillRect(-r,i*r/12,2*r,r/12*(1-i/15))
  bg.restore()
  for(let j=0;j<3;j++) {
    bg.fillStyle = ['#55275f','#361d52','#141333'][j]
    bg.beginPath()
    bg.moveTo(0,h)
    for(let i=0;i<=32;i++) {
      const peak = Math.abs(i-16)/16
      bg.lineTo(w*i/32,h*(.48+.045*j-peak*(.12+.06*Math.sin(i*2+j*7))-.04*Math.random()))
    }
    bg.lineTo(w,h)
    bg.fill()
  }
  draw()
}
function shape(px,py,points,color) {
  ctx.beginPath()
  for(const [a,b] of points) ctx.lineTo(px+a*unit,py+b*unit)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}
function draw() {
  ctx.drawImage(sky,0,0,w,h)
  ctx.strokeStyle = '#926cff48'
  ctx.beginPath()
  for(let i=-20;i<=20;i++){
    ctx.moveTo(w*.5+i*w/55,h*.56)
    ctx.lineTo(w*.5+i*w/8,h)
  }
  for(let i=0;i<12;i++){
    const row = h*(.56+.44*((i+elapsed*3)%12/12)**2)
    ctx.moveTo(0,row)
    ctx.lineTo(w,row)
  }
  ctx.stroke()
  ctx.fillStyle = '#09092844'
  ctx.fillRect(0,0,w,h)
  ctx.shadowBlur = 14
  for(const o of objects) {
    const px = o.x*w, py = o.y*h
    ctx.shadowColor = o.bad ? red : cyan
    shape(px,py,o.bad ? [[0,-12],[11,9],[-11,9]] : [[0,-12],[9,0],[0,12],[-9,0]],ctx.shadowColor)
    shape(px,py,o.bad ? [[0,-4],[5,6],[-5,6]] : [[0,-6],[4,0],[0,6],[-4,0]],o.bad?'#511338':'#fff')
  }
  ctx.shadowBlur = 0
  for(const s of sparks) {
    ctx.fillStyle = s.color
    ctx.fillRect(s.x*w,s.y*h,s.ttl*10,s.ttl*10)
  }
  const px = x*w, py = .85*h
  ctx.shadowBlur = 16
  ctx.shadowColor = cyan
  shape(px,py,[[-6,7],[0,31+4*Math.sin(elapsed*30)],[6,7]],cyan)
  shape(px,py,[[0,-19],[20,13],[0,7],[-20,13]],'#fff')
  shape(px,py,[[0,-10],[7,9],[0,5],[-7,9]],'#5749ba')
  ctx.shadowBlur = 0
  const time = Math.ceil(45-elapsed)+' s'
  if ($('#time').textContent !== time) $('#time').textContent = time
}
function update(dt) {
  elapsed = Math.min(45,elapsed+dt)
  const dx = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))
  if(dx) target = x+dx*dt*1.1
  const margin = 21*unit/w
  target = Math.max(margin,Math.min(1-margin,target))
  x += Math.max(-dt*2,Math.min(dt*2,target-x))
  if(elapsed>=next) {
    const bad = Math.random()<.42 && elapsed>3
    objects.push({x:.1+.8*Math.random(),y:-.04,bad})
    next += .72-.007*elapsed
  }
  sparks = sparks.filter(s => {
    s.x += s.dx*dt
    s.y += s.dy*dt
    s.ttl -= dt
    return s.ttl>0
  })
  objects = objects.filter(o => {
    o.y += dt*(.36+.008*elapsed)
    if(Math.abs(o.y-.85)*h < 21*unit && Math.abs(o.x-x)*w < 21*unit) {
      if(o.bad) lives--
      else score += 10
      for(let i=0;i<16;i++) sparks.push({x:o.x,y:o.y,dx:Math.random()-.5,dy:Math.random()-.5,ttl:.35,color:o.bad?red:cyan})
      hud()
      return false
    }
    return o.y<1.06
  })
}
function tick(now) {
  const dt = Math.min(.1,(now-last)/1000)
  last = now
  // Keep collision steps small even on slow displays.
  const steps = Math.max(1,Math.ceil(dt*90))
  for(let i=0;i<steps && lives && elapsed<45;i++) update(dt/steps)
  draw()
  if(lives && elapsed<45) frame = requestAnimationFrame(tick)
  else stop(true)
}
function stop(over=false) {
  if(state!=='playing') return
  cancelAnimationFrame(frame)
  keys.clear()
  state = over?'done':'paused'
  $('section').classList.remove('playing')
  if(over) finishRun()
  $('#panel').classList.toggle('finished',over)
  $('#rules').hidden = over
  $('#result').hidden = !over
  $('#start').setAttribute('aria-describedby',over?'result':'rules')
  $('#pause').hidden = true
  $('#panel').hidden = false
  const outcome = lives ? label('穿越成功', 'Made it!') : label('飞行结束', 'Game over')
  $('h2').textContent = over ? outcome+' · '+score+label(' 分', '') : label('已暂停', 'Paused')
  $('#start').textContent = over ? label('再飞一次', 'Play again') : label('继续飞行', 'Resume')
  $('#start').focus({preventScroll:true})
}
function start() {
  if(state==='playing') return
  if(state!=='paused') reset()
  state = 'playing'
  $('section').classList.add('playing')
  $('#panel').hidden = true
  $('#pause').hidden = false
  $('#pause').focus({preventScroll:true})
  last = performance.now()
  frame = requestAnimationFrame(tick)
}
$('#start').onclick = start
$('#pause').onclick = () => stop()
window.addEventListener('blur',()=>stop())
document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()})
window.addEventListener('keydown',e=>{
  if(e.code==='Space' && (state==='playing'||state==='paused')) {
    e.preventDefault()
    if(!e.repeat) state==='playing'?stop():start()
  }
  if(state!=='playing') return
  if(e.key==='Escape') stop()
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault()
    keys.add(e.key)
  }
})
window.addEventListener('keyup',e=>keys.delete(e.key))
function steer(e) {
  if(state==='playing' && e.isPrimary) target = (e.clientX-canvas.getBoundingClientRect().left)/w
}
canvas.onpointerdown = e=>{canvas.setPointerCapture(e.pointerId); steer(e)}
canvas.onpointermove = e=>{if(canvas.hasPointerCapture(e.pointerId)) steer(e)}
reset()
resize()
window.addEventListener('resize',resize)
$('#start').textContent = label('开始飞行', 'Start flight')
$('#start').disabled = false
