/**
 * Local (on-device) speech recognition support for Lingxi Notes.
 *
 * Uses the host's optional `speechToText` service (provided by BISHENG's
 * "语音输入" bundle, e.g. the `sensevoice-local` SenseVoiceSmall provider) so
 * recordings can be transcribed without any remote FunASR WebSocket.
 *
 * The module also owns the PCM analysis helpers shared by the ASR manager:
 * canonical WAV packaging, RMS/audibility checks (skip silence) and a
 * lightweight energy-based voice-activity segmenter (split speech into
 * utterances and drop silent stretches).
 */

export const BYTES_PER_MS = 32 // 16 kHz mono s16le: 16 samples/ms * 2 bytes
export const LOCAL_PROVIDER_ID = 'sensevoice-local'
export const VOICE_INPUT_BUNDLE = '@deepseek-ai/dsh-experimental-voice-input-bundle'

const WAV_HEADER_BYTES = 44
const RECORDABLE_PHASES = new Set(['ready', 'standby', 'waking'])
const BUSY_PHASES = new Set(['checking', 'downloading', 'loading', 'waking', 'cancelling'])

/** Error with a localized message and a stable failure code. */
export class LocalSpeechError extends Error {
  constructor(message, code = '') {
    super(message || '本地离线转写失败。')
    this.name = 'LocalSpeechError'
    this.code = code || 'service-error'
  }
}

