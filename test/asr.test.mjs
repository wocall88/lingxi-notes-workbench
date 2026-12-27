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

// Backfill transcription skips silent audio (VAD), so seeded recordings need
// audible frames. The marker stays readable at the start of each frame.
function audibleFrame(size, marker = 0, amplitude = 0.2) {
  const frame = Buffer.alloc(size)
  for (let i = 0; i < size / 2; i++) {
    frame.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / 16000) * amplitude * 32767), i * 2)
  }
  frame.writeUInt32LE(marker, 0)
  return frame
}

function audiblePcm(ms, amplitude = 0.2) {
  return audibleFrame(Math.round(ms * 32), 0, amplitude)
}

function silentPcm(ms) {
  return Buffer.alloc(Math.round(ms * 32))
}

async function closedPort() {
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await new Promise((resolve) => wss.once('listening', resolve))
  const port = wss.address().port
  await new Promise((resolve) => wss.close(resolve))
  return port
}

function localStub(text = '本地识别。') {
  const calls = []
  return {
    calls,
    engine: {
      snapshot: () => ({ available: true, ready: true, providerId: 'sensevoice-local', label: 'SenseVoiceSmall', model: 'SenseVoiceSmall', phase: 'ready', busy: false, reason: '', providers: [] }),
      transcribe: async (pcm, options = {}) => {
        calls.push({ bytes: pcm.length, language: options.language })
        return { text, audioSeconds: pcm.length / 32000, inferenceSeconds: 0.05 }
      }
    }
  }
}

async function setup(protocol, handler, managerOptions) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-asr-test-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await new Promise((resolve) => wss.once('listening', resolve))
  const port = wss.address().port
  wss.on('connection', handler)
  await store.updateSettings({ protocol, url: `ws://127.0.0.1:${port}/`, token: '', tlsInsecure: true })
  const manager = new AsrManager(store, managerOptions)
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
    // Let an in-flight persist write settle before removing the temp directory.
    await new Promise((resolve) => setTimeout(resolve, 120))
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

test('nano reconnect only resends unacknowledged audio and never duplicates earlier transcript', async () => {
  const received = []
  const connMarkers = []
  const env = await setup('nano', (socket) => {
    const conn = connMarkers.length + 1
    const markers = []
    connMarkers.push(markers)
    let buffer = Buffer.alloc(0)
    let index = 0
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        if (data.toString() === 'STOP') {
          socket.send(JSON.stringify({ sentences: [], partial: '', is_final: true }))
        }
        return
      }
      buffer = Buffer.concat([buffer, data])
      while (buffer.length >= 3200) {
        const frame = buffer.subarray(0, 3200)
        buffer = buffer.subarray(3200)
        index += 1
        const marker = frame.readUInt32LE(0)
        markers.push(marker)
        received.push(marker)
        socket.send(JSON.stringify({
          sentences: [{ text: `内容${marker}。`, start: (index - 1) * 100, end: index * 100, spk: 0 }],
          partial: '',
          is_final: false
        }))
        if ((conn === 1 && index === 10) || (conn === 2 && index === 30)) {
          socket.close()
          return
        }
      }
    })
  }, { retryDelayMs: 60 })
  try {
    const started = await env.manager.startRecording({ title: '断线重连' })
    const id = started.id
    const totalFrames = 120
    for (let i = 0; i < totalFrames; i++) {
      const frame = Buffer.alloc(3200)
      frame.writeUInt32LE(i, 0)
      await env.manager.appendAudio(id, frame)
    }
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).transcript.includes(`内容${totalFrames - 1}`), 8000))
    assert.ok(await waitFor(() => received.length >= totalFrames, 8000))
    await env.manager.stop(id)
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).status === 'done'))
    const state = await env.manager.getState(id)
    const lines = state.transcript.split('\n')
    assert.equal(lines.length, totalFrames)
    assert.equal(new Set(lines).size, totalFrames)
    assert.equal(lines[0], '发言人1：内容0。')
    assert.equal(lines[lines.length - 1], `发言人1：内容${totalFrames - 1}。`)
    assert.equal(connMarkers.length, 3)
    // The third connection must continue from where the second one stopped
    // acknowledging, not restart from an older connection's timestamps.
    assert.ok(connMarkers[2][0] >= 40, `重连起点应接近已确认位置，实际第 3 次连接从第 ${connMarkers[2][0]} 帧开始`)
    assert.equal(connMarkers[1][0], 10)
    assert.ok(new Set(received).size === totalFrames)
  } finally {
    await cleanup(env)
  }
})

