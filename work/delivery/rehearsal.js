import { target, packages, preflight, batch, deliver, reconcile, probe, canary } from './model.mjs?v=1'

const el = id => document.getElementById(id)
const keys = ['sensor', 'time', 'id']
const defaultState = () => ({ step: 0, pack: 0, key: 0, fault: true, rollback: false })
let state = defaultState()

// Keep only the sample selections across a language switch in this tab.
const langKey = 'garyy.delivery-switch'
try {
  const data = sessionStorage.getItem(langKey)
  sessionStorage.removeItem(langKey)
  if (data) {
    const s = JSON.parse(data)
    if ([0,1,2,3].includes(s.step) && [0,1,2].includes(s.pack) && [0,1,2].includes(s.key)
        && typeof s.fault === 'boolean' && typeof s.rollback === 'boolean'
        && (!s.step || preflight(packages[s.pack]).ok)
        && (s.step < 2 || s.key === 2) && (s.step !== 3 || s.rollback || !s.fault)) state = s
  }
} catch {}
document.addEventListener('beforelanguagechange', () => {
  try { sessionStorage.setItem(langKey, JSON.stringify(state)) } catch {}
})

const names = {
  runtime: pick('运行镜像', 'Runtime'),
  driver: pick('数据库驱动', 'Database driver'),
  rules: pick('规则表', 'Rules')
}
const words = list => list.map(key => names[key]).join(' · ')
const version = () => state.rollback ? '2.0' : '2.1'
const trial = () => reconcile(batch, deliver(batch, keys[state.key]))

// All markup comes from fixed labels and synthetic fixtures in model.mjs.
function table(headings, rows, missing = []) {
  const header = headings.map(value => '<th scope="col">'+value+'</th>').join('')
  const body = rows.map(row =>
    '<tr class="'+(missing.includes(row[0]) ? 'lost' : '')+'">'+
    row.map(value => '<td>'+value+'</td>').join('')+'</tr>').join('')
  return '<table><thead><tr>'+header+'</tr></thead><tbody>'+body+'</tbody></table>'
}

function button(id, label, action, secondary = false) {
  const b = document.createElement('button')
  b.id = id
  b.textContent = label
  b.onclick = action
  if (secondary) b.className = 'alt'
  el('actions').append(b)
  return b
}

function feedback(ok, title, detail) {
  el('verdict').classList.toggle('ok', ok)
  el('verdict').innerHTML = '<b>'+title+'</b>'+detail
}

function options(title, field, choices, update) {
  el('choices').innerHTML = '<fieldset><legend>'+title+'</legend>'+choices.map(([label, detail], i) =>
    '<label><input type="radio" name="'+field+'" value="'+i+'" '+(state[field] === i ? 'checked' : '')+
    '><span><b>'+label+'</b><small>'+detail+'</small></span></label>'
  ).join('')+'</fieldset>'
  el('choices').onchange = event => {
    state[field] = Number(event.target.value)
    update()
  }
  update()
}

