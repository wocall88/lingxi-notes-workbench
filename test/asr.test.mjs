import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { WebSocketServer } from 'ws'
import { NoteStore } from '../dsh/store.js'
import { AsrManager } from '../dsh/asr.js'

async function waitFor(check, timeoutMs = 5000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (await check()) return true
    await new Promise((r) => setTimeout(r, 40))
  }
  return false
}

async function setup(protocol, handler) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-asr-test-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await new Promise((resolve) => wss.once('listening', resolve))
  const port = wss.address().port
  wss.on('connection', handler)
  await store.updateSettings({ protocol, url: `ws://127.0.0.1:${port}/`, token: '', tlsInsecure: true })
  const manager = new AsrManager(store)
  return { dir, store, wss, manager }
}

async function cleanup(env) {
  env.manager.dispose()
  await new Promise((resolve) => env.wss.close(resolve))
  await fs.rm(env.dir, { recursive: true, force: true })
}

test('nano session streams audio, keeps sentences and waits for is_final', async () => {
  const received = []
  const env = await setup('nano', (socket) => {
    let sent = false
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        const line = data.toString()
        received.push(line)
        if (line === 'STOP') {
          socket.send(JSON.stringify({
            sentences: [{ text: '收尾句。', start: 200, end: 280, spk: 1 }],
            partial: '',
            is_final: true
          }))
        }
        return
      }
      if (!sent) {
        sent = true
        socket.send(JSON.stringify({
          sentences: [{ text: '测试句子。', start: 0, end: 100, spk: 0 }],
          partial: '正在说',
          is_final: false
        }))
      }
    })
  })
  try {
    const started = await env.manager.startRecording({ title: '测试录音' })
    const id = started.id
    await waitFor(() => received.includes('START'))
    assert.ok(received.includes('LANGUAGE:zh'))
    assert.ok(received.includes('SPK_THRESHOLD:0.55'))
    await env.manager.appendAudio(id, Buffer.alloc(3200))
    await env.manager.appendAudio(id, Buffer.alloc(3200))
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).transcript.includes('测试句子')))
    await env.manager.stop(id)
    assert.ok(await waitFor(async () => {
      const state = await env.manager.getState(id)
      return state.status === 'done' || state.status === 'recorded'
    }))
    const final = await env.manager.getState(id)
    assert.equal(final.status, 'done')
    assert.equal(final.needsTranscribe, false)
    assert.equal(final.transcript, '发言人1：测试句子。\n发言人2：收尾句。')
    const saved = await env.store.getRecording(id)
    assert.equal(saved.status, 'done')
    assert.equal(saved.transcript, final.transcript)
  } finally {
    await cleanup(env)
  }
})

test('2pass session merges online/offline results and finishes with JSON', async () => {
  const env = await setup('2pass', (socket) => {
    let sent = false
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        let message
        try { message = JSON.parse(data.toString()) } catch { return }
        if (message.is_speaking === false) {
          socket.send(JSON.stringify({ mode: '2pass-offline', text: '最后一句。', is_final: true }))
        }
        return
      }
      if (!sent) {
        sent = true
        socket.send(JSON.stringify({ mode: '2pass-online', text: '今天', is_final: false }))
        socket.send(JSON.stringify({ mode: '2pass-offline', text: '今天开会。', is_final: false }))
      }
    })
  })
  try {
    const started = await env.manager.startRecording({ title: '2pass 测试' })
    const id = started.id
    await env.manager.appendAudio(id, Buffer.alloc(1920))
    await env.manager.appendAudio(id, Buffer.alloc(1920))
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).transcript.includes('今天开会')))
    await env.manager.stop(id)
    assert.ok(await waitFor(async () => {
      const state = await env.manager.getState(id)
      return state.status === 'done' || state.status === 'recorded'
    }))
    const final = await env.manager.getState(id)
    assert.equal(final.status, 'done')
    assert.match(final.transcript, /今天开会。/)
    assert.match(final.transcript, /最后一句。/)
  } finally {
    await cleanup(env)
  }
})

test('unreachable ASR keeps the recording locally and marks it for later transcription', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-asr-offline-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await new Promise((resolve) => wss.once('listening', resolve))
  const port = wss.address().port
  await new Promise((resolve) => wss.close(resolve))
  await store.updateSettings({ protocol: 'nano', url: `ws://127.0.0.1:${port}/`, tlsInsecure: true })
  const manager = new AsrManager(store)
  try {
    const started = await manager.startRecording({ title: '离线录音' })
    const id = started.id
    await manager.appendAudio(id, Buffer.alloc(3200))
    const stopped = await manager.stop(id)
    // No ASR server is listening; stop waits only a bounded time before giving up.
    assert.ok(['finalizing', 'recorded', 'done'].includes(stopped.status))
    const ok = await waitFor(async () => {
      const state = await manager.getState(id)
      return state.status === 'recorded' && state.needsTranscribe === true
    }, 20000)
    assert.ok(ok, '录音应在识别不可达时转为待补转写状态')
    const state = await manager.getState(id)
    assert.equal(state.hasAudio, true)
    const stat = await fs.stat(store.pcmPath(id))
    assert.equal(stat.size, 3200)
  } finally {
    manager.dispose()
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('continuing a recording appends audio and transcript to the same recording', async () => {
  let connectionCount = 0
  const env = await setup('nano', (socket) => {
    const connection = ++connectionCount
    const text = connection === 1 ? '第一段。' : '第二段。'
    let replied = false
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        if (data.toString() === 'STOP') {
          socket.send(JSON.stringify({
            sentences: [{ text, start: 0, end: 100, spk: 0 }],
            partial: '',
            is_final: true
          }))
        }
        return
      }
      if (!replied) {
        replied = true
        socket.send(JSON.stringify({
          sentences: [{ text, start: 0, end: 100, spk: 0 }],
          partial: '',
          is_final: false
        }))
      }
    })
  })
  try {
    const started = await env.manager.startRecording({ title: '续录测试' })
    const id = started.id
    await env.manager.appendAudio(id, Buffer.alloc(3200))
    await env.manager.appendAudio(id, Buffer.alloc(3200))
    await env.manager.stop(id)
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).status === 'done'))
    const first = await env.manager.getState(id)
    assert.equal(first.transcript, '发言人1：第一段。')
    assert.equal(first.durationMs, 200)

    const continued = await env.manager.continueRecording(id)
    assert.equal(continued.phase, 'recording')
    assert.equal(continued.transcript, '发言人1：第一段。')
    assert.equal(continued.durationMs, 200)
    await env.manager.appendAudio(id, Buffer.alloc(3200))
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).transcript.includes('第二段')))
    await env.manager.stop(id)
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).status === 'done'))
    const final = await env.manager.getState(id)
    assert.equal(final.transcript, '发言人1：第一段。\n发言人1：第二段。')
    assert.equal(final.durationMs, 300)
    const saved = await env.store.getRecording(id)
    assert.equal(saved.transcript, final.transcript)
    assert.equal(saved.durationMs, 300)
  } finally {
    await cleanup(env)
  }
})