test('pump drains buffered audio in batches after a backlog instead of staying one frame per tick', async () => {
  let frames = 0
  const env = await setup('nano', (socket) => {
    socket.on('message', (_data, isBinary) => { if (isBinary) frames += 1 })
  }, { retryDelayMs: 60 })
  try {
    const started = await env.manager.startRecording({ title: '积压追赶' })
    const id = started.id
    for (let i = 0; i < 80; i++) await env.manager.appendAudio(id, Buffer.alloc(3200))
    const startedAt = Date.now()
    assert.ok(await waitFor(() => frames >= 80, 3000), '积压的音频应在 3 秒内追上，而不是逐帧按实时速度发送')
    assert.ok(Date.now() - startedAt < 3000)
    const snapshot = await env.manager.getState(id)
    assert.equal(snapshot.pendingSeconds, 0)
  } finally {
    await cleanup(env)
  }
})

test('audio upload is idempotent when the client retries the same chunk', async () => {
  const env = await setup('nano', (socket) => { socket.on('message', () => {}) }, { retryDelayMs: 60 })
  try {
    const started = await env.manager.startRecording({ title: '上传幂等' })
    const id = started.id
    const chunkA = Buffer.alloc(4800, 1)
    const chunkB = Buffer.alloc(4800, 2)
    const first = await env.manager.appendAudio(id, chunkA, 0)
    assert.equal(first.duplicate, false)
    const retried = await env.manager.appendAudio(id, chunkA, 0)
    assert.equal(retried.duplicate, true)
    assert.equal(retried.bytesWritten, 4800)
    const second = await env.manager.appendAudio(id, chunkB, 4800)
    assert.equal(second.bytesWritten, 9600)
    // A partially overlapping retry only appends the missing tail.
    const overlap = await env.manager.appendAudio(id, Buffer.alloc(7200, 3), 4800)
    assert.equal(overlap.bytesWritten, 12000)
    const stat = await fs.stat(env.store.pcmPath(id))
    assert.equal(stat.size, 12000)
    await assert.rejects(() => env.manager.appendAudio(id, chunkA, 99999))
  } finally {
    await cleanup(env)
  }
})

async function seedRecordingWithAudio(store, markers, patch = {}) {
  const { recording } = await store.createRecording({ title: patch.title || '断点测试' })
  const frames = markers.map((marker) => audibleFrame(3200, marker))
  await fs.writeFile(store.pcmPath(recording.id), Buffer.concat(frames))
  await store.updateRecording(recording.id, {
    status: 'recorded',
    needsTranscribe: true,
    hasAudio: true,
    durationMs: frames.length * 100,
    transcript: patch.transcript || ''
  })
  return recording.id
}

function nanoContentServer(record, options = {}) {
  return (socket) => {
    let buffer = Buffer.alloc(0)
    let index = 0
    const textOf = options.textOf || ((marker) => `内容${marker}。`)
    const onMarker = options.onMarker || null
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        if (data.toString() === 'STOP') socket.send(JSON.stringify({ sentences: [], partial: '', is_final: true }))
        return
      }
      buffer = Buffer.concat([buffer, data])
      while (buffer.length >= 3200) {
        const frame = buffer.subarray(0, 3200)
        buffer = buffer.subarray(3200)
        index += 1
        const marker = frame.readUInt32LE(0)
        record.push(marker)
        socket.send(JSON.stringify({
          sentences: [{ text: textOf(marker), start: (index - 1) * 100, end: index * 100, spk: 0 }],
          partial: '',
          is_final: false
        }))
        if (onMarker && onMarker(marker)) return
      }
    })
  }
}