function packageStep() {
  el('step').textContent = pick('哪个安装包符合要求？', 'Which build will run?')
  el('task').textContent = pick(
    '服务器无法联网，交付包必须匹配处理器架构并包含全部依赖。',
    'The target has no internet access. Match the processor architecture and include every dependency.')
  el('evidence').innerHTML = `
    <svg aria-hidden="true" viewBox="0 0 360 132" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
      <path d="M0 94h357M0 104h357M0 114h357" stroke="var(--rule)" stroke-dasharray="2 7"/>
      <g transform="translate(12 18)">
        <path d="m0 26 50-22 50 22v49L50 98 0 75Z" fill="var(--sheet)"/>
        <path d="m0 26 50 23 50-23M50 49v49"/>
        <path d="m20 17 12-5 50 22v22l-12 6V40Z" fill="var(--accent)" stroke="none"/>
        <path d="m10 61 16 7m-16-1 16 7"/>
      </g>
      <path d="M130 72h99" stroke-dasharray="4 5"/>
      <path d="m220 64 9 8-9 8" stroke="var(--seal)" stroke-width="2.5"/>
      <g transform="translate(248 6)">
        ${[60,32,4].map(y=>`<g transform="translate(0 ${y})">
          <path d="M0 20 34 0h60v28L60 48H0Z" fill="var(--sheet)"/>
          <path d="M0 20h60l34-20M60 20v28M10 32h18m-18 5h11"/>
          <circle cx="49" cy="34" r="3" fill="var(--accent)" stroke="none"/>
        </g>`).join('')}
      </g>
    </svg>
    <dl><dt>${pick('目标环境','Target')}</dt><dd>Linux / ${target.arch}</dd>
    <dt>${pick('必备文件','Requires')}</dt><dd>${words(target.required)}</dd></dl>`
  const next = button('advance', pick('试跑数据 →', 'Run sample →'), () => move(1))
  options(pick('选择交付包','Choose a package'), 'pack',
    packages.map(item => [item.name, words(item.contains)]), () => {
      const result = preflight(packages[state.pack])
      next.disabled = !result.ok
      if (!result.compatible) feedback(false, pick('架构不匹配','Architecture mismatch'),
        pick('这是 amd64 镜像，请换用 arm64 版本。', 'This image is for amd64. Select an arm64 build.'))
      else if (!result.ok) feedback(false, pick('缺少依赖','Missing dependency'),
        words(result.missing)+pick('未打包，内网无法临时下载。',' is missing and cannot be downloaded on site.'))
      else feedback(true, pick('预检通过','Preflight passed'),
        pick('架构匹配，所需文件齐全。下一步用样例验证同步结果。','Architecture and dependencies match. Test synchronization next.'))
    })
}

function syncStep() {
  el('step').textContent = pick('五条消息，几次告警？', 'Five messages. How many alerts?')
  el('task').textContent = pick('同一告警重发时只保留第一条。选一个去重字段，核对是否丢失了独立告警。', 'Keep the first copy of each alert. Choose a key that filters retries without dropping distinct alerts.')
  const next = button('advance', pick('检查灰度结果 →','Check the canary →'), () => move(2))
  options(pick('按哪个字段去重？','Deduplication key'), 'key', [
    [pick('设备编号','Sensor'), pick('每台设备保留一条','One receipt per sensor')],
    [pick('发生时间','Timestamp'), pick('同一秒内只保留一条','One receipt per second')],
    [pick('告警编号','Alert ID'), pick('每个独立编号保留一条','One receipt per unique ID')]
  ], () => {
    const result = trial()
    const accepted = deliver(batch, keys[state.key])
    el('evidence').innerHTML = table(
      [pick('告警','Alert'),pick('设备','Sensor'),pick('时间','Time'),pick('结果','Result')],
      batch.map(event => [event.id, event.sensor, event.time,
        accepted.includes(event) ? pick('保留','Kept') : result.missing.includes(event.id) ? pick('丢失','Lost') : pick('重发','Retry')]),
      result.missing)
    next.disabled = !result.ok
    const count = result.received + ' / ' + result.required + pick(' 条独立告警',' unique alerts')
    if (!result.ok) feedback(false, count, result.missing.join(', ') + pick(' 被误删。它和另一条告警共用了这个字段。',' was dropped. Two distinct alerts share that value.'))
    else feedback(true, count, pick('E-03 重发了一次，四个告警编号都能对上。','E-03 was retried. All four alert IDs match.'))
  })
}

function receipts(result) {
  return table([pick('告警','Alert'),pick('级别','Priority'),pick('回执','Receipt')],
    probe.map(({id, priority}) => [id, priority, result.missing.includes(id) ? pick('缺失','Missing') : pick('收到','Received')]),
    result.missing)
}

