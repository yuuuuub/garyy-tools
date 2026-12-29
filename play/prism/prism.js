import { levels } from './levels.mjs?v=1'
import { board, nearest, slant, solutions, trace } from './optics.mjs?v=1'

const $ = id => document.getElementById(id)
const two = n => String(n).padStart(2, '0')
const lang = new URLSearchParams(location.search).get('lang')
const prefix = 'prism.v1.'
const scores = []
let en = lang === 'en', persistent = true, current = 0
try {
  if (!lang) en = localStorage.getItem('garyy_lang') === 'en'
  current = Number(localStorage.getItem(prefix + 'level'))
  levels.forEach((_, i) => {
    const best = Number(localStorage.getItem(prefix + i))
    if (Number.isSafeInteger(best) && best > 0) scores[i] = best
  })
} catch { persistent = false }

const text = (zh, eng) => en ? eng : zh
if (en) {
  document.documentElement.lang = 'en'
  document.title = 'Prism · Gary'
  document.querySelectorAll('[data-en]').forEach(node => node.textContent = node.dataset.en)
  document.querySelector('h1').textContent = 'Prism'
}
if (lang === 'en' || lang === 'zh-CN') {
  $('back').search = '?lang=' + lang
  $('retry').href += '?lang=' + lang
}

function save(key, value) {
  if (persistent) {
    try { localStorage.setItem(prefix + key, String(value)) }
    catch { persistent = false }
  }
  $('storage').textContent = persistent
    ? text('关卡进度和最少步数仅保存在当前浏览器。', 'Your progress and best moves stay in this browser.')
    : text('浏览器未允许保存，进度仅在本页有效。', 'Storage is unavailable. Progress lasts until you leave this page.')
}

let puzzle, valid, par, mask, turns, cells, beam, finished
const grid = $('board')
const position = i => {
  const row = Math.floor(i / puzzle.size) + 1, col = i % puzzle.size + 1
  return text('第'+row+'行第'+col+'列', 'row '+row+', column '+col)
}
const center = i => [i % puzzle.size * 100 + 50, Math.floor(i / puzzle.size) * 100 + 50]

function drawBeam(ray) {
  const points = ray.path.map(center)
  if (ray.exit !== undefined) {
    const [x, y] = points.at(-1)
    points.push([x + [50, 0, -50, 0][ray.exit], y + [0, 50, 0, -50][ray.exit]])
  }
  const line = points.map(p => p.join(',')).join(' ')
  for (const part of beam.children) part.setAttribute('points', line)
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    beam.lastElementChild.animate([{strokeDashoffset: 150}, {strokeDashoffset: 0}], {duration: 550})
  }
}

function makeBoard() {
  grid.style.setProperty('--size', puzzle.size)
  grid.replaceChildren()
  const side = puzzle.size * 100
  // Use the same coordinate system as the grid; only the three paths change.
  grid.innerHTML = `<svg class="beam" aria-hidden="true" viewBox="0 0 ${side} ${side}">
    <polyline stroke="#4dffd5" opacity=".65" stroke-width="13" style="filter:blur(7px)"/>
    <polyline stroke="#69ffd7" stroke-width="4"/>
    <polyline stroke="#fff" stroke-width="2" stroke-dasharray="30 20"/>
  </svg>`
  beam = grid.firstElementChild
  const map = []
  const pieces = {o:'ring', '*':'star', '#':'block'}
  const names = {o:text('终点','Ring'), '*':text('星星','Star'), '#':text('障碍','Block')}
  cells = puzzle.cells.map((item, index) => {
    const mirror = puzzle.bits[index] !== 0
    const cell = document.createElement(mirror ? 'button' : 'div')
    cell.className = 'cell'
    if (mirror) {
      cell.classList.add('mirror')
      cell.onclick = () => turn(index)
    } else {
      cell.setAttribute('aria-hidden', 'true')
      const source = index === puzzle.source
      if (source || pieces[item]) {
        const symbol = document.createElement('span')
        symbol.className = source ? 'source' : pieces[item]
        cell.append(symbol)
        if (source) {
          cell.classList.add('origin')
          symbol.style.transform = 'rotate(' + puzzle.direction * 90 + 'deg)'
        }
        const direction = text(['向右','向下','向左','向上'], ['right','down','left','up'])[puzzle.direction]
        map.push((source ? text('光源','Source ') + direction : names[item]) + ' ' + position(index))
      }
    }
    grid.append(cell)
    return cell
  })
  $('map').textContent = map.join(' · ')
}

function chooseLevel(index, focus = true) {
  current = index
  puzzle = board(levels[index][2])
  valid = solutions(puzzle)
  par = nearest(puzzle, valid, 0).moves
  $('par').textContent = par
  $('level').textContent = two(index + 1) + ' / ' + levels.length
  $('name').textContent = levels[index][en ? 1 : 0]
  makeBoard()
  restart()
  save('level', index)
  if (focus) $('name').focus({ preventScroll: true })
}