test('interrupted supplementary transcription resumes from its saved checkpoint', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-asr-resume-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  let wss = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await new Promise((resolve) => wss.once('listening', resolve))
  const port = wss.address().port
  const totalFrames = 50
  const id = await seedRecordingWithAudio(store, Array.from({ length: totalFrames }, (_, i) => i))
  const phase1Frames = []
  let interrupted = false
  const phase1Closed = new Promise((resolve) => {
    wss.on('close', resolve)
    wss.on('connection', (socket) => {
      let buffer = Buffer.alloc(0)
      let index = 0
      socket.on('message', (data, isBinary) => {
        if (interrupted) return
        if (!isBinary) return
        buffer = Buffer.concat([buffer, data])
        while (buffer.length >= 3200) {
          const frame = buffer.subarray(0, 3200)
          buffer = buffer.subarray(3200)
          index += 1
          const marker = frame.readUInt32LE(0)
          phase1Frames.push(marker)
          socket.send(JSON.stringify({
            sentences: [{ text: `内容${marker}。`, start: (index - 1) * 100, end: index * 100, spk: 0 }],
            partial: '',
            is_final: false
          }))
          if (marker === 9) {
            interrupted = true
            // Let the client receive the first 10 sentences, then cut the server.
            setTimeout(() => {
              for (const client of wss.clients) { try { client.terminate() } catch {} }
              wss.close()
            }, 60)
            return
          }
        }
      })
    })
  })
  await store.updateSettings({ protocol: 'nano', url: `ws://127.0.0.1:${port}/`, token: '', tlsInsecure: true })
  const manager = new AsrManager(store, { retryDelayMs: 30, stopConnectTimeoutMs: 200, finalizeTimeoutMs: 300 })
  let wss2
  try {
    await manager.transcribe(id)
    const paused = await waitFor(async () => {
      const state = await manager.getState(id)
      return state.status === 'recorded' && state.needsTranscribe === true
    }, 8000)
    assert.ok(paused, '服务器中断后补转写应停下来并保留断点')
    await phase1Closed
    assert.deepEqual(phase1Frames, Array.from({ length: 10 }, (_, i) => i))

    const saved = await store.getRecording(id)
    const savedLines = saved.transcript.split('\n').filter(Boolean)
    assert.equal(savedLines.length, 10)
    assert.equal(savedLines[0], '发言人1：内容0。')
    assert.equal(savedLines[9], '发言人1：内容9。')
    assert.equal(saved.transcribeOffset, 10 * 3200)

    // Bring the ASR server back and resume the same transcription.
    const phase2Frames = []
    wss2 = new WebSocketServer({ port, host: '127.0.0.1' })
    await new Promise((resolve) => wss2.once('listening', resolve))
    wss2.on('connection', nanoContentServer(phase2Frames))
    await manager.transcribe(id)
    assert.ok(await waitFor(async () => (await manager.getState(id)).status === 'done', 8000), '续传应能完成')

    assert.equal(phase2Frames[0], 10, '续传应从中断的音频位置继续，而不是从第 0 帧重新开始')
    assert.deepEqual(phase2Frames, Array.from({ length: 40 }, (_, i) => i + 10))
    const final = await manager.getState(id)
    const lines = final.transcript.split('\n')
    assert.equal(lines.length, totalFrames)
    assert.equal(new Set(lines).size, totalFrames)
    assert.equal(lines[0], '发言人1：内容0。')
    assert.equal(lines[totalFrames - 1], `发言人1：内容${totalFrames - 1}。`)
    assert.equal(final.needsTranscribe, false)
  } finally {
    manager.dispose()
    try { await new Promise((resolve) => wss.close(resolve)) } catch {}
    if (wss2) await new Promise((resolve) => wss2.close(resolve))
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('starting a new recording suspends background transcription and resumes it afterwards', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-asr-priority-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await new Promise((resolve) => wss.once('listening', resolve))
  const port = wss.address().port
  const oldTotal = 400
  const oldId = await seedRecordingWithAudio(store, Array.from({ length: oldTotal }, (_, i) => i), { title: '旧录音' })
  const oldFrames = []
  const newFrames = []
  wss.on('connection', (socket) => {
    let buffer = Buffer.alloc(0)
    let index = 0
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        if (data.toString() === 'STOP') socket.send(JSON.stringify({ sentences: [], partial: '', is_final: true }))
        return
      }
      buffer = Buffer.concat([buffer, data])
      while (buffer.length >= 3200) {
        const frame = buffer.subarray(0, 3200)
        buffer = buffer.subarray(3200)
        index += 1
        const marker = frame.readUInt32LE(0)
        const isOld = marker < 1000
        const target = isOld ? oldFrames : newFrames
        target.push(marker)
        const text = isOld ? `旧内容${marker}。` : `新内容${marker - 1000}。`
        socket.send(JSON.stringify({
          sentences: [{ text, start: (index - 1) * 100, end: index * 100, spk: 0 }],
          partial: '',
          is_final: false
        }))
      }
    })
  })
  await store.updateSettings({ protocol: 'nano', url: `ws://127.0.0.1:${port}/`, token: '', tlsInsecure: true })
  const manager = new AsrManager(store, { retryDelayMs: 40, stopConnectTimeoutMs: 400, finalizeTimeoutMs: 500 })
  try {
    await manager.transcribe(oldId)
    assert.ok(await waitFor(async () => (await manager.getState(oldId)).transcript.includes('旧内容5。'), 4000), '旧录音应开始补转写')
    const oldBefore = oldFrames.length
    assert.ok(oldBefore < oldTotal, '旧录音补转写此时应仍在进行')

    // Start a live recording while the old transcription is still running.
    const started = await manager.startRecording({ title: '新录音' })
    const newId = started.id
    const paused = await manager.getState(oldId)
    assert.equal(paused.status, 'transcribe-paused')
    assert.ok(paused.transcript.includes('旧内容5。'), '暂停时应保留已经识别出的文字')
    assert.ok(paused.transcribeOffset > 0, '暂停时应保留续传断点')
    assert.ok(paused.transcribeOffset < oldTotal * 3200, '断点应位于文件中间，便于验证续传')

    // The paused transcription must not keep sending while the live recording runs.
    await new Promise((resolve) => setTimeout(resolve, 180))
    assert.equal(oldFrames.length, oldBefore, '当前录音期间不应继续补发旧录音音频')

    for (let i = 0; i < 20; i++) {
      const frame = Buffer.alloc(3200)
      frame.writeUInt32LE(1000 + i, 0)
      await manager.appendAudio(newId, frame)
    }
    assert.ok(await waitFor(async () => (await manager.getState(newId)).transcript.includes('新内容19。'), 4000), '当前录音应正常实时转写')
    await manager.stop(newId)
    assert.ok(await waitFor(async () => (await manager.getState(newId)).status === 'done', 4000))
    assert.equal((await manager.getState(newId)).transcript.split('\n').length, 20)

    // Once the live recording is finished, the paused transcription resumes from its checkpoint.
    assert.ok(await waitFor(async () => (await manager.getState(oldId)).status === 'done', 8000), '当前录音结束后应自动继续旧录音的补转写')
    const oldFinal = await manager.getState(oldId)
    const oldLines = oldFinal.transcript.split('\n')
    assert.equal(oldLines.length, oldTotal)
    assert.equal(new Set(oldLines).size, oldTotal)
    assert.equal(oldLines[0], '发言人1：旧内容0。')
    assert.equal(oldLines[oldTotal - 1], `发言人1：旧内容${oldTotal - 1}。`)
    const oldStore = await store.getRecording(oldId)
    assert.equal(oldStore.needsTranscribe, false)
  } finally {
    manager.dispose()
    await new Promise((resolve) => wss.close(resolve))
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('2pass supplementary transcription finishes cleanly with the default protocol', async () => {
  const env = await setup('2pass', (socket) => {
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        let message
        try { message = JSON.parse(data.toString()) } catch { return }
        if (message.is_speaking === false) {
          socket.send(JSON.stringify({ mode: '2pass-offline', text: '结束。', is_final: true }))
        }
        return
      }
      const frame = data
      if (frame.length < 4) return
      const marker = frame.readUInt32LE(0)
      socket.send(JSON.stringify({ mode: '2pass-online', text: `内容${marker}`, is_final: false }))
      socket.send(JSON.stringify({ mode: '2pass-offline', text: `内容${marker}。`, is_final: false }))
    })
  }, { retryDelayMs: 40, stopConnectTimeoutMs: 300, finalizeTimeoutMs: 400 })
  try {
    const { recording } = await env.store.createRecording({ title: '2pass 补转写', protocol: '2pass' })
    const frames = []
    for (let i = 0; i < 50; i++) {
      frames.push(audibleFrame(1920, i))
    }
    await fs.writeFile(env.store.pcmPath(recording.id), Buffer.concat(frames))
    await env.store.updateRecording(recording.id, {
      status: 'recorded',
      needsTranscribe: true,
      hasAudio: true,
      durationMs: 50 * 60
    })
    await env.manager.transcribe(recording.id)
    assert.ok(await waitFor(async () => (await env.manager.getState(recording.id)).status === 'done', 5000), '2pass 补转写应能发送结束信号并完成')
    const state = await env.manager.getState(recording.id)
    assert.equal(state.transcript, [...Array.from({ length: 50 }, (_, i) => `内容${i}。`), '结束。'].join('\n'))
    assert.equal(state.needsTranscribe, false)
    assert.equal(state.transcript.split('结束。').length, 2)
  } finally {
    await cleanup(env)
  }
})

