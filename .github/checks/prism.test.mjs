import assert from 'node:assert/strict'
import test from 'node:test'
import { levels } from '../../play/prism/levels.mjs'
import { board, nearest, solutions, trace } from '../../play/prism/optics.mjs'

test('reaching the receiver without every star is not a win', () => {
  const b = board('>..o .*.. .... ....')
  assert.equal(trace(b, 0).won, false)
})

for (const [index, [name, , layout]] of levels.entries()) {
  test(name + ': every position is solvable via shortest-path hints', () => {
    const b = board(layout)
    assert.ok(layout.split(' ').every(row => row.length === b.size))
    assert.equal(b.cells.filter(c => '>v<^'.includes(c)).length, 1)
    assert.equal(b.cells.filter(c => c === 'o').length, 1)
    assert.ok(b.mirrors.length <= 12 && b.stars > 0)
    const valid = solutions(b)
    assert.ok(valid.length)
    // Independent distances via breadth-first search from every solved state.
    const queue = [...valid]
    const distance = new Map(valid.map(i => [i, 0]))
    for (const mask of queue) {
      for (const i of b.mirrors) {
        const next = mask ^ b.bits[i]
        if (distance.has(next)) continue
        distance.set(next, distance.get(mask) + 1)
        queue.push(next)
      }
    }
    assert.equal(distance.get(0), [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8][index])
    for (const [mask, steps] of distance) {
      const { hint, moves } = nearest(b, valid, mask)
      assert.equal(moves, steps)
      if (!steps) {
        assert.equal(hint, undefined)
        continue
      }
      assert.ok(trace(b, mask).path.includes(hint))
      assert.equal(distance.get(mask ^ b.bits[hint]), steps - 1)
    }
  })
}
