import assert from 'node:assert/strict'
import test from 'node:test'

import {
  appendTraffic,
  trafficPaths,
} from '../src/components/layout/traffic-history.ts'

test('the number and the rightmost point use the same sample', () => {
  const history = appendTraffic([], { up: 25, down: 100 })
  for (const smooth of [true, false]) {
    const { up, down } = trafficPaths(history, smooth)
    assert.match(up, /[ L]180 31$/)
    assert.match(down, /[ L]180 3$/)
    const idle = trafficPaths(
      appendTraffic(history, { up: 0, down: 0 }),
      smooth,
    )
    assert.match(idle.down, /[ L]180 59$/)
    assert.match(idle.down, /[ L]174 3/)
  }
})

test('samples above 10 MiB/s still have distinct heights', () => {
  const mib = 1024 ** 2
  const history = [
    { up: 0, down: 16 * mib },
    { up: 0, down: 64 * mib },
  ]
  const paths = trafficPaths(history, false)
  assert.match(paths.down, /L174 31 L180 3$/)
  assert.doesNotMatch(paths.up, /NaN|Infinity/)
})

test('each update rolls the window without mutating earlier samples', () => {
  let history = []
  for (let i = 0; i < 40; i++)
    history = appendTraffic(history, { up: i, down: i })
  const next = appendTraffic(history, { up: 40, down: 40 })
  assert.equal(next.length, 31)
  assert.equal(next[0].up, 10)
  assert.equal(history[0].up, 9)
  assert.equal(history.at(-1).down, 39)
  assert.doesNotMatch(trafficPaths([], true).down, /NaN|Infinity/)
})