test('2pass bare is_final message ends the session immediately', async () => {
  const env = await setup('2pass', (socket) => {
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        let message
        try { message = JSON.parse(data.toString()) } catch { return }
        if (message.is_speaking === false) {
          // The real FunASR 2pass runtime ends with is_final only, no mode.
          socket.send(JSON.stringify({ is_final: true, text: '', timestamp: Date.now(), wav_name: 'test' }))
        }
        return
      }
      if (data.length < 4) return
      const marker = data.readUInt32LE(0)
      socket.send(JSON.stringify({ mode: '2pass-offline', text: `内容${marker}。`, is_final: false }))
    })
  }, { retryDelayMs: 40, stopConnectTimeoutMs: 300, finalizeTimeoutMs: 8000 })
  try {
    const started = await env.manager.startRecording({ title: '2pass 结束信号' })
    const id = started.id
    for (let i = 0; i < 10; i++) {
      const frame = Buffer.alloc(1920)
      frame.writeUInt32LE(i, 0)
      await env.manager.appendAudio(id, frame)
    }
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).transcript.includes('内容9'), 3000))
    const t0 = Date.now()
    await env.manager.stop(id)
    assert.ok(await waitFor(async () => (await env.manager.getState(id)).status === 'done', 3000), '收到 is_final 后应立即完成，不应等到 20 秒超时')
    const state = await env.manager.getState(id)
    assert.equal(state.transcript, Array.from({ length: 10 }, (_, i) => `内容${i}。`).join('\n'))
    assert.ok(Date.now() - t0 < 3000)
  } finally {
    await cleanup(env)
  }
})

