// Synthetic release fixtures only. No network connections or real deployments.
export const target = { arch: 'arm64', required: ['runtime', 'driver', 'rules'] }
export const packages = [
  { name: '2.1-amd64', arch: 'amd64', contains: ['runtime', 'driver', 'rules'] },
  { name: '2.1-arm64-lite', arch: 'arm64', contains: ['runtime', 'rules'] },
  { name: '2.1-arm64', arch: 'arm64', contains: ['runtime', 'driver', 'rules'] }
]

export function preflight(bundle) {
  const compatible = bundle.arch === target.arch
  const missing = target.required.filter(asset => !bundle.contains.includes(asset))
  return { compatible, missing, ok: compatible && missing.length === 0 }
}

// One retry, two alerts from the same sensor and two in the same second.
export const batch = [
  { id: 'E-01', sensor: 'A', time: '09:14:10' },
  { id: 'E-02', sensor: 'A', time: '09:14:12' },
  { id: 'E-03', sensor: 'B', time: '09:14:12' },
  { id: 'E-03', sensor: 'B', time: '09:14:12' },
  { id: 'E-04', sensor: 'C', time: '09:14:20' }
]
export const probe = [
  { id: 'E-05', priority: 'P2' },
  { id: 'E-06', priority: 'P0' },
  { id: 'E-07', priority: 'P1' }
]

export function deliver(events, key) {
  const seen = new Set()
  return events.filter(event => {
    if (seen.has(event[key])) return false
    seen.add(event[key])
    return true
  })
}

// Equal counts can hide a duplicate delivery paired with a dropped event.
export function reconcile(sent, received) {
  const expected = new Set(sent.map(item => item.id))
  const seen = new Set()
  const repeated = [], unexpected = []
  for (const { id } of received) {
    if (seen.has(id)) repeated.push(id)
    if (!expected.has(id)) unexpected.push(id)
    seen.add(id)
  }
  const missing = [...expected].filter(id => !seen.has(id))
  return {
    required: expected.size, received: received.length, missing, repeated, unexpected,
    ok: !missing.length && !unexpected.length && !repeated.length
  }
}

export function canary(version, fault, duplicate = false) {
  const accepted = probe.filter(event => !(version === '2.1' && fault && event.priority === 'P0'))
  if (version === '2.1' && duplicate) accepted.push(probe[0])
  return { version, accepted, ...reconcile(probe, accepted) }
}
