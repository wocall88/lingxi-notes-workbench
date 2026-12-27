import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

async function loadMicrophone(getUserMedia, withMediaDevices = true) {
  const source = await fs.readFile(path.join(root, 'lib/client.js'), 'utf8')
  let definition = null
  const sandbox = {
    window: { __ModuleLoader__: { load(def) { definition = def } } },
    navigator: withMediaDevices ? { mediaDevices: { getUserMedia } } : {}
  }
  vm.runInNewContext(source, sandbox, { filename: 'lib/client.js' })
  assert.ok(definition)
  const React = {
    createElement() { return null },
    Fragment: 'Fragment',
    Component: class {},
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {},
    useRef: (value) => ({ current: value }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn
  }
  const mod = definition.factory((name) => {
    if (name === 'react') return React
    throw new Error(`unexpected require: ${name}`)
  })
  assert.ok(mod.microphone && typeof mod.microphone.acquire === 'function')
  return mod.microphone.acquire
}

test('microphone acquisition relaxes constraints after a failed first attempt', async () => {
  const calls = []
  const stream = { id: 'relaxed-stream' }
  const acquire = await loadMicrophone(async (constraints) => {
    calls.push(constraints)
    if (calls.length === 1) throw new Error('OverconstrainedError')
    return stream
  })
  const result = await acquire(1)
  assert.equal(result, stream)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].audio.channelCount, 1)
  assert.equal(calls[0].audio.echoCancellation, true)
  assert.equal(calls[1].audio.channelCount, 1)
  assert.equal(calls[1].audio.echoCancellation, undefined)
})

test('microphone acquisition tries the plain input first on later recovery attempts', async () => {
  const calls = []
  const acquire = await loadMicrophone(async (constraints) => {
    calls.push(constraints)
    return { id: 'stream' }
  })
  await acquire(3)
  assert.equal(calls.length, 1)
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), { audio: { channelCount: 1 } })

  const fallback = []
  const acquireFallback = await loadMicrophone(async (constraints) => {
    fallback.push(constraints)
    if (fallback.length === 1) throw new Error('NotFoundError')
    return { id: 'default-stream' }
  })
  await acquireFallback(3)
  assert.deepEqual(JSON.parse(JSON.stringify(fallback)), [{ audio: { channelCount: 1 } }, { audio: true }])
})

test('microphone acquisition reports the last error and a missing API clearly', async () => {
  const acquire = await loadMicrophone(async () => { throw new Error('NotAllowedError') })
  await assert.rejects(() => acquire(1), /NotAllowedError/)
  const missing = await loadMicrophone(async () => ({}), false)
  await assert.rejects(() => missing(1), /麦克风录音接口/)
})