test('2pass interruption resumes from the server end_time checkpoint instead of truncating', async () => {
  const connFrames = []
  let connSeq = 0
  let stopFirstConnection = false
  const env = await setup('2pass', (socket) => {
    const conn = ++connSeq
    const frames = []
    connFrames.push(frames)
    let index = 0
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        let message
        try { message = JSON.parse(data.toString()) } catch { return }
        if (conn === 1 && stopFirstConnection) return
        if (message.is_speaking === false) socket.send(JSON.stringify({ is_final: true, text: '', timestamp: Date.now(), wav_name: 'test' }))
        return
      }
      if (conn === 1 && stopFirstConnection) return
      const marker = data.readUInt32LE(0)
      index += 1
      frames.push(marker)
      socket.send(JSON.stringify({
        mode: '2pass-offline',
        text: `第${marker}段。`,
        start_time: (index - 1) * 60,
        end_time: index * 60,
        is_final: false
      }))
      if (conn === 1 && index === 10) {
        stopFirstConnection = true
        setTimeout(() => { for (const client of env.wss.clients) { try { client.terminate() } catch {} } }, 80)
        return
      }
    })
  }, { retryDelayMs: 50, stopConnectTimeoutMs: 500, finalizeTimeoutMs: 8000 })
  try {
    const { recording } = await env.store.createRecording({ title: '2pass 断线续传', protocol: '2pass' })
    const frames = []
    for (let i = 0; i < 40; i++) {
      frames.push(audibleFrame(1920, i))
    }
    await fs.writeFile(env.store.pcmPath(recording.id), Buffer.concat(frames))
    await env.store.updateRecording(recording.id, { status: 'recorded', needsTranscribe: true, hasAudio: true, durationMs: 40 * 60 })
    await env.manager.transcribe(recording.id)
    assert.ok(await waitFor(async () => (await env.manager.getState(recording.id)).status === 'done', 8000), '断线后应从断点续传并完成')
    const state = await env.manager.getState(recording.id)
    assert.equal(state.transcript, Array.from({ length: 40 }, (_, i) => `第${i}段。`).join('\n'))
    assert.ok(connFrames.length >= 2)
    assert.equal(connFrames[0][0], 0)
    assert.ok(connFrames[1][0] > 0, '续传不应从第 0 帧重新开始')
    assert.ok(connFrames[1][0] < 40, '断点必须位于音频中间，不能整段跳过')
    assert.equal(connFrames[1][connFrames[1].length - 1], 39)
  } finally {
    await cleanup(env)
  }
})