function canaryStep() {
  el('step').textContent = pick('接口成功，数据齐了吗？', 'Did every alert arrive?')
  el('task').textContent = pick('先把三条测试告警送到 2.1 版。接口返回 HTTP 200，仍需核对接收端的每个编号。','Send three probes to v2.1. The API returned HTTP 200. Check the IDs at the receiver before rolling out.')
  const promote = button('promote', pick('全量发布','Roll out'), () => {
    state.rollback = false
    move(3)
  })
  button('rollback', pick('回退到 2.0','Roll back to 2.0'), () => {
    state.rollback = true
    move(3)
  }, true)
  el('choices').innerHTML = `<fieldset><legend>${pick('模拟条件', 'Test condition')}</legend>
    <label><input type="checkbox" id="fault" ${state.fault ? 'checked' : ''}>
    <span>${pick('模拟 2.1 版漏传紧急告警','Simulate dropped P0 alerts in v2.1')}</span></label></fieldset>`
  function update() {
    state.fault = el('fault').checked
    const result = canary('2.1', state.fault)
    el('evidence').innerHTML = receipts(result)
    promote.disabled = !result.ok
    if (result.ok) feedback(true, pick('3 / 3 回执齐全','3 / 3 received'), pick('全部编号一致，可以切换到 2.1 版。','All IDs match. You can switch to v2.1.'))
    else feedback(false, pick('2 / 3 暂停发布','2 / 3 · Rollout paused'),
      pick('紧急告警 E-06 没有回执。回退后，用相同的三条告警复核。','No receipt for E-06. Roll back and replay the same three probes.'))
  }
  el('choices').onchange = update
  update()
}

function reportStep() {
  const before = canary('2.1', state.fault)
  const after = canary(version(), state.fault)
  const summary = state.rollback ? pick('已回退到 2.0 版','Rolled back to v2.0') : pick('已发布 2.1 版','Rolled out v2.1')
  el('step').textContent = summary
  el('task').textContent = pick('用同一批测试告警再次核对当前版本。', 'Replay the same alerts against the active version.')
  el('evidence').innerHTML = receipts(after)
  const lines = [
    pick('离线包','Package')+' '+packages[state.pack].name+' · Linux / '+target.arch,
    pick('按告警编号去重，5 条消息保留 4 条独立告警。','Deduplicated by alert ID. Five messages, four unique alerts.'),
    pick('灰度回执','Canary receipts')+' '+before.received+' / '+before.required+
      (before.ok ? '' : pick('，缺少 ',' · missing ')+before.missing.join(', ')),
    summary+pick('，复核回执 ',' · retest ')+after.received+' / '+after.required
  ]
  const title = pick('模拟验收记录','Sample acceptance record')
  el('choices').innerHTML = '<b>'+title+'</b><ol>'+lines.map(line => '<li>'+line.replace(/E-\d+/g, '<code>$&</code>')+'</li>').join('')+'</ol>'
  const followUp = state.fault
    ? pick('回退复核通过。修复 2.1 版的 P0 告警转发后，再做灰度验证。','Rollback verified. Fix P0 forwarding in v2.1 before another canary.')
    : pick('复核通过。继续观察同步延迟与漏传情况。','Retest passed. Keep monitoring latency and missing receipts.')
  feedback(after.ok, pick('演练完成','Rehearsal complete'), followUp)
  button('download',pick('下载演练记录','Download record'), () => {
    const record = [title, ...lines, '', pick('告警 · 级别 · 灰度 · 复核', 'Alert · Priority · Canary · Retest'), ...probe.map(({id,priority}) =>
      [id, priority, '2.1 '+(before.missing.includes(id) ? 'MISS' : 'OK'), version()+' '+(after.missing.includes(id) ? 'MISS' : 'OK')].join(' · ')), '', followUp]
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\uFEFF'+record.join('\r\n')], {type:'text/plain;charset=utf-8'}))
    link.download = 'Gary-release-simulation.txt'
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  })
  button('alternate', pick('换个场景','Other scenario'), () => {
    state.fault = !state.fault
    move(2)
  }, true)
}

function move(step, focus = true) {
  state.step = step
  el('actions').replaceChildren()
  el('choices').onchange = null
  Array.from(el('progress').children).forEach((item, i) => {
    item.classList.toggle('done', i < step)
    if (i === Math.min(step, 2)) item.setAttribute('aria-current', 'step')
    else item.removeAttribute('aria-current')
  })
  el('previous').hidden = el('restart').hidden = step === 0
  const render = [packageStep, syncStep, canaryStep, reportStep][step]
  render()
  if (focus) {
    el('step').focus({preventScroll:true})
    el('progress').scrollIntoView({block:'nearest'})
  }
}
el('previous').onclick = () => move(state.step - 1)
el('restart').onclick = () => {
  state = defaultState()
  move(0)
}
move(state.step, false)
el('lab').hidden = false
