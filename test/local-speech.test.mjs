import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BYTES_PER_MS,
  LocalSegmentTranscriber,
  LocalSpeechEngine,
  LocalSpeechError,
  SilenceGate,
  SpeechSegmenter,
  pcm16ToWav,
  pcmAudible,
  pcmRms
} from '../dsh/local-speech.js'

const RATE = 16000

function tone(ms, { frequency = 440, amplitude = 0.3 } = {}) {
  const samples = Math.round((RATE * ms) / 1000)
  const buffer = Buffer.alloc(samples * 2)
  for (let i = 0; i < samples; i++) {
    const value = Math.round(Math.sin((2 * Math.PI * frequency * i) / RATE) * amplitude * 32767)
    buffer.writeInt16LE(value, i * 2)
  }
  return buffer
}

function silence(ms) {
  return Buffer.alloc(Math.round((RATE * ms) / 1000) * 2)
}

function fakeService(overrides = {}) {
  const calls = { transcribe: [], prepare: [], resolve: [] }
  const provider = {
    id: 'sensevoice-local',
    name: 'SenseVoiceSmall',
    location: 'host-local',
    languages: ['auto', 'zh', 'en', 'yue', 'ja', 'ko'],
    preparation: { phase: 'ready' }
  }
  const service = {
    snapshot: () => ({ providers: [provider], selection: { mode: 'auto', providerId: provider.id, language: 'auto' } }),
    listProviders: () => [provider],
    prepare: (id) => { calls.prepare.push(id) },
    resolve: (request) => {
      calls.resolve.push(request)
      return { provider, audio: request.audio, language: request.language }
    },
    transcribe: async (spec, signal) => {
      calls.transcribe.push({ spec, signal })
      return { text: '本地识别结果。', audioSeconds: 1, inferenceSeconds: 0.2 }
    },
    ...overrides
  }
  return { service, calls, provider }
}

test('pcm16ToWav emits a canonical 16 kHz mono PCM16 WAV container', () => {
  const pcm = tone(100)
  const wav = pcm16ToWav(pcm)
  assert.equal(wav.length, 44 + pcm.length)
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt32LE(4), wav.length - 8)
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE')
  assert.equal(wav.toString('ascii', 12, 16), 'fmt ')
  assert.equal(wav.readUInt32LE(24), 16000)
  assert.equal(wav.readUInt32LE(28), 32000)
  assert.equal(wav.readUInt16LE(20), 1)
  assert.equal(wav.readUInt16LE(34), 16)
  assert.equal(wav.readUInt32LE(40), pcm.length)
  assert.deepEqual(wav.subarray(44), pcm)
  // Odd byte counts are trimmed to whole samples.
  assert.equal(pcm16ToWav(Buffer.alloc(7)).readUInt32LE(40), 6)
})

test('pcmRms and pcmAudible separate silence from speech-level audio', () => {
  assert.equal(pcmRms(silence(200)), 0)
  assert.equal(pcmAudible(silence(200)), false)
  const loud = tone(200)
  assert.ok(pcmRms(loud) > 0.1)
  assert.equal(pcmAudible(loud), true)
  const quiet = tone(200, { amplitude: 0.0005 })
  assert.ok(pcmRms(quiet) < 0.001)
  assert.equal(pcmAudible(quiet), false)
})

test('SpeechSegmenter splits speech around silence and drops silent stretches', () => {
  const segmenter = new SpeechSegmenter({
    speechThreshold: 0.02,
    silenceThreshold: 0.01,
    minSpeechMs: 100,
    minSilenceMs: 300,
    onsetPaddingMs: 60,
    maxSegmentMs: 4000
  })
  const chunks = [
    silence(400),
    tone(600),
    silence(500),
    tone(350),
    silence(500),
    silence(300)
  ]
  const segments = []
  for (const chunk of chunks) segments.push(...segmenter.push(chunk))
  segments.push(...segmenter.flush())
  assert.equal(segments.length, 2)
  const firstMs = segments[0].pcm.length / BYTES_PER_MS
  const secondMs = segments[1].pcm.length / BYTES_PER_MS
  assert.ok(firstMs >= 600 && firstMs <= 720, `first segment ~600ms plus onset padding, got ${firstMs}`)
  assert.ok(secondMs >= 350 && secondMs <= 450, `second segment ~350ms plus onset padding, got ${secondMs}`)
  // Speech starts at 400 ms and keeps ~60 ms of pre-roll before the detecting frame.
  assert.ok(segments[0].startMs >= 320 && segments[0].startMs <= 380, `first onset keeps padding, got ${segments[0].startMs}`)
  assert.ok(segments[1].startMs > segments[0].endMs)
  assert.ok(segmenter.skippedMs >= 900)
})

