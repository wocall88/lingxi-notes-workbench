import fs from 'node:fs'
import WebSocket from 'ws'

const NANO_FRAME_BYTES = 3200 // 100 ms @ 16 kHz mono s16le
const TWO_PASS_FRAME_BYTES = 1920 // 60 ms @ 16 kHz mono s16le
const BYTES_PER_MS = 32 // 16 samples/ms * 2 bytes
const RETRY_DELAY_MS = 4000
const MAX_2PASS_RETRIES = 15
const FINALIZE_TIMEOUT_MS = 20000
const STOP_CONNECT_TIMEOUT_MS = 15000
// Catch-up budget: after a reconnect, drain buffered audio in batches instead of
// one frame per timer tick, otherwise a long recording can never catch up.
const MAX_PUMP_FRAMES_PER_TICK = 60
const MAX_WS_BUFFERED_BYTES = 8 * 1024 * 1024

const PUNCTUATION = /[。，、；：？！,.;:?!]/

export function cleanText(raw) {
  if (typeof raw !== 'string') return ''
  return raw
    .replace(/<\|[^|]*\|>/g, '')
    .replace(/[。，、；：？！,.;:?!](?=\s*[。，、；：？！,.;:?!])/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function nanoSentences(message) {
  if (Array.isArray(message)) return message
  if (!message || typeof message !== 'object') return []
  const raw = message.sentences
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === 'object') return Object.values(raw)
  return []
}

function numeric(value) {
  if (value === null || value === undefined || value === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

export function parseNanoItem(item) {
  if (typeof item === 'string') {
    const text = cleanText(item)
    return text ? { text } : null
  }
  if (!item || typeof item !== 'object') return null
  const text = cleanText(typeof item.text === 'string' ? item.text : (typeof item.transcript === 'string' ? item.transcript : ''))
  if (!text) return null
  const start = numeric(item.start ?? item.start_ms ?? item.timestamp_ms)
  const end = numeric(item.end ?? item.end_ms)
  const spkRaw = item.spk ?? item.spk_id ?? item.speaker
  let spk
  if (spkRaw !== null && spkRaw !== undefined && spkRaw !== '') {
    const n = Number(spkRaw)
    spk = Number.isFinite(n) ? n : String(spkRaw)
  }
  const result = { text }
  if (start !== undefined) result.start = start
  if (end !== undefined) result.end = end
  if (spk !== undefined) result.spk = spk
  return result
}

const TWO_PASS_SENTENCE_END = /[。！？!?]/
const TWO_PASS_LEADING_PUNCT = /^[。，、；：？！,.;:?!]+/
const TWO_PASS_CLAUSE_SPLIT = /[^，,；;、]+[，,；;、]?/g
const TWO_PASS_LINE_SOFT_LIMIT = 36
const TWO_PASS_LINE_PACK_LIMIT = 32

/** Split one 2pass text range into readable lines at sentence ends, wrapping long clauses. */
function packTwoPassSentence(text) {
  const flat = String(text || '').replace(/\s+/g, ' ').trim()
  if (!flat) return []
  const sentences = []
  let start = 0
  for (let i = 0; i < flat.length; i++) {
    if (TWO_PASS_SENTENCE_END.test(flat[i])) {
      const sentence = flat.slice(start, i + 1).trim()
      if (sentence) sentences.push(sentence)
      start = i + 1
    }
  }
  const tail = flat.slice(start).trim()
  if (tail) sentences.push(tail)
  const lines = []
  const pushLine = (line) => {
    const trimmed = String(line || '').trim()
    if (!trimmed) return
    if (/^[。，、；：？！,.;:?!]+$/.test(trimmed)) return
    lines.push(trimmed)
  }
  for (const sentence of sentences) {
    if (sentence.length <= TWO_PASS_LINE_SOFT_LIMIT) {
      pushLine(sentence)
      continue
    }
    const clauses = sentence.match(TWO_PASS_CLAUSE_SPLIT) || [sentence]
    let current = ''
    for (const rawClause of clauses) {
      const clause = rawClause.trim()
      if (!clause) continue
      if (current && (current + clause).length > TWO_PASS_LINE_PACK_LIMIT) {
        pushLine(current)
        current = clause
      } else {
        current += clause
      }
    }
    pushLine(current)
  }
  return lines
}

function normalizeTwoPassLines(text) {
  const lines = []
  for (const rawLine of String(text || '').split('\n')) {
    const line = rawLine.replace(/\s+/g, ' ').trim()
    if (!line) continue
    lines.push(...packTwoPassSentence(line))
  }
  return lines
}

/** Reformat a saved 2pass transcript into readable lines (used for older single-line data). */
export function formatTwoPassTranscript(raw) {
  return normalizeTwoPassLines(raw).join('\n')
}

/**
 * Append formatted lines from a new range. A leading comma/period is kept at
 * the end of the previous line so no recognized punctuation is lost or left
 * dangling at the start of a line.
 */
function appendTwoPassLines(priorLines, lines) {
  const out = [...priorLines]
  const tail = [...lines]
  if (!out.length) return tail
  if (!tail.length) return out
  const match = tail[0].match(TWO_PASS_LEADING_PUNCT)
  if (match) {
    out[out.length - 1] += match[0]
    const rest = tail[0].slice(match[0].length).trim()
    if (rest) tail[0] = rest
    else tail.shift()
  }
  return [...out, ...tail]
}

function appendTwoPassAddition(lines, addition, { continueLine = false } = {}) {
  const out = [...lines]
  let content = String(addition || '').replace(/\s+/g, ' ').trim()
  if (!content) return out
  const match = content.match(TWO_PASS_LEADING_PUNCT)
  if (match && out.length) {
    out[out.length - 1] += match[0]
    content = content.slice(match[0].length).trim()
    continueLine = false
  }
  if (!content) return out
  const parts = packTwoPassSentence(content)
  if (!out.length) return parts
  if (continueLine && !TWO_PASS_SENTENCE_END.test(out[out.length - 1].slice(-1))) {
    const first = parts.shift()
    if (first) out[out.length - 1] += first
  }
  return [...out, ...parts]
}

/** Join two 2pass transcript ranges, removing a repeated overlap and keeping line breaks. */
export function joinTwoPassTranscripts(prior, fresh) {
  const priorLines = normalizeTwoPassLines(prior)
  const freshLines = normalizeTwoPassLines(fresh)
  if (!freshLines.length) return priorLines.join('\n')
  if (!priorLines.length) return freshLines.join('\n')
  const flatPrior = priorLines.join('')
  const flatFresh = freshLines.join('')
  if (!flatFresh) return priorLines.join('\n')
  if (flatPrior.endsWith(flatFresh)) return priorLines.join('\n')
  let skip = 0
  if (flatFresh.startsWith(flatPrior)) skip = flatPrior.length
  else {
    const max = Math.min(flatPrior.length, flatFresh.length, 200)
    for (let len = max; len >= 4; len--) {
      if (flatPrior.endsWith(flatFresh.slice(0, len))) {
        skip = len
        break
      }
    }
  }
  if (skip >= flatFresh.length) return priorLines.join('\n')
  let idx = 0
  let offset = 0
  let remainder = skip
  while (idx < freshLines.length && remainder > 0) {
    const line = freshLines[idx]
    if (remainder >= line.length) {
      remainder -= line.length
      idx += 1
    } else {
      offset = remainder
      remainder = 0
    }
  }
  const out = [...priorLines]
  if (offset > 0) {
    const continuation = freshLines[idx].slice(offset).trim()
    if (continuation) {
      if (skip > 0 && !TWO_PASS_SENTENCE_END.test(out[out.length - 1].slice(-1))) {
        const parts = packTwoPassSentence(continuation)
        const first = parts.shift()
        if (first) out[out.length - 1] += first
        out.push(...parts)
      } else {
        const appended = appendTwoPassLines(out, packTwoPassSentence(continuation))
        out.length = 0
        out.push(...appended)
      }
    }
    out.push(...freshLines.slice(idx + 1))
    return out.join('\n')
  }
  return appendTwoPassLines(out, freshLines.slice(idx)).join('\n')
}

/** Merge one 2pass offline segment into the current committed transcript. */
export function mergeTwoPassOffline(committed, raw) {
  const text = cleanText(raw)
  if (!text) return committed
  const lines = normalizeTwoPassLines(committed)
  if (!lines.length) return packTwoPassSentence(text).join('\n')
  const flatCommitted = lines.join('')
  if (text === flatCommitted || flatCommitted.endsWith(text)) return lines.join('\n')
  if (text.startsWith(flatCommitted)) {
    const extra = text.slice(flatCommitted.length)
    return extra ? appendTwoPassAddition(lines, extra, { continueLine: true }).join('\n') : lines.join('\n')
  }
  const max = Math.min(flatCommitted.length, text.length, 200)
  for (let len = max; len >= 4; len--) {
    if (flatCommitted.endsWith(text.slice(0, len))) {
      const extra = text.slice(len)
      return extra ? appendTwoPassAddition(lines, extra, { continueLine: true }).join('\n') : lines.join('\n')
    }
  }
  return appendTwoPassAddition(lines, text).join('\n')
}

/** Join two text ranges while removing a short overlapping suffix/prefix. */
export function joinOverlap(a, b) {
  if (!a) return b || ''
  if (!b) return a
  if (a.endsWith(b)) return a
  if (b.startsWith(a)) return b
  const max = Math.min(a.length, b.length, 200)
  for (let len = max; len >= 2; len--) {
    if (a.endsWith(b.slice(0, len))) return a + b.slice(len)
  }
  return a + b
}

/** Join two nano-protocol transcript ranges without repeating boundary lines. */
export function joinNanoTranscripts(prior, fresh) {
  if (!prior) return fresh || ''
  if (!fresh) return prior
  const priorLines = prior.split('\n').map((line) => line.trim()).filter(Boolean)
  const freshLines = fresh.split('\n').map((line) => line.trim()).filter(Boolean)
  if (!priorLines.length) return freshLines.join('\n')
  if (!freshLines.length) return priorLines.join('\n')
  let skip = 0
  const max = Math.min(priorLines.length, freshLines.length, 20)
  for (let len = max; len >= 1; len--) {
    let match = true
    for (let i = 0; i < len; i++) {
      if (priorLines[priorLines.length - len + i] !== freshLines[i]) {
        match = false
        break
      }
    }
    if (match) {
      skip = len
      break
    }
  }
  return [...priorLines, ...freshLines.slice(skip)].join('\n')
}

export function buildAsrUrl(url, token) {
  const parsed = new URL(url)
  if (!/^wss?:$/.test(parsed.protocol)) throw new Error('语音识别地址必须以 wss:// 或 ws:// 开头。')
  if (typeof token === 'string' && token) parsed.searchParams.set('token', token)
  return parsed.toString()
}

function friendlyError(error) {
  const raw = error instanceof Error ? error.message : String(error || '')
  const lower = raw.toLowerCase()
  if (lower.includes('self-signed') || lower.includes('certificate') || lower.includes('cert_')) {
    return '语音识别服务证书校验失败。若服务使用自签名证书，可在设置中勾选“允许自签名证书”。'
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('unauthorized') || lower.includes('forbidden')) {
    return '语音识别服务拒绝了连接，请检查 token 是否正确。'
  }
  if (lower.includes('econnrefused') || lower.includes('etimedout') || lower.includes('enotfound') || lower.includes('socket hang up')) {
    return '连接语音识别服务失败，请检查地址和网络。'
  }
  return raw || '语音识别连接出错。'
}

function hotwordList(text) {
  return Array.from(new Set(
    String(text || '').split(/[\n,，、;；]+/).map((w) => w.trim()).filter(Boolean)
  )).slice(0, 100)
}

function speakerLabel(spk) {
  if (spk === undefined || spk === null) return ''
  return `发言人${typeof spk === 'number' ? spk + 1 : spk}：`
}

export class AsrManager {
  constructor(store, options = {}) {
    this.store = store
    this.retryDelayMs = Number.isFinite(options.retryDelayMs) ? Math.max(10, options.retryDelayMs) : RETRY_DELAY_MS
    this.finalizeTimeoutMs = Number.isFinite(options.finalizeTimeoutMs) ? Math.max(10, options.finalizeTimeoutMs) : FINALIZE_TIMEOUT_MS
    this.stopConnectTimeoutMs = Number.isFinite(options.stopConnectTimeoutMs) ? Math.max(10, options.stopConnectTimeoutMs) : STOP_CONNECT_TIMEOUT_MS
    this.sessions = new Map()
    this.persistTimers = new Map()
    this.disposed = false
  }

  // ---- public API -------------------------------------------------------

  async startRecording(input = {}) {
    await this.store.ensureReady()
    const settings = await this.store.getAsrSettings()
    const { recording } = await this.store.createRecording({
      title: input.title,
      noteId: input.noteId,
      protocol: settings.protocol
    })
    const session = this.buildSession(recording, settings, 'recording')
    this.sessions.set(session.id, session)
    // A live recording always takes priority over background transcription.
    await this.suspendTranscriptions(session.id)
    if (settings.url) this.connect(session)
    else session.status = 'recording-local'
    this.schedulePersist(session, 0)
    return this.snapshot(session)
  }

  async continueRecording(id) {
    await this.store.ensureReady()
    const running = this.sessions.get(id)
    if (running && !running.finalized && running.phase === 'recording') return this.snapshot(running)
    if (running && !running.finalized) await this.releaseTranscription(running)
    const recording = await this.store.getRecording(id)
    if (!recording) throw new Error('录音不存在。')
    let size = 0
    try {
      size = (await fs.promises.stat(this.store.pcmPath(id))).size
    } catch {}
    if (!size) throw new Error('这段录音没有音频文件（可能来自导入数据），无法继续录音，请开始新录音。')
    const settings = await this.store.getAsrSettings()
    const checkpoint = this.checkpointOf(recording, size)
    const session = this.buildSession(recording, settings, 'recording')
    session.bytesWritten = size
    session.sentOffset = checkpoint.offset
    session.ackOffset = checkpoint.offset
    session.streamStartOffset = checkpoint.offset
    session.lastOfflineSentOffset = checkpoint.offset
    session.connStartOffset = checkpoint.offset
    session.continuation = true
    session.priorTranscript = checkpoint.prior
    session.title = recording.title || ''
    session.needsTranscribe = Boolean(recording.needsTranscribe)
    session.status = settings.url ? 'connecting' : 'recording-local'
    this.sessions.set(id, session)
    await this.suspendTranscriptions(id)
    this.schedulePersist(session, 0)
    if (settings.url) this.connect(session)
    return this.snapshot(session)
  }

  async appendAudio(id, buffer, offset) {
    await this.store.ensureReady()
    const session = this.sessions.get(id)
    if (!session || session.finalized) throw new Error('录音会话不存在或已结束。')
    if (session.stopping) return this.snapshot(session)
    if (!buffer || !buffer.length) return this.snapshot(session)
    // Idempotent append: the client sends the byte offset it believes comes next.
    // A retried upload whose first response was lost is recognized as already
    // applied instead of appending the same audio twice.
    if (Number.isFinite(offset) && offset >= 0) {
      const target = session.bytesWritten
      if (offset > target) throw new Error('音频上传顺序不一致，请重试。')
      if (offset < target) {
        const end = offset + buffer.length
        if (end <= target) {
          return { ok: true, duplicate: true, bytesWritten: target, durationMs: Math.round(target / BYTES_PER_MS) }
        }
        buffer = buffer.subarray(target - offset)
      }
    }
    fs.appendFileSync(session.pcmPath, buffer)
    session.bytesWritten += buffer.length
    this.schedulePersist(session, 1200)
    return { ok: true, duplicate: false, bytesWritten: session.bytesWritten, durationMs: Math.round(session.bytesWritten / BYTES_PER_MS) }
  }

  async stop(id) {
    await this.store.ensureReady()
    const session = this.sessions.get(id)
    if (!session) return this.getState(id)
    if (session.finalized) return this.getState(id)
    if (session.stopping) return this.snapshot(session)

    session.stopping = true
    this.padToFrame(session)
    session.status = session.phase === 'recording' ? 'finalizing' : 'transcribing'
    this.schedulePersist(session, 0)

    if (!session.settings.url) {
      await this.finalizeIncomplete(session, '未配置语音识别服务，录音已保存在本机，可稍后补转写。')
      return this.getState(id)
    }
    if (!session.ws || session.ws.readyState !== WebSocket.OPEN) {
      if (session.stopConnectTimer) clearTimeout(session.stopConnectTimer)
      session.stopConnectTimer = setTimeout(() => {
        if (!session.finalized) {
          void this.finalizeIncomplete(session, '语音识别暂时连接不上，录音已保存在本机，可稍后补转写。')
        }
      }, this.stopConnectTimeoutMs)
    }
    return this.snapshot(session)
  }

  async transcribe(id) {
    await this.store.ensureReady()
    const existing = this.sessions.get(id)
    if (existing && !existing.finalized) return this.snapshot(existing)
    const recording = await this.store.getRecording(id)
    if (!recording) throw new Error('录音不存在。')
    const settings = await this.store.getAsrSettings()
    if (!settings.url) throw new Error('请先在设置中填写语音识别地址。')
    let size = 0
    try {
      const stat = await fs.promises.stat(this.store.pcmPath(id))
      size = stat.size
    } catch {
      throw new Error('这段录音没有音频文件（可能来自导入数据），无法补转写。')
    }
    if (size <= 0) throw new Error('这段录音没有音频内容，无法补转写。')

    const checkpoint = this.checkpointOf(recording, size)
    if (checkpoint.offset >= size && checkpoint.prior) {
      // Everything already has recognized text; nothing left to send.
      await this.store.updateRecording(id, {
        status: 'done',
        needsTranscribe: false,
        error: '',
        partial: '',
        transcribeOffset: size
      })
      return this.getState(id)
    }

    const session = this.buildSession(recording, settings, 'transcribing')
    session.bytesWritten = size
    session.sentOffset = checkpoint.offset
    session.ackOffset = checkpoint.offset
    session.streamStartOffset = checkpoint.offset
    session.lastOfflineSentOffset = checkpoint.offset
    session.connStartOffset = checkpoint.offset
    session.priorTranscript = checkpoint.prior
    session.previousTranscript = recording.transcript || ''
    session.status = 'transcribing'
    session.needsTranscribe = true
    this.sessions.set(id, session)
    this.schedulePersist(session, 0)
    if (this.hasActiveRecording(id)) {
      // Background transcription must not compete with the live recording.
      await this.suspendSession(session)
      session.error = ''
      return this.snapshot(session)
    }
    this.connect(session)
    return this.snapshot(session)
  }

  async getState(id) {
    await this.store.ensureReady()
    const session = this.sessions.get(id)
    if (session) return this.snapshot(session)
    const rec = await this.store.getRecording(id)
    if (!rec) throw new Error('录音不存在。')
    return {
      id: rec.id,
      phase: 'idle',
      status: rec.status,
      transcript: rec.transcript || '',
      partial: '',
      durationMs: rec.durationMs || 0,
      pendingSeconds: 0,
      needsTranscribe: Boolean(rec.needsTranscribe),
      error: rec.error || '',
      ended: true,
      protocol: rec.protocol,
      hasAudio: Boolean(rec.hasAudio),
      bytesWritten: Math.round((rec.durationMs || 0) * BYTES_PER_MS),
      transcribeOffset: Number(rec.transcribeOffset) || 0
    }
  }

  async deleteRecording(id) {
    await this.store.ensureReady()
    const session = this.sessions.get(id)
    if (session) {
      session.finalized = true
      this.clearSession(session)
      this.sessions.delete(id)
    }
    return this.store.deleteRecording(id)
  }

  dispose() {
    this.disposed = true
    for (const session of this.sessions.values()) {
      session.finalized = true
      this.clearSession(session)
      try { session.ws?.terminate() } catch {}
    }
    this.sessions.clear()
    for (const timer of this.persistTimers.values()) clearTimeout(timer)
    this.persistTimers.clear()
  }

  // ---- session helpers --------------------------------------------------

  buildSession(recording, settings, phase) {
    return {
      id: recording.id,
      protocol: settings.protocol === '2pass' ? '2pass' : 'nano',
      settings: { ...settings },
      phase,
      pcmPath: this.store.pcmPath(recording.id),
      bytesWritten: 0,
      sentOffset: 0,
      ackOffset: 0,
      lastOfflineSentOffset: 0,
      baseText: '',
      committed: '',
      online: '',
      priorTranscript: '',
      streamStartOffset: 0,
      continuation: false,
      connStartOffset: 0,
      connSentenceStart: 0,
      nanoSentences: [],
      nanoKeys: new Set(),
      partial: '',
      previousTranscript: '',
      status: 'connecting',
      stopping: false,
      finishedSent: false,
      finalized: false,
      suspended: false,
      needsTranscribe: false,
      error: '',
      ws: null,
      connecting: false,
      retryCount: 0,
      retryTimer: null,
      pumpTimer: null,
      finalWaitTimer: null,
      stopConnectTimer: null
    }
  }

  snapshot(session) {
    return {
      id: session.id,
      phase: session.phase,
      status: session.status,
      transcript: this.currentTranscript(session),
      partial: session.partial || '',
      durationMs: Math.round(session.bytesWritten / BYTES_PER_MS),
      pendingSeconds: Math.max(0, Math.round((session.bytesWritten - session.sentOffset) / BYTES_PER_MS / 100) / 10),
      needsTranscribe: Boolean(session.needsTranscribe),
      error: session.error || '',
      ended: Boolean(session.finalized),
      protocol: session.protocol,
      hasAudio: session.bytesWritten > 0,
      bytesWritten: session.bytesWritten,
      transcribeOffset: Math.min(session.bytesWritten, Math.max(0, Math.round(session.ackOffset || 0)))
    }
  }

  freshTranscript(session) {
    if (session.protocol === 'nano') {
      return session.nanoSentences
        .map((seg) => `${speakerLabel(seg.spk)}${seg.text}`)
        .join('\n')
        .trim()
    }
    return joinTwoPassTranscripts(session.baseText, session.committed).trim()
  }

  finalTranscript(session) {
    const fresh = this.freshTranscript(session)
    if (!fresh) return session.priorTranscript || ''
    if (!session.priorTranscript) return fresh
    return session.protocol === 'nano'
      ? joinNanoTranscripts(session.priorTranscript, fresh)
      : joinTwoPassTranscripts(session.priorTranscript, fresh)
  }

  currentTranscript(session) {
    const fresh = this.finalTranscript(session)
    if (fresh) return fresh
    if (session.phase === 'transcribing' && session.previousTranscript) return session.previousTranscript
    return ''
  }

  padToFrame(session) {
    const frameBytes = session.protocol === 'nano' ? NANO_FRAME_BYTES : TWO_PASS_FRAME_BYTES
    const remainder = session.bytesWritten % frameBytes
    if (!remainder) return
    const pad = frameBytes - remainder
    try {
      fs.appendFileSync(session.pcmPath, Buffer.alloc(pad))
      session.bytesWritten += pad
    } catch {}
  }

  checkpointOf(recording, size) {
    const text = typeof recording.transcript === 'string' ? recording.transcript : ''
    const stored = Number(recording.transcribeOffset)
    const valid = Number.isFinite(stored) && stored > 0 && stored <= size
    if (recording.needsTranscribe) {
      // Interrupted recognition: only resume when we both have text and a
      // checkpoint that ends inside this audio file.
      if (text && valid) return { offset: stored, prior: text }
      return { offset: 0, prior: '' }
    }
    // Normally finished recording: the existing transcript covers all audio.
    if (valid) return { offset: stored, prior: text }
    return { offset: size, prior: text }
  }

  hasActiveRecording(exceptId = '') {
    for (const session of this.sessions.values()) {
      if (session.id === exceptId || session.finalized) continue
      if (session.phase === 'recording') return true
    }
    return false
  }

  /** Roll the send cursor back to audio that the current connection acknowledged. */
  rollbackToAcknowledged(session) {
    if (session.protocol === 'nano') {
      let lastEnd
      for (let i = session.connSentenceStart; i < session.nanoSentences.length; i++) {
        const seg = session.nanoSentences[i]
        if (typeof seg.end === 'number' && (lastEnd === undefined || seg.end > lastEnd)) lastEnd = seg.end
      }
      const boundary = lastEnd === undefined
        ? session.connStartOffset
        : Math.floor(lastEnd * BYTES_PER_MS / 2) * 2
      const target = Math.max(session.connStartOffset, Math.min(session.sentOffset, boundary))
      session.sentOffset = target
      session.ackOffset = Math.max(session.ackOffset, Math.min(session.bytesWritten, target))
    } else {
      session.baseText = joinTwoPassTranscripts(session.baseText, session.committed)
      session.committed = ''
      session.online = ''
      const lower = Math.max(session.streamStartOffset, session.connStartOffset)
      const target = Math.max(lower, Math.min(session.sentOffset, session.lastOfflineSentOffset))
      session.sentOffset = target
      session.ackOffset = Math.max(session.ackOffset, Math.min(session.bytesWritten, target))
    }
  }

  clearTimers(session) {
    for (const key of ['retryTimer', 'pumpTimer', 'finalWaitTimer', 'stopConnectTimer']) {
      if (session[key]) {
        clearTimeout(session[key])
        clearInterval(session[key])
        session[key] = null
      }
    }
  }

  async suspendTranscriptions(exceptId = '') {
    for (const session of [...this.sessions.values()]) {
      if (session.id === exceptId || session.finalized || session.phase !== 'transcribing') continue
      if (session.status === 'transcribe-paused') continue
      await this.suspendSession(session)
    }
  }

  async suspendSession(session) {
    if (session.finalized) return
    this.rollbackToAcknowledged(session)
    const ws = session.ws
    session.ws = null
    session.connecting = false
    session.finishedSent = false
    session.partial = ''
    session.suspended = true
    session.status = 'transcribe-paused'
    session.error = ''
    this.clearTimers(session)
    if (ws) { try { ws.terminate() } catch {} }
    await this.persistNow(session)
  }

  async releaseTranscription(session) {
    if (session.finalized) return
    this.rollbackToAcknowledged(session)
    const ws = session.ws
    session.ws = null
    session.connecting = false
    session.finishedSent = false
    session.partial = ''
    session.suspended = false
    session.status = 'recorded'
    session.needsTranscribe = true
    session.error = ''
    this.clearTimers(session)
    if (ws) { try { ws.terminate() } catch {} }
    await this.persistNow(session)
    this.sessions.delete(session.id)
  }

  async resumeSuspendedTranscriptions() {
    if (this.disposed || this.hasActiveRecording()) return
    for (const session of this.sessions.values()) {
      if (session.finalized || session.phase !== 'transcribing' || !session.suspended) continue
      session.suspended = false
      session.status = 'transcribing'
      session.error = ''
      session.retryCount = 0
      session.finishedSent = false
      this.schedulePersist(session, 0)
      this.connect(session)
      return
    }
  }

  // ---- websocket connection --------------------------------------------

  connect(session) {
    if (this.disposed || session.finalized || session.suspended || session.connecting || session.ws) return
    if (!session.settings.url) return
    let url
    try {
      url = buildAsrUrl(session.settings.url, session.settings.token)
    } catch (error) {
      session.status = session.phase === 'recording' ? 'recording-local' : 'recorded'
      session.error = friendlyError(error)
      session.needsTranscribe = true
      this.schedulePersist(session, 0)
      return
    }
    let ws
    try {
      ws = new WebSocket(url, {
        rejectUnauthorized: !session.settings.tlsInsecure,
        handshakeTimeout: 8000
      })
    } catch (error) {
      session.connecting = false
      session.ws = null
      session.error = friendlyError(error)
      session.needsTranscribe = true
      session.status = session.phase === 'recording' ? 'recording-local' : 'recorded'
      this.schedulePersist(session, 0)
      this.scheduleReconnect(session)
      return
    }
    session.connecting = true
    session.ws = ws
    if (session.phase === 'recording' && !session.status.includes('reconnect') && !session.stopping) session.status = 'connecting'
    if (session.phase === 'transcribing' && !session.status.includes('reconnect')) session.status = 'transcribing'

    ws.on('open', () => {
      if (session.ws !== ws) return
      session.connecting = false
      session.error = ''
      session.retryCount = 0
      // Each WebSocket connection is a fresh ASR stream: its timestamps start
      // from zero at the first audio frame this connection will receive.
      session.connStartOffset = session.sentOffset
      session.connSentenceStart = session.nanoSentences.length
      if (session.stopConnectTimer) {
        clearTimeout(session.stopConnectTimer)
        session.stopConnectTimer = null
      }
      if (session.stopping) {
        session.status = session.phase === 'recording' ? 'finalizing' : 'transcribing'
      } else {
        session.status = session.phase === 'recording' ? 'live' : 'transcribing'
      }
      this.sendHandshake(session, ws)
      this.startPump(session)
      this.schedulePersist(session, 0)
    })
    ws.on('message', (data) => {
      if (session.ws !== ws || session.finalized) return
      this.handleMessage(session, data)
    })
    ws.on('error', (error) => {
      if (session.ws !== ws) return
      session.error = friendlyError(error)
      if (!session.stopping) {
        session.status = session.phase === 'recording' ? 'reconnecting' : 'transcribe-waiting'
      }
      this.schedulePersist(session, 0)
    })
    ws.on('close', () => {
      if (session.ws !== ws) return
      this.handleClose(session)
    })
  }

  sendHandshake(session, ws) {
    const cfg = session.settings
    const words = hotwordList(cfg.hotwords)
    if (session.protocol === 'nano') {
      const lines = [
        'START',
        `LANGUAGE:${cfg.language || 'zh'}`,
        `SPK_THRESHOLD:${cfg.spkThreshold}`,
        `MAX_SPEAKERS:${cfg.maxSpeakers}`,
        `PUNC:${cfg.punc ? 'true' : 'false'}`
      ]
      for (const word of words) lines.push(`HOTWORDS:${word}`)
      for (const line of lines) ws.send(line)
    } else {
      const hotwords = {}
      for (const word of words) hotwords[word] = 20
      ws.send(JSON.stringify({
        mode: '2pass',
        wav_name: `lingxi-${session.id}`,
        is_speaking: true,
        wav_format: 'pcm',
        audio_fs: 16000,
        chunk_size: [5, 10, 5],
        itn: true,
        hotwords: JSON.stringify(hotwords)
      }))
    }
  }

  startPump(session) {
    if (session.pumpTimer) clearInterval(session.pumpTimer)
    const frameMs = session.protocol === 'nano' ? 100 : 60
    session.pumpTimer = setInterval(() => this.pump(session), frameMs)
    this.pump(session)
  }

  pump(session) {
    const ws = session.ws
    if (!ws || ws.readyState !== WebSocket.OPEN || session.finalized) return
    if (session.finishedSent) return
    const frameBytes = session.protocol === 'nano' ? NANO_FRAME_BYTES : TWO_PASS_FRAME_BYTES
    // Send a batch when a backlog exists (after reconnect, pause or slow disk)
    // so the stream can catch up with real time; normally only one frame is ready.
    let budget = MAX_PUMP_FRAMES_PER_TICK
    let fd
    try {
      fd = fs.openSync(session.pcmPath, 'r')
      while (budget-- > 0 && session.sentOffset < session.bytesWritten) {
        if (ws.bufferedAmount > MAX_WS_BUFFERED_BYTES) break
        const remaining = session.bytesWritten - session.sentOffset
        const size = Math.min(frameBytes, remaining)
        // Live recording keeps the frame cadence and waits for a full frame;
        // finishing a transcription (or a stopped recording) may flush a tail.
        if (size < frameBytes && session.phase !== 'transcribing' && !session.stopping) break
        const buf = Buffer.allocUnsafe(size)
        const read = fs.readSync(fd, buf, 0, size, session.sentOffset)
        if (read < size) break
        ws.send(buf, { binary: true })
        session.sentOffset += size
      }
    } catch (error) {
      session.error = friendlyError(error)
      return
    } finally {
      if (fd !== undefined) {
        try { fs.closeSync(fd) } catch {}
      }
    }
    if (session.phase === 'transcribing' && !session.stopping && session.sentOffset >= session.bytesWritten) {
      // All audio of a background / resumed transcription has been sent:
      // finish the stream so the server can emit its final result.
      session.stopping = true
    }
    if (session.stopping && session.sentOffset >= session.bytesWritten) {
      this.sendFinish(session, ws)
    }
  }

  sendFinish(session, ws) {
    if (session.finishedSent || session.finalized) return
    session.finishedSent = true
    try {
      if (session.protocol === 'nano') ws.send('STOP')
      else ws.send(JSON.stringify({ is_speaking: false }))
    } catch (error) {
      session.error = friendlyError(error)
    }
    if (session.finalWaitTimer) clearTimeout(session.finalWaitTimer)
    // The 2pass runtime consumes audio at roughly real-time speed even when
    // buffered audio was uploaded in a burst (catch-up after reconnect or a
    // supplementary transcription). Give it enough time to emit its final
    // message instead of completing early with a truncated transcript.
    const acknowledged = Math.min(session.bytesWritten, Math.max(session.ackOffset || 0, session.connStartOffset || 0))
    const remainingMs = Math.max(0, session.bytesWritten - acknowledged) / BYTES_PER_MS
    const waitMs = this.finalizeTimeoutMs + Math.ceil(remainingMs)
    session.finalWaitTimer = setTimeout(() => {
      if (!session.finalized) void this.finalizeOnTimeout(session)
    }, waitMs)
  }

  handleMessage(session, data) {
    let message
    try {
      message = JSON.parse(typeof data === 'string' ? data : data.toString('utf8'))
    } catch {
      return
    }
    if (session.protocol === 'nano') {
      const list = nanoSentences(message)
      let changed = false
      const baseMs = session.connStartOffset / BYTES_PER_MS
      for (const raw of list) {
        if (session.nanoSentences.length >= 20000) break
        const item = parseNanoItem(raw)
        if (!item) continue
        // Nano timestamps are relative to the current WebSocket stream. Convert
        // them to the recording's absolute timeline so a reconnect starts a new
        // timebase and re-sent audio can still be deduplicated.
        if (typeof item.start === 'number') item.start = baseMs + item.start
        if (typeof item.end === 'number') {
          item.end = Math.max(typeof item.start === 'number' ? item.start : baseMs, baseMs + item.end)
        }
        const spkKey = item.spk === undefined ? '' : String(item.spk)
        const key = typeof item.start === 'number'
          ? `${Math.round(item.start)}|${spkKey}|${item.text}`
          : `|${spkKey}|${item.text}`
        if (session.nanoKeys.has(key)) continue
        if (typeof item.start === 'number') {
          let duplicate = false
          for (let i = session.nanoSentences.length - 1; i >= 0; i--) {
            const seg = session.nanoSentences[i]
            if (typeof seg.start !== 'number') continue
            if (item.start - seg.start > 1000) break
            if (seg.text === item.text && String(seg.spk ?? '') === spkKey && Math.abs(seg.start - item.start) <= 300) {
              duplicate = true
              break
            }
          }
          if (duplicate) continue
        }
        session.nanoKeys.add(key)
        session.nanoSentences.push(item)
        if (typeof item.end === 'number') {
          const ack = Math.floor(item.end * BYTES_PER_MS / 2) * 2
          session.ackOffset = Math.max(session.ackOffset, Math.min(session.bytesWritten, session.sentOffset, ack))
        }
        changed = true
      }
      if (message && typeof message === 'object' && !Array.isArray(message)) {
        if (typeof message.partial === 'string') {
          session.partial = cleanText(message.partial)
          changed = true
        }
        if (message.is_final === true) {
          session.partial = ''
          if (session.stopping) {
            void this.completeFinal(session)
            return
          }
        }
      }
      if (changed) this.schedulePersist(session, 700)
      return
    }

    if (!message || typeof message !== 'object') return
    if (message.mode === '2pass-online') {
      session.online = cleanText(typeof message.text === 'string' ? message.text : '')
      session.partial = session.online
      this.schedulePersist(session, 700)
      return
    }
    if (message.mode === '2pass-offline') {
      session.committed = mergeTwoPassOffline(session.committed, typeof message.text === 'string' ? message.text : '')
      session.online = ''
      session.partial = ''
      const endMs = numeric(message.end_time)
      if (endMs !== undefined && endMs >= 0) {
        // Real FunASR 2pass reports the time of the acknowledged audio slice
        // relative to the current connection. Use it as the resume checkpoint
        // instead of the send cursor, which may have raced far ahead in bursts.
        const absolute = session.connStartOffset + Math.floor(endMs * BYTES_PER_MS / 2) * 2
        const acknowledged = Math.max(session.connStartOffset, Math.min(session.sentOffset, session.bytesWritten, absolute))
        session.lastOfflineSentOffset = Math.max(session.lastOfflineSentOffset || 0, acknowledged)
        session.ackOffset = Math.max(session.ackOffset, acknowledged)
      } else {
        session.lastOfflineSentOffset = session.sentOffset
        session.ackOffset = Math.max(session.ackOffset, Math.min(session.bytesWritten, session.sentOffset))
      }
      this.schedulePersist(session, 700)
      if (session.stopping && (message.is_final === true || message.is_final === undefined)) {
        void this.completeFinal(session)
      }
      return
    }
    if (message.is_final === true) {
      // The real FunASR 2pass server ends the stream with a bare
      // { is_final: true, text: "" } message that has no "mode" field.
      const tail = cleanText(typeof message.text === 'string' ? message.text : '')
      if (tail) {
        session.committed = mergeTwoPassOffline(session.committed, tail)
        this.schedulePersist(session, 700)
      }
      if (session.stopping) void this.completeFinal(session)
    }
  }

  handleClose(session) {
    session.ws = null
    session.connecting = false
    if (session.pumpTimer) {
      clearInterval(session.pumpTimer)
      session.pumpTimer = null
    }
    if (session.finalWaitTimer) {
      clearTimeout(session.finalWaitTimer)
      session.finalWaitTimer = null
    }
    session.finishedSent = false
    if (session.finalized || this.disposed) return
    session.partial = ''

    // Only sentences from the current connection describe what this connection's
    // server actually acknowledged. Re-send from the end of that acknowledged
    // range and remember it as the durable resume checkpoint.
    this.rollbackToAcknowledged(session)

    if (session.stopping) {
      session.status = session.phase === 'recording' ? 'finalizing' : 'transcribing'
      if (!session.stopConnectTimer) {
        session.stopConnectTimer = setTimeout(() => {
          if (!session.finalized) {
            void this.finalizeIncomplete(session, '语音识别断开后未能恢复，录音已保存在本机，可稍后补转写。')
          }
        }, this.stopConnectTimeoutMs)
      }
    } else {
      session.status = session.phase === 'recording'
        ? (session.settings.url ? 'reconnecting' : 'recording-local')
        : 'transcribe-waiting'
    }
    this.schedulePersist(session, 300)
    this.scheduleReconnect(session)
  }

  scheduleReconnect(session) {
    if (this.disposed || session.finalized || session.suspended || session.ws || session.connecting || session.retryTimer) return
    if (!session.settings.url) return
    if (session.phase === 'transcribing' && session.retryCount >= MAX_2PASS_RETRIES) {
      void this.finalizeIncomplete(session, '语音识别连接失败，请检查地址、token 或证书设置后重试。')
      return
    }
    session.retryCount++
    session.retryTimer = setTimeout(() => {
      session.retryTimer = null
      if (!session.finalized) this.connect(session)
    }, this.retryDelayMs)
  }

  // ---- finalization & persistence --------------------------------------

  async finalizeOnTimeout(session) {
    if (session.phase === 'transcribing' && session.protocol === '2pass') {
      const acknowledged = Math.min(session.bytesWritten, Math.max(session.ackOffset || 0, session.connStartOffset || 0))
      if (session.bytesWritten - acknowledged > 5 * BYTES_PER_MS * 1000) {
        await this.finalizeIncomplete(session, '补转写等待超时，已保存已识别进度，可稍后从断点继续。')
        return
      }
    }
    const text = this.finalTranscript(session)
    if (text) await this.completeFinal(session)
    else await this.finalizeIncomplete(session, '语音识别结束超时，录音已保存，可稍后补转写。')
  }

  async completeFinal(session) {
    if (session.finalized) return
    const fresh = this.freshTranscript(session)
    const text = this.finalTranscript(session)
    if (!fresh && session.phase === 'transcribing') {
      if (!session.priorTranscript || !session.stopping) {
        // A resumed transcription that recognized nothing new must keep the
        // existing transcript and stay retryable from its checkpoint.
        await this.finalizeIncomplete(session, '这次没有识别到新的文字，已保留原有转写，录音已保存。')
        return
      }
      // All remaining audio was processed and only silence was left after the
      // saved checkpoint: keep the prior transcript and finish normally.
    }
    if (!text) {
      if (session.previousTranscript) {
        await this.finalizeIncomplete(session, '这次没有识别到文字，已保留原有转写，录音已保存。')
      } else {
        await this.finalizeIncomplete(session, '没有识别到文字，录音已保存，可稍后重试转写。')
      }
      return
    }
    session.finalized = true
    session.needsTranscribe = false
    session.status = 'done'
    session.error = ''
    session.partial = ''
    session.ackOffset = session.bytesWritten
    this.clearSession(session)
    try { session.ws?.close() } catch {}
    session.ws = null
    await this.persistNow(session)
    this.sessions.delete(session.id)
    void this.resumeSuspendedTranscriptions()
  }

  async finalizeIncomplete(session, message) {
    if (session.finalized) return
    session.finalized = true
    session.needsTranscribe = true
    session.status = 'recorded'
    session.error = message || session.error || '录音已保存，可稍后补转写。'
    session.partial = ''
    this.clearSession(session)
    try { session.ws?.terminate() } catch {}
    session.ws = null
    await this.persistNow(session)
    this.sessions.delete(session.id)
    void this.resumeSuspendedTranscriptions()
  }

  clearSession(session) {
    this.clearTimers(session)
    const pending = this.persistTimers.get(session.id)
    if (pending) {
      clearTimeout(pending)
      this.persistTimers.delete(session.id)
    }
  }

  schedulePersist(session, delay = 800) {
    if (this.disposed || session.finalized) return
    const existing = this.persistTimers.get(session.id)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => {
      this.persistTimers.delete(session.id)
      if (!session.finalized) void this.persistNow(session)
    }, delay)
    this.persistTimers.set(session.id, timer)
  }

  async persistNow(session) {
    const pending = this.persistTimers.get(session.id)
    if (pending) {
      clearTimeout(pending)
      this.persistTimers.delete(session.id)
    }
    try {
      await this.store.updateRecording(session.id, {
        status: session.status,
        transcript: this.currentTranscript(session),
        partial: session.partial || '',
        needsTranscribe: Boolean(session.needsTranscribe),
        transcribeOffset: Math.min(session.bytesWritten, Math.max(0, Math.round(session.ackOffset || 0))),
        durationMs: Math.round(session.bytesWritten / BYTES_PER_MS),
        error: session.error || '',
        protocol: session.protocol,
        hasAudio: session.bytesWritten > 0
      })
    } catch {
      // Persistence failure must not crash an active recording; the next update retries.
    }
  }
}