function refresh() {
  const ray = trace(puzzle, mask)
  const endpoint = puzzle.cells[ray.path.at(-1)]
  finished = ray.won
  drawBeam(ray)
  for (const [i, cell] of cells.entries()) {
    if (puzzle.bits[i]) {
      const reverse = slant(puzzle, i, mask) === '╲'
      const hit = ray.path.includes(i)
      cell.classList.toggle('reverse', reverse)
      cell.classList.toggle('hit', hit)
      cell.classList.remove('cue')
      cell.disabled = finished
      const angle = reverse ? text('左上至右下', 'backslash') : text('左下至右上', 'slash')
      cell.setAttribute('aria-label', [text('镜片', 'Mirror'), position(i), angle,
        hit ? text('有光', 'lit') : text('无光', 'unlit')].join(' · '))
    } else if (puzzle.cells[i] === '*') cell.classList.toggle('lit', ray.lit.has(i))
    else if (puzzle.cells[i] === 'o') cell.classList.toggle('reached', endpoint === 'o')
  }
  grid.classList.toggle('won', finished)
  $('moves').textContent = turns.length
  $('lit').textContent = ray.lit.size + ' / ' + puzzle.stars
  $('undo').disabled = !turns.length
  $('reset').disabled = !turns.length
  $('hint').hidden = finished
  $('next').hidden = !finished
  if (finished) {
    if (!scores[current] || turns.length < scores[current]) {
      scores[current] = turns.length
      save(current, turns.length)
    }
    const last = current === levels.length - 1
    const count = scores.filter(Boolean).length
    if (!last) save('level', current + 1)
    const title = count === levels.length && last ? text('全部通关', 'All clear') : text('已通关', 'Solved')
    const detail = turns.length === par ? text('步数最少', 'Fewest moves') :
      text('最佳 '+scores[current]+' 步', 'Best: '+scores[current]+' moves')
    $('message').textContent = title + ' · ' + detail
    $('next').textContent = last ? text('关卡一览', 'Levels') : text('下一关 →', 'Next →')
    $('next').focus({preventScroll:true})
    return
  }
  let note = text('点亮所有星星，让光束进入圆环。', 'Light every star and reach the ring.')
  if (endpoint === 'o') note = text('已到达圆环，还有星星未点亮。', 'You reached the ring but missed a star.')
  else if (endpoint === '#') note = text('光束被挡住了，试试另一条路。', 'The beam is blocked. Try a different route.')
  else if (ray.lit.size === puzzle.stars) note = text('星星已点亮，接下来瞄准圆环。', 'All stars lit. Aim for the ring.')
  if (current === 0 && !turns.length) {
    cells[nearest(puzzle, valid, mask).hint].classList.add('cue')
    note = text('点一下虚线圈里的镜片，将光引入圆环。', 'Tap the marked mirror to reach the ring.')
  }
  $('message').textContent = note
}

function restart() {
  mask = 0
  turns = []
  refresh()
}
function turn(i) {
  if (finished) return
  turns.push(i)
  mask ^= puzzle.bits[i]
  refresh()
}
$('hint').onclick = () => {
  const { hint } = nearest(puzzle, valid, mask)
  for (const i of puzzle.mirrors) cells[i].classList.toggle('cue', i === hint)
  cells[hint].focus({preventScroll:true})
  $('message').textContent = text('试试旋转'+position(hint)+'的镜片。', 'Turn the mirror at '+position(hint)+'.')
}
$('undo').onclick = () => {
  const i = turns.pop()
  mask ^= puzzle.bits[i]
  refresh()
  if (!turns.length) cells[i].focus({preventScroll:true})
}
$('reset').onclick = () => {
  restart()
  cells[puzzle.mirrors[0]].focus({preventScroll:true})
}
$('guide').onclick = () => $('info').showModal()
$('choose').onclick = () => {
  $('list').replaceChildren()
  levels.forEach(([zh, eng], index) => {
    const button = document.createElement('button')
    button.textContent = two(index + 1)
    button.setAttribute('aria-label', button.textContent + ' ' + text(zh, eng))
    if (index === current) button.setAttribute('aria-current', 'step')
    if (scores[index]) {
      const mark = document.createElement('span')
      mark.textContent = '✓ ' + scores[index]
      button.append(mark)
      button.classList.add('cleared')
      button.setAttribute('aria-label', button.getAttribute('aria-label') +
        text(' 已通过，最佳 '+scores[index]+' 步', ' solved, best moves '+scores[index]))
    }
    button.onclick = () => {
      $('levels').close()
      if (current !== index || finished) chooseLevel(index)
    }
    $('list').append(button)
  })
  $('records').textContent = scores.filter(Boolean).length + ' / ' + levels.length +
    text(' 已通关 · ✓ 后为最佳步数', ' solved · ✓ shows your fewest moves')
  $('levels').showModal()
  $('list').querySelector('[aria-current]').focus()
}
$('next').onclick = () => {
  if (current + 1 < levels.length) chooseLevel(current + 1)
  else $('choose').click()
}
chooseLevel(Number.isInteger(current) && levels[current] ? current : 0, false)
$('choose').disabled = $('guide').disabled = $('hint').disabled = false
