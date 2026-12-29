// Clockwise directions from east. A turn changes the incoming direction by
// flipping one (╲) or both (╱) low bits. The board never mutates.
const arrows = '>v<^'
const dx = [1, 0, -1, 0]
const dy = [0, 1, 0, -1]

export function board(layout) {
  const rows = layout.split(' ')
  const size = rows.length
  const cells = [...rows.join('')]
  const source = cells.findIndex(c => arrows.includes(c))
  const direction = arrows.indexOf(cells[source])
  const mirrors = []
  const bits = cells.map((c, i) => {
    if (c !== '╱' && c !== '╲') return 0
    mirrors.push(i)
    return 1 << (mirrors.length - 1)
  })
  const stars = cells.filter(c => c === '*').length
  return { cells, size, source, direction, mirrors, bits, stars }
}

export function slant(b, index, flips) {
  return (b.cells[index] === '╲') !== Boolean(b.bits[index] & flips) ? '╲' : '╱'
}

export function trace(b, flips) {
  const { size, cells, source } = b
  let direction = b.direction
  let x = source % size, y = Math.floor(source / size)
  const path = [source]
  const lit = new Set()
  // Reflections are reversible. A ray from a source cannot enter a closed
  // loop, but it can cross itself and can light the same star twice.
  for (;;) {
    x += dx[direction]
    y += dy[direction]
    if (x < 0 || x >= size || y < 0 || y >= size) {
      return { path, lit, exit: direction, won: false }
    }
    const i = y * size + x
    path.push(i)
    const c = cells[i]
    if (c === 'o' || c === '#' || i === source) {
      return { path, lit, won: c === 'o' && lit.size === b.stars }
    }
    if (c === '*') lit.add(i)
    if (b.bits[i]) direction ^= slant(b, i, flips) === '╲' ? 1 : 3
  }
}

// At most 12 mirrors (4,096 orientations). Solve once per level, so hints
// work from the player's position, even after an unexpected detour.
export function solutions(b) {
  const valid = []
  for (let mask = 0; mask < 2 ** b.mirrors.length; mask++) {
    if (trace(b, mask).won) valid.push(mask)
  }
  return valid
}

export function nearest(b, valid, flips) {
  let difference = 0, moves = Infinity
  for (const mask of valid) {
    let count = 0
    for (let n = mask ^ flips; n; n &= n - 1) count++
    if (count < moves) {
      difference = mask ^ flips
      moves = count
    }
  }
  // The first different mirror on the current ray is reachable right now.
  const hint = trace(b, flips).path.find(i => b.bits[i] & difference)
  return { moves, hint }
}