test('local engine records and transcribes live audio without a remote server', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-local-live-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  await store.updateSettings({ engine: 'local' })
  const stub = localStub('本地实时识别。')
  const manager = new AsrManager(store, { localSpeech: stub.engine })
  try {
    const started = await manager.startRecording({ title: '本地录音' })
    assert.equal(started.engine, 'local')
    assert.equal(started.status, 'live')
    const id = started.id
    await manager.appendAudio(id, audiblePcm(600))
    await manager.appendAudio(id, silentPcm(700))
    assert.ok(await waitFor(() => stub.calls.length >= 1, 5000), '本地应识别到语音段')
    assert.ok(await waitFor(async () => (await manager.getState(id)).transcript.includes('本地实时识别'), 5000))
    await manager.stop(id)
    assert.ok(await waitFor(async () => (await manager.getState(id)).status === 'done', 5000), '本地录音应在停止后完成')
    const final = await manager.getState(id)
    assert.equal(final.engine, 'local')
    assert.match(final.transcript, /本地实时识别/)
    const saved = await store.getRecording(id)
    assert.equal(saved.status, 'done')
    assert.equal(saved.engine, 'local')
    assert.equal(saved.transcript, final.transcript)
  } finally {
    manager.dispose()
    await new Promise((resolve) => setTimeout(resolve, 120))
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('local engine keeps recording when the local model is not ready and marks it for retry', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-local-unready-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  await store.updateSettings({ engine: 'local' })
  const manager = new AsrManager(store, {
    localSpeech: {
      snapshot: () => ({ available: true, ready: false, providerId: 'sensevoice-local', label: 'SenseVoiceSmall', phase: 'unprepared', reason: '本地语音模型尚未准备，请点击“准备本地模型”。', providers: [] }),
      transcribe: async () => { throw new Error('should not be called') }
    }
  })
  try {
    const started = await manager.startRecording({ title: '未准备模型' })
    assert.equal(started.status, 'recording-local')
    assert.match(started.error, /本地模型|本地语音模型/)
    const id = started.id
    await manager.appendAudio(id, audiblePcm(500))
    await manager.stop(id)
    assert.ok(await waitFor(async () => (await manager.getState(id)).status === 'recorded', 5000))
    const state = await manager.getState(id)
    assert.equal(state.needsTranscribe, true)
    assert.equal(state.engine, 'local')
    const saved = await store.getRecording(id)
    assert.equal(saved.status, 'recorded')
    assert.equal(saved.needsTranscribe, true)
    assert.equal(saved.engine, 'local')
  } finally {
    manager.dispose()
    await new Promise((resolve) => setTimeout(resolve, 120))
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('auto engine falls back to local transcription when the remote service is unreachable', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-auto-live-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  const port = await closedPort()
  await store.updateSettings({ engine: 'auto', protocol: '2pass', url: `ws://127.0.0.1:${port}/`, tlsInsecure: true })
  const stub = localStub('本地兜底。')
  const manager = new AsrManager(store, {
    localSpeech: stub.engine,
    retryDelayMs: 40,
    stopConnectTimeoutMs: 300,
    finalizeTimeoutMs: 500
  })
  try {
    const started = await manager.startRecording({ title: '自动降级' })
    const id = started.id
    await manager.appendAudio(id, audiblePcm(700))
    await manager.appendAudio(id, silentPcm(700))
    assert.ok(await waitFor(async () => {
      const state = await manager.getState(id)
      return state.engine === 'local' && /本地兜底/.test(state.transcript)
    }, 6000), '远程连接失败后应自动改用本地离线转写')
    const state = await manager.getState(id)
    assert.match(state.fallbackReason, /本地离线转写/)
    assert.ok(stub.calls.length >= 1)
    await manager.stop(id)
    assert.ok(await waitFor(async () => (await manager.getState(id)).status === 'done', 5000))
    const saved = await store.getRecording(id)
    assert.equal(saved.engine, 'local')
    assert.match(saved.fallbackReason, /本地离线转写/)
    assert.match(saved.transcript, /本地兜底/)
  } finally {
    manager.dispose()
    await new Promise((resolve) => setTimeout(resolve, 120))
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('auto engine falls back to local transcription when remote backfill cannot connect', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-auto-backfill-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  const port = await closedPort()
  await store.updateSettings({ engine: 'auto', protocol: 'nano', url: `ws://127.0.0.1:${port}/`, tlsInsecure: true })
  const { recording } = await store.createRecording({ title: '自动降级补转写' })
  const frames = Array.from({ length: 10 }, (_, i) => audibleFrame(3200, i + 1))
  await fs.writeFile(store.pcmPath(recording.id), Buffer.concat(frames))
  await store.updateRecording(recording.id, { status: 'recorded', needsTranscribe: true, hasAudio: true, durationMs: 1000 })
  const stub = localStub('本地补转写。')
  const manager = new AsrManager(store, {
    localSpeech: stub.engine,
    retryDelayMs: 40,
    stopConnectTimeoutMs: 300,
    finalizeTimeoutMs: 500
  })
  try {
    await manager.transcribe(recording.id)
    assert.ok(await waitFor(async () => (await manager.getState(recording.id)).status === 'done', 6000), '远程不可达时补转写应自动改用本地')
    const state = await manager.getState(recording.id)
    assert.equal(state.engine, 'local')
    assert.match(state.fallbackReason, /本地离线转写/)
    assert.match(state.transcript, /本地补转写/)
    assert.equal(state.needsTranscribe, false)
  } finally {
    manager.dispose()
    await new Promise((resolve) => setTimeout(resolve, 120))
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('remote backfill skips silent stretches when voice activity detection is enabled', async () => {
  const received = []
  const env = await setup('nano', (socket) => {
    let buffer = Buffer.alloc(0)
    let index = 0
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        if (data.toString() === 'STOP') socket.send(JSON.stringify({ sentences: [], partial: '', is_final: true }))
        return
      }
      buffer = Buffer.concat([buffer, data])
      while (buffer.length >= 3200) {
        const frame = buffer.subarray(0, 3200)
        buffer = buffer.subarray(3200)
        const marker = frame.readUInt32LE(0)
        received.push(marker)
        if (marker) {
          socket.send(JSON.stringify({
            sentences: [{ text: `内容${marker}。`, start: index * 100, end: index * 100 + 100, spk: 0 }],
            partial: '',
            is_final: false
          }))
        }
        index += 1
      }
    })
  })
  try {
    const { recording } = await env.store.createRecording({ title: '静音跳过', protocol: 'nano' })
    const totalFrames = 68
    const audibleAt = new Map([[0, 1], [21, 2], [42, 3], [63, 4]])
    const frames = []
    for (let i = 0; i < totalFrames; i++) {
      frames.push(audibleAt.has(i) ? audibleFrame(3200, audibleAt.get(i)) : Buffer.alloc(3200))
    }
    await fs.writeFile(env.store.pcmPath(recording.id), Buffer.concat(frames))
    await env.store.updateRecording(recording.id, { status: 'recorded', needsTranscribe: true, hasAudio: true, durationMs: totalFrames * 100 })
    await env.manager.transcribe(recording.id)
    assert.ok(await waitFor(async () => (await env.manager.getState(recording.id)).status === 'done', 6000), '跳静音后补转写应完成')
    const state = await env.manager.getState(recording.id)
    assert.equal(state.transcript, '发言人1：内容1。\n发言人1：内容2。\n发言人1：内容3。\n发言人1：内容4。')
    assert.ok(received.length < 40, `应跳过大部分静音帧，只发送 ${received.length}/${totalFrames} 帧`)
    assert.deepEqual(received.filter((marker) => marker > 0), [1, 2, 3, 4])
    assert.ok(received.filter((marker) => marker === 0).length < 50, '应跳过静音帧')
  } finally {
    await cleanup(env)
  }
})

test('remote backfill sends the whole recording when voice activity detection is disabled', async () => {
  const received = []
  const env = await setup('nano', (socket) => {
    let buffer = Buffer.alloc(0)
    let index = 0
    socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        if (data.toString() === 'STOP') socket.send(JSON.stringify({ sentences: [], partial: '', is_final: true }))
        return
      }
      buffer = Buffer.concat([buffer, data])
      while (buffer.length >= 3200) {
        const frame = buffer.subarray(0, 3200)
        buffer = buffer.subarray(3200)
        const marker = frame.readUInt32LE(0)
        received.push(marker)
        if (marker) {
          socket.send(JSON.stringify({
            sentences: [{ text: `内容${marker}。`, start: (index - 1) * 100, end: index * 100, spk: 0 }],
            partial: '',
            is_final: false
          }))
        }
        index += 1
      }
    })
  })
  try {
    await env.store.updateSettings({ vad: false })
    const { recording } = await env.store.createRecording({ title: '关闭跳静音', protocol: 'nano' })
    const frames = [
      audibleFrame(3200, 1), audibleFrame(3200, 2),
      Buffer.alloc(3200), Buffer.alloc(3200), Buffer.alloc(3200), Buffer.alloc(3200), Buffer.alloc(3200),
      audibleFrame(3200, 3), audibleFrame(3200, 4)
    ]
    await fs.writeFile(env.store.pcmPath(recording.id), Buffer.concat(frames))
    await env.store.updateRecording(recording.id, { status: 'recorded', needsTranscribe: true, hasAudio: true, durationMs: frames.length * 100 })
    await env.manager.transcribe(recording.id)
    assert.ok(await waitFor(async () => (await env.manager.getState(recording.id)).status === 'done', 6000))
    assert.equal(received.length, frames.length, '关闭人声检测后应发送全部音频帧')
    const state = await env.manager.getState(recording.id)
    assert.equal(state.transcript, '发言人1：内容1。\n发言人1：内容2。\n发言人1：内容3。\n发言人1：内容4。')
  } finally {
    await cleanup(env)
  }
})