test('SpeechSegmenter drops a short click and cuts very long speech', () => {
  const segmenter = new SpeechSegmenter({
    speechThreshold: 0.02,
    silenceThreshold: 0.01,
    minSpeechMs: 200,
    minSilenceMs: 300,
    onsetPaddingMs: 0,
    maxSegmentMs: 1000
  })
  const tiny = [...segmenter.push(tone(90)), ...segmenter.push(silence(600)), ...segmenter.flush()]
  assert.equal(tiny.length, 0)

  const long = new SpeechSegmenter({
    speechThreshold: 0.02,
    silenceThreshold: 0.01,
    minSpeechMs: 100,
    minSilenceMs: 300,
    onsetPaddingMs: 0,
    maxSegmentMs: 1000
  })
  const segments = [...long.push(tone(2500)), ...long.flush()]
  assert.equal(segments.length, 3)
  assert.ok(segments.every((segment) => segment.pcm.length / BYTES_PER_MS <= 1020))
})

test('SilenceGate keeps pre-roll, skips silent frames and drains on flush', () => {
  const gate = new SilenceGate({ frameMs: 100, prerollMs: 300, hangoverMs: 200, speechThreshold: 0.02, silenceThreshold: 0.01 })
  const frame = 3200
  const frames = [
    silence(100), silence(100), silence(100), silence(100), silence(100),
    tone(100), silence(100), silence(100), silence(100), silence(100)
  ]
  const taken = []
  frames.forEach((buffer, index) => {
    gate.push(buffer, index * frame)
    taken.push(...gate.take())
  })
  // 2 leading silent frames skipped, then 3 pre-roll + speech + 2 hangover frames sent.
  const offsets = taken.map((item) => item.offset)
  assert.deepEqual(offsets, [2 * frame, 3 * frame, 4 * frame, 5 * frame, 6 * frame, 7 * frame])
  assert.equal(gate.skippedFrames, 2)

  const active = new SilenceGate({ frameMs: 100, prerollMs: 0, hangoverMs: 200, speechThreshold: 0.02, silenceThreshold: 0.01 })
  active.push(tone(100), 0)
  active.push(tone(100), frame)
  const mid = active.take()
  assert.equal(mid.length, 2)
  const tail = active.flush()
  assert.equal(tail.length, 0)
})

test('LocalSegmentTranscriber transcribes queued segments serially and advances ack', async () => {
  const seen = []
  let acked = 0
  const texts = []
  const transcriber = new LocalSegmentTranscriber({
    startOffset: 1000,
    transcribe: async (segment) => {
      seen.push(segment.pcm.length)
      return `第${seen.length}段`
    },
    onText: (text) => texts.push(text),
    onAck: (offset) => { acked = offset },
    segmenterOptions: {
      speechThreshold: 0.02,
      silenceThreshold: 0.01,
      minSpeechMs: 100,
      minSilenceMs: 300,
      onsetPaddingMs: 0,
      maxSegmentMs: 4000
    }
  })
  transcriber.push(tone(400))
  transcriber.push(silence(400))
  assert.equal(transcriber.pending <= 1, true)
  await transcriber.flush()
  assert.equal(seen.length, 1)
  assert.deepEqual(texts, ['第1段'])
  assert.equal(transcriber.text, '第1段')
  // Ack covers the speech frames of this segment after the 1000-byte start offset.
  assert.equal(acked, transcriber.ackOffset)
  assert.ok(acked >= 1000 + 390 * BYTES_PER_MS && acked <= 1000 + 440 * BYTES_PER_MS, `ack should cover ~400 ms of speech, got ${acked}`)
})

test('LocalSegmentTranscriber keeps its checkpoint when a segment fails', async () => {
  let call = 0
  const errors = []
  let acked = 0
  const transcriber = new LocalSegmentTranscriber({
    startOffset: 0,
    transcribe: async () => {
      call += 1
      if (call === 1) throw new Error('model busy')
      return '第二段成功'
    },
    onError: (error) => errors.push(error.message),
    onAck: (offset) => { acked = offset },
    segmenterOptions: {
      speechThreshold: 0.02,
      silenceThreshold: 0.01,
      minSpeechMs: 100,
      minSilenceMs: 300,
      onsetPaddingMs: 0,
      maxSegmentMs: 4000
    }
  })
  transcriber.push(tone(400))
  transcriber.push(silence(400))
  transcriber.push(tone(400))
  transcriber.push(silence(400))
  await transcriber.flush()
  assert.equal(transcriber.failures, 1)
  assert.deepEqual(errors, ['model busy'])
  assert.equal(transcriber.text, '第二段成功')
  assert.equal(acked, 0, 'failure must keep the checkpoint before the failed segment')
})