/** Package raw 16 kHz mono PCM16 little-endian bytes into a canonical WAV file. */
export function pcm16ToWav(pcm) {
  const raw = pcm && pcm.length ? pcm : Buffer.alloc(0)
  const data = raw.length % 2 ? raw.subarray(0, raw.length - 1) : raw
  const header = Buffer.alloc(WAV_HEADER_BYTES)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(16000, 24)
  header.writeUInt32LE(32000, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

/** Root-mean-square amplitude of raw PCM16 samples, normalized to 0..1. */
export function pcmRms(pcm) {
  if (!pcm || pcm.length < 2) return 0
  const samples = Math.floor(pcm.length / 2)
  let sum = 0
  for (let i = 0; i < samples; i++) {
    const value = pcm.readInt16LE(i * 2) / 32768
    sum += value * value
  }
  return Math.sqrt(sum / samples)
}

/** True when the buffer contains some audible signal (default threshold ≈ -60 dBFS). */
export function pcmAudible(pcm, threshold = 0.001) {
  return pcmRms(pcm) >= threshold
}

const SEGMENTER_DEFAULTS = {
  sampleRate: 16000,
  frameMs: 30,
  speechThreshold: 0.004,
  silenceThreshold: 0.002,
  minSpeechMs: 200,
  minSilenceMs: 420,
  onsetPaddingMs: 240,
  maxSegmentMs: 12000
}

/**
 * Energy-based voice activity segmenter.
 *
 * Feed it 16 kHz mono PCM16 chunks; it returns speech segments as readable
 * utterance ranges. Pure silence is dropped, speech onsets keep a short
 * pre-roll so word beginnings are not clipped, and long speech is cut at
 * `maxSegmentMs` so one segment never exceeds the local model input limit.
 */
export class SpeechSegmenter {
  constructor(options = {}) {
    const cfg = { ...SEGMENTER_DEFAULTS, ...(options || {}) }
    this.sampleRate = Math.max(8000, Number(cfg.sampleRate) || 16000)
    this.frameMs = Math.max(10, Number(cfg.frameMs) || 30)
    this.frameBytes = Math.max(2, Math.round((this.sampleRate * 2 * this.frameMs) / 1000))
    this.speechThreshold = Math.max(0, Number(cfg.speechThreshold) || 0)
    this.silenceThreshold = Math.min(this.speechThreshold, Math.max(0, Number(cfg.silenceThreshold) || 0))
    this.minSpeechMs = Math.max(0, Number(cfg.minSpeechMs) || 0)
    this.minSilenceMs = Math.max(0, Number(cfg.minSilenceMs) || 0)
    this.maxSegmentMs = Math.max(this.frameMs, Number(cfg.maxSegmentMs) || 12000)
    this.prerollFrames = Math.max(0, Math.ceil((Number(cfg.onsetPaddingMs) || 0) / this.frameMs))
    this.reset()
  }

  reset() {
    this.remainder = Buffer.alloc(0)
    this.preroll = []
    this.frames = []
    this.state = 'silence'
    this.streamMs = 0
    this.speechFrames = 0
    this.trailingSilence = 0
    this.lastSpeechIndex = -1
    this.emittedSegments = 0
    this.speechMs = 0
    this.skippedMs = 0
  }

  /** Feed PCM bytes and return any completed speech segments. */
  push(chunk) {
    if (!chunk || !chunk.length) return []
    const merged = this.remainder.length ? Buffer.concat([this.remainder, chunk]) : chunk
    const out = []
    let offset = 0
    while (merged.length - offset >= this.frameBytes) {
      const frame = merged.subarray(offset, offset + this.frameBytes)
      offset += this.frameBytes
      this.consumeFrame(frame, out)
    }
    this.remainder = offset < merged.length ? Buffer.from(merged.subarray(offset)) : Buffer.alloc(0)
    return out
  }

  consumeFrame(frame, out) {
    const startMs = this.streamMs
    const rms = pcmRms(frame)
    this.streamMs += this.frameMs
    const speech = rms >= (this.state === 'speech' ? this.silenceThreshold : this.speechThreshold)
    const copy = Buffer.from(frame)
    if (this.state === 'silence') {
      if (!speech) {
        this.preroll.push({ buffer: copy, startMs })
        if (this.preroll.length > this.prerollFrames) {
          this.preroll.shift()
          this.skippedMs += this.frameMs
        }
        return
      }
      this.state = 'speech'
      this.frames = [...this.preroll, { buffer: copy, startMs }]
      this.preroll = []
      this.speechFrames = 1
      this.trailingSilence = 0
      this.lastSpeechIndex = this.frames.length - 1
      this.maybeEmitMax(out)
      return
    }
    this.frames.push({ buffer: copy, startMs })
    if (speech) {
      this.speechFrames += 1
      this.trailingSilence = 0
      this.lastSpeechIndex = this.frames.length - 1
    } else {
      this.trailingSilence += 1
    }
    if (this.minSilenceMs > 0 && this.trailingSilence * this.frameMs >= this.minSilenceMs) {
      this.finishSegment(out)
      return
    }
    this.maybeEmitMax(out)
  }

  maybeEmitMax(out) {
    if (this.frames.length * this.frameMs < this.maxSegmentMs) return
    const frames = this.frames
    this.emit(frames, out)
    this.state = 'silence'
    this.frames = []
    this.preroll = []
    this.speechFrames = 0
    this.trailingSilence = 0
    this.lastSpeechIndex = -1
  }

  finishSegment(out) {
    const frames = this.frames
    const last = this.lastSpeechIndex
    const keep = last >= 0 ? frames.slice(0, last + 1) : []
    const trailing = last >= 0 ? frames.slice(last + 1) : frames
    this.emit(keep, out)
    this.state = 'silence'
    this.frames = []
    this.speechFrames = 0
    this.trailingSilence = 0
    this.lastSpeechIndex = -1
    this.preroll = this.prerollFrames > 0 ? trailing.slice(-this.prerollFrames) : []
  }

  emit(frames, out) {
    if (!frames.length) return
    if (this.minSpeechMs > 0 && this.speechFrames * this.frameMs < this.minSpeechMs) {
      this.skippedMs += frames.length * this.frameMs
      return
    }
    const pcm = Buffer.concat(frames.map((frame) => frame.buffer))
    const startMs = frames[0].startMs
    const endMs = startMs + pcm.length / BYTES_PER_MS
    out.push({ pcm, startMs, endMs })
    this.emittedSegments += 1
    this.speechMs += pcm.length / BYTES_PER_MS
  }

  /** Flush the tail and return the last speech segment, if any. */
  flush() {
    const out = []
    if (this.remainder.length >= 2) {
      const tail = this.remainder
      this.remainder = Buffer.alloc(0)
      const rms = pcmRms(tail)
      const speech = rms >= (this.state === 'speech' ? this.silenceThreshold : this.speechThreshold)
      const item = { buffer: Buffer.from(tail), startMs: this.streamMs }
      if (this.state === 'speech') {
        this.frames.push(item)
        if (speech) {
          this.speechFrames += 1
          this.lastSpeechIndex = this.frames.length - 1
          this.trailingSilence = 0
        }
      } else if (speech) {
        this.state = 'speech'
        this.frames = [...this.preroll, item]
        this.preroll = []
        this.speechFrames = 1
        this.lastSpeechIndex = this.frames.length - 1
      }
      this.streamMs += tail.length / BYTES_PER_MS
    }
    if (this.state === 'speech' && this.frames.length) {
      const frames = this.lastSpeechIndex >= 0 ? this.frames.slice(0, this.lastSpeechIndex + 1) : this.frames
      this.emit(frames, out)
    }
    this.state = 'silence'
    this.frames = []
    this.preroll = []
    this.speechFrames = 0
    this.trailingSilence = 0
    this.lastSpeechIndex = -1
    return out
  }
}

const GATE_DEFAULTS = {
  prerollMs: 240,
  hangoverMs: 420,
  speechThreshold: 0.003,
  silenceThreshold: 0.0015
}

/**
 * Frame-level silence gate used when re-streaming recorded audio to a remote
 * ASR service: silent frames are dropped instead of being uploaded, while a
 * short pre-roll keeps the start of each utterance intact.
 *
 * Feed frames with `push(frame, fileOffset)` and send the frames returned by
 * `take()`; call `flush()` once the input ends to drain the last speech range.
 */
export class SilenceGate {
  constructor(options = {}) {
    const cfg = { ...GATE_DEFAULTS, ...(options || {}) }
    this.frameMs = Math.max(10, Number(cfg.frameMs) || 60)
    this.prerollFrames = Math.max(0, Math.ceil((Number(cfg.prerollMs) || 0) / this.frameMs))
    this.hangoverFrames = Math.max(1, Math.ceil((Number(cfg.hangoverMs) || 0) / this.frameMs))
    this.speechThreshold = Math.max(0, Number(cfg.speechThreshold) || 0)
    this.silenceThreshold = Math.min(this.speechThreshold, Math.max(0, Number(cfg.silenceThreshold) || 0))
    this.reset()
  }

  reset() {
    this.state = 'silence'
    this.preroll = []
    this.queue = []
    this.speechFrames = 0
    this.trailingSilence = 0
    this.skippedFrames = 0
    this.sentFrames = 0
  }

  push(frame, offset) {
    if (!frame || !frame.length) return
    const rms = pcmRms(frame)
    const speech = rms >= (this.state === 'speech' ? this.silenceThreshold : this.speechThreshold)
    if (this.state === 'silence') {
      if (!speech) {
        this.preroll.push({ buffer: frame, offset })
        if (this.preroll.length > this.prerollFrames) {
          this.preroll.shift()
          this.skippedFrames += 1
        }
        return
      }
      this.state = 'speech'
      for (const item of this.preroll) this.queue.push(item)
      this.preroll = []
      this.queue.push({ buffer: frame, offset })
      this.speechFrames = 1
      this.trailingSilence = 0
      return
    }
    this.queue.push({ buffer: frame, offset })
    if (speech) {
      this.speechFrames += 1
      this.trailingSilence = 0
    } else {
      this.trailingSilence += 1
    }
    if (this.trailingSilence >= this.hangoverFrames) {
      this.state = 'silence'
      this.speechFrames = 0
      this.trailingSilence = 0
    }
  }

  take() {
    if (!this.queue.length) return []
    const items = this.queue
    this.queue = []
    this.sentFrames += items.length
    return items
  }

  flush() {
    if (!this.queue.length) {
      this.state = 'silence'
      this.preroll = []
      return []
    }
    const items = this.queue
    this.queue = []
    this.state = 'silence'
    this.preroll = []
    this.sentFrames += items.length
    return items
  }
}

/**
 * Feeds VAD segments to a serial local transcription queue and keeps track of
 * the contiguous file offset that has been fully transcribed (for checkpointed
 * backfill).
 */
export class LocalSegmentTranscriber {
  constructor(options = {}) {
    const opts = options || {}
    this.transcribe = typeof opts.transcribe === 'function' ? opts.transcribe : async () => ''
    this.startOffset = Math.max(0, Math.round(Number(opts.startOffset) || 0))
    this.maxPending = Math.max(1, Math.round(Number(opts.maxPending) || 2))
    this.onText = typeof opts.onText === 'function' ? opts.onText : () => {}
    this.onAck = typeof opts.onAck === 'function' ? opts.onAck : () => {}
    this.onError = typeof opts.onError === 'function' ? opts.onError : () => {}
    this.onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {}
    const segmenterOptions = opts.vad === false
      ? {
          speechThreshold: 0,
          silenceThreshold: 0,
          minSpeechMs: 0,
          minSilenceMs: 0,
          onsetPaddingMs: 0,
          maxSegmentMs: opts.segmenterOptions?.maxSegmentMs || 20000
        }
      : (opts.segmenterOptions || {})
    this.segmenter = new SpeechSegmenter(segmenterOptions)
    this.chain = Promise.resolve()
    this.pending = 0
    this.failures = 0
    this.ackOffset = this.startOffset
    this.ackBlocked = false
    this.controller = new AbortController()
    this.cancelled = false
    this.text = ''
  }

  push(chunk) {
    if (this.cancelled || !chunk || !chunk.length) return
    for (const segment of this.segmenter.push(chunk)) this.enqueue(segment)
  }

  enqueue(segment) {
    if (this.cancelled) return
    const segmentStart = this.startOffset + Math.round(segment.startMs * BYTES_PER_MS)
    const segmentEnd = this.startOffset + Math.round(segment.endMs * BYTES_PER_MS)
    this.pending += 1
    this.chain = this.chain.then(async () => {
      try {
        if (this.cancelled) return
        const text = await this.transcribe(segment, this.controller.signal)
        if (this.cancelled) return
        const clean = typeof text === 'string' ? text.trim() : ''
        if (clean) {
          this.text = this.text ? `${this.text}\n${clean}` : clean
          this.onText(clean, segment)
        }
        if (!this.ackBlocked) {
          this.ackOffset = Math.max(this.ackOffset, segmentEnd)
          this.onAck(this.ackOffset)
        }
      } catch (error) {
        if (this.cancelled) return
        this.failures += 1
        if (!this.ackBlocked) this.ackBlocked = true
        this.onError(error, segment)
      } finally {
        this.pending -= 1
        this.onProgress(this)
      }
    })
  }

  /** Flush the tail segment and wait for every queued transcription. */
  async flush() {
    if (!this.cancelled) {
      for (const segment of this.segmenter.flush()) this.enqueue(segment)
    }
    await this.chain
    return this.text
  }

  cancel() {
    if (this.cancelled) return
    this.cancelled = true
    try { this.controller.abort() } catch {}
  }
}

function providerPhase(provider) {
  return provider?.preparation?.phase || 'ready'
}

function providerMessage(provider) {
  return provider?.preparation?.message || ''
}

/** Host-local provider adapter with status, preparation and WAV transcription. */
export class LocalSpeechEngine {
  constructor(options = {}) {
    const opts = options || {}
    this.getService = typeof opts.getService === 'function' ? opts.getService : () => undefined
    this.getPluginManager = typeof opts.getPluginManager === 'function' ? opts.getPluginManager : () => undefined
    this.providerId = typeof opts.providerId === 'string' && opts.providerId ? opts.providerId : LOCAL_PROVIDER_ID
    this.logger = opts.logger || null
  }

  service() {
    try {
      const service = this.getService()
      if (!service || typeof service.transcribe !== 'function' || typeof service.resolve !== 'function') return null
      if (typeof service.snapshot !== 'function' && typeof service.listProviders !== 'function') return null
      return service
    } catch {
      return null
    }
  }

  providers() {
    const service = this.service()
    if (!service) return []
    try {
      const snapshot = typeof service.snapshot === 'function' ? service.snapshot() : null
      const rows = Array.isArray(snapshot?.providers) ? snapshot.providers : []
      if (rows.length) return rows.filter((item) => item && typeof item.id === 'string')
      const list = typeof service.listProviders === 'function' ? service.listProviders() : []
      return Array.isArray(list) ? list.filter((item) => item && typeof item.id === 'string') : []
    } catch {
      return []
    }
  }

  pickProvider() {
    const rows = this.providers()
    const hostLocal = rows.filter((item) => item.location === 'host-local')
    return hostLocal.find((item) => item.id === this.providerId) || hostLocal[0] || null
  }

  /** Read-only status for settings UI and recording decisions. */
  snapshot() {
    const service = this.service()
    if (!service) {
      return {
        available: false,
        ready: false,
        serviceAvailable: false,
        providerId: this.providerId,
        label: '本地离线转写',
        model: '',
        phase: 'unavailable',
        busy: false,
        reason: '当前 BISHENG 未提供本地语音转写服务，请先在插件管理中启用“语音输入”。',
        providers: []
      }
    }
    const rows = this.providers().map((item) => ({
      id: item.id,
      name: item.name || item.id,
      location: item.location || '',
      languages: Array.isArray(item.languages) ? item.languages : [],
      phase: providerPhase(item),
      message: providerMessage(item)
    }))
    const chosen = this.pickProvider()
    if (!chosen) {
      return {
        available: false,
        ready: false,
        serviceAvailable: true,
        providerId: this.providerId,
        label: '本地离线转写',
        model: '',
        phase: 'unavailable',
        busy: false,
        reason: '没有找到可用的本地语音模型，请启用“语音输入”插件中的本地模型。',
        providers: rows
      }
    }
    const phase = providerPhase(chosen)
    const ready = RECORDABLE_PHASES.has(phase)
    const busy = BUSY_PHASES.has(phase)
    let reason = ''
    if (!ready) {
      if (phase === 'unprepared') reason = '本地语音模型尚未准备，请点击“准备本地模型”下载并加载（SenseVoiceSmall 约 230 MB）。'
      else if (phase === 'downloading') reason = '正在下载本地语音模型…'
      else if (phase === 'failed') reason = providerMessage(chosen) || '本地语音模型准备失败，请重试。'
      else if (phase === 'cancelled') reason = '本地语音模型准备已取消，可重新准备。'
      else if (phase === 'checking' || phase === 'loading' || phase === 'waking') reason = '正在准备本地语音模型…'
      else reason = '本地语音模型尚未就绪。'
    }
    return {
      available: true,
      ready,
      serviceAvailable: true,
      providerId: chosen.id,
      label: chosen.name || chosen.id,
      model: chosen.name || '',
      phase,
      busy,
      reason,
      providers: rows
    }
  }

  /**
   * Start (or join) preparation of the local model. When the voice-input
   * bundle is disabled this first asks the plugin manager to enable it.
   */
  async prepare() {
    let service = this.service()
    if (!service || !this.pickProvider()) {
      const manager = this.getPluginManager()
      if (manager && typeof manager.setBundleEnabled === 'function') {
        try {
          const result = await manager.setBundleEnabled(VOICE_INPUT_BUNDLE, true)
          if (result?.application === 'restart-required') {
            return {
              ...this.snapshot(),
              restartRequired: true,
              reason: '已启用“语音输入”插件，请重启 BISHENG 后再准备本地语音模型。'
            }
          }
          if (result?.application && result.application !== 'applied') {
            throw new LocalSpeechError(result.message || '无法启用“语音输入”插件。')
          }
        } catch (error) {
          if (error instanceof LocalSpeechError) throw error
          // The status reported below explains a still-missing service/provider.
        }
      }
    }
    service = this.service()
    if (!service) {
      throw new LocalSpeechError('当前 BISHENG 未提供本地语音转写服务，请先在插件管理中启用“语音输入”。', 'service-unavailable')
    }
    const chosen = this.pickProvider()
    if (!chosen) {
      throw new LocalSpeechError('没有找到可用的本地语音模型，请启用“语音输入”插件中的本地模型。', 'service-unavailable')
    }
    if (typeof service.prepare === 'function') service.prepare(chosen.id)
    return this.snapshot()
  }

  pickLanguage(provider, requested) {
    const languages = Array.isArray(provider?.languages) ? provider.languages : []
    const wanted = String(requested || '').trim()
    if (wanted && languages.includes(wanted)) return wanted
    const short = wanted.toLowerCase().split(/[-_]/)[0]
    if (short && languages.includes(short)) return short
    return 'auto'
  }

  mapError(error, callerSignal) {
    if (callerSignal?.aborted) return new LocalSpeechError('本地离线转写已取消。', 'cancelled')
    const code = typeof error?.code === 'string' ? error.code : ''
    const messages = {
      'sign-in-required': '本地语音转写需要先登录或配置 DeepSeek 账号。',
      'api-key-invalid': '本地语音转写凭据无效，请检查账号配置。',
      'rate-limited': '本地语音转写请求过于频繁，请稍后重试。',
      'quota-exceeded': '本地语音转写额度不足。',
      'service-unavailable': '本地语音转写暂时不可用。',
      'invalid-audio': '这段音频无法在本地转写（格式或时长无效）。',
      timeout: '本地离线转写超时，请稍后重试。',
      'service-error': '本地离线转写出错，请稍后重试。'
    }
    if (messages[code]) return new LocalSpeechError(messages[code], code)
    if (error?.name === 'TimeoutError') return new LocalSpeechError('本地离线转写超时，请稍后重试。', 'timeout')
    if (error?.name === 'AbortError') return new LocalSpeechError('本地离线转写已取消。', 'cancelled')
    return new LocalSpeechError(error?.message || '本地离线转写失败。', code || 'service-error')
  }

  /**
   * Transcribe one PCM16 chunk with the local provider.
   * @param {Buffer} pcm raw 16 kHz mono PCM16 little-endian audio.
   */
  async transcribe(pcm, options = {}) {
    const service = this.service()
    if (!service) throw new LocalSpeechError('本地离线转写服务不可用，请在插件管理中启用“语音输入”。', 'service-unavailable')
    const chosen = this.pickProvider()
    if (!chosen) throw new LocalSpeechError('没有找到可用的本地语音模型。', 'service-unavailable')
    const status = this.snapshot()
    if (!status.ready) throw new LocalSpeechError(status.reason || '本地语音模型尚未准备好。', 'service-unavailable')
    if (!pcm || !pcm.length) return { text: '', audioSeconds: 0, inferenceSeconds: 0 }
    const wav = pcm16ToWav(pcm)
    const language = this.pickLanguage(chosen, options.language)
    const timeoutMs = Number.isFinite(options.timeoutMs) ? Math.max(1000, options.timeoutMs) : 120000
    let spec
    try {
      spec = service.resolve({ audio: wav, providerId: chosen.id, language })
    } catch (error) {
      throw new LocalSpeechError(`本地语音模型暂时不可用：${error?.message || error}`, 'service-unavailable')
    }
    const timeoutSignal = AbortSignal.timeout(timeoutMs)
    const signal = options.signal && typeof AbortSignal.any === 'function'
      ? AbortSignal.any([options.signal, timeoutSignal])
      : (options.signal || timeoutSignal)
    try {
      const result = await service.transcribe(spec, signal)
      return {
        text: typeof result?.text === 'string' ? result.text : '',
        audioSeconds: Number(result?.audioSeconds) || 0,
        inferenceSeconds: Number(result?.inferenceSeconds) || 0,
        language
      }
    } catch (error) {
      throw this.mapError(error, options.signal)
    }
  }
}
