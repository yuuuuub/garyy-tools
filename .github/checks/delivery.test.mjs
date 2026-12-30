import assert from 'node:assert/strict'
import test from 'node:test'
import { batch, canary, deliver, packages, preflight, reconcile } from '../../work/delivery/model.mjs'

test('check architecture and offline dependencies independently', () => {
  assert.deepEqual(packages.map(item => preflight(item).ok), [false, false, true])
  assert.equal(preflight(packages[0]).compatible, false)
  assert.deepEqual(preflight(packages[1]).missing, ['driver'])
})
test('suppress the retry but keep independent events with common attributes', () => {
  assert.deepEqual(reconcile(batch, deliver(batch, 'sensor')).missing, ['E-02'])
  assert.deepEqual(reconcile(batch, deliver(batch, 'time')).missing, ['E-03'])
  assert.equal(reconcile(batch, deliver(batch, 'id')).ok, true)
  assert.equal(reconcile(batch, batch).ok, false)
})
test('same number of receipts can still hide a missing event', () => {
  const data = batch.slice(0, 3)
  const result = reconcile(data, [data[0], data[0], data[2]])
  assert.equal(result.required, result.received)
  assert.equal(result.ok, false)
  assert.deepEqual(result.repeated, ['E-01'])
  assert.deepEqual(result.missing, ['E-02'])
  assert.deepEqual(reconcile(data, [...data, {id:'other'}]).unexpected, ['other'])
})
test('accept the new release only without data loss and verify the fallback separately', () => {
  assert.deepEqual(canary('2.1', true).missing, ['E-06'])
  assert.equal(canary('2.1', true).ok, false)
  assert.ok(canary('2.0', true).ok)
  assert.ok(canary('2.1', false).ok)
})

test('a repeated receipt cannot compensate for a dropped P0 alert', () => {
  const mixed = canary('2.1', true, true)
  assert.equal(mixed.received, mixed.required)
  assert.equal(mixed.ok, false)
  assert.deepEqual(mixed.repeated, ['E-05'])
  assert.deepEqual(mixed.missing, ['E-06'])
  const duplicate = canary('2.1', false, true)
  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.received, 4)
  assert.deepEqual(duplicate.missing, [])
  assert.deepEqual(duplicate.repeated, ['E-05'])
  assert.ok(canary('2.0', true, true).ok)
  assert.ok(canary('2.1', false, false).ok)
})