test('LocalSegmentTranscriber on cancel ignores late results', async () => {
  let release
  const wait = new Promise((resolve) => { release = resolve })
  const texts = []
  const transcriber = new LocalSegmentTranscriber({
    transcribe: async () => {
      await wait
      return '迟到文字'
    },
    onText: (text) => texts.push(text),
    segmenterOptions: {
      speechThreshold: 0.02,
      silenceThreshold: 0.01,
      minSpeechMs: 100,
      minSilenceMs: 300,
      onsetPaddingMs: 0
    }
  })
  transcriber.push(tone(400))
  transcriber.push(silence(400))
  transcriber.cancel()
  release()
  await transcriber.flush()
  assert.equal(transcriber.text, '')
  assert.deepEqual(texts, [])
})

test('LocalSpeechEngine reports readiness and transcribes canonical WAV through the host service', async () => {
  const { service, calls } = fakeService()
  const engine = new LocalSpeechEngine({ getService: () => service })
  const status = engine.snapshot()
  assert.equal(status.available, true)
  assert.equal(status.ready, true)
  assert.equal(status.providerId, 'sensevoice-local')
  assert.equal(status.label, 'SenseVoiceSmall')

  const result = await engine.transcribe(tone(200), { language: 'zh' })
  assert.equal(result.text, '本地识别结果。')
  assert.equal(calls.resolve.length, 1)
  assert.equal(calls.resolve[0].providerId, 'sensevoice-local')
  assert.equal(calls.resolve[0].language, 'zh')
  const wav = calls.resolve[0].audio
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt32LE(24), 16000)
  assert.equal(wav.length, 44 + 200 * BYTES_PER_MS)

  // An unsupported language hint falls back to auto.
  await engine.transcribe(tone(100), { language: 'fr' })
  assert.equal(calls.resolve[1].language, 'auto')
})

test('LocalSpeechEngine explains missing or unprepared local services', async () => {
  const missing = new LocalSpeechEngine({ getService: () => undefined })
  const missingStatus = missing.snapshot()
  assert.equal(missingStatus.available, false)
  assert.match(missingStatus.reason, /语音输入/)
  await assert.rejects(() => missing.transcribe(tone(100)), (error) => error instanceof LocalSpeechError && error.code === 'service-unavailable')

  const unpreparedProvider = {
    id: 'sensevoice-local',
    name: 'SenseVoiceSmall',
    location: 'host-local',
    languages: ['auto', 'zh'],
    preparation: { phase: 'unprepared' }
  }
  const unpreparedService = {
    snapshot: () => ({ providers: [unpreparedProvider] }),
    resolve: () => { throw new Error('should not resolve') },
    transcribe: async () => { throw new Error('should not transcribe') }
  }
  const engine = new LocalSpeechEngine({ getService: () => unpreparedService })
  const status = engine.snapshot()
  assert.equal(status.available, true)
  assert.equal(status.ready, false)
  assert.equal(status.phase, 'unprepared')
  assert.match(status.reason, /准备本地模型/)
  await assert.rejects(() => engine.transcribe(tone(100)), /准备本地模型/)
})

test('LocalSpeechEngine prepare asks the plugin manager to enable the voice-input bundle', async () => {
  const enabled = []
  const engine = new LocalSpeechEngine({
    getService: () => undefined,
    getPluginManager: () => ({
      setBundleEnabled: async (bundle, value) => {
        enabled.push([bundle, value])
        return { application: 'restart-required' }
      }
    })
  })
  const status = await engine.prepare()
  assert.deepEqual(enabled, [['@deepseek-ai/dsh-experimental-voice-input-bundle', true]])
  assert.equal(status.restartRequired, true)
  assert.match(status.reason, /重启/)
})

test('LocalSpeechEngine prepare triggers provider preparation and maps provider errors', async () => {
  const { service, calls } = fakeService({ transcribe: async () => { throw Object.assign(new Error('too slow'), { code: 'timeout' }) } })
  const engine = new LocalSpeechEngine({ getService: () => service })
  const status = await engine.prepare()
  assert.deepEqual(calls.prepare, ['sensevoice-local'])
  assert.equal(status.ready, true)
  await assert.rejects(() => engine.transcribe(tone(100)), (error) => error instanceof LocalSpeechError && error.code === 'timeout' && /超时/.test(error.message))
})
