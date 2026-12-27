import { promises as fs } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { DEFAULT_ASR_SERVICES } from './defaults.js'
import { formatTwoPassTranscript } from './asr.js'

const DATA_VERSION = 1
const ACTIVE_RECORDING_STATUSES = new Set([
  'recording', 'connecting', 'live', 'reconnecting', 'recording-local',
  'finalizing', 'transcribing', 'transcribe-waiting', 'transcribe-paused'
])

const nowIso = () => new Date().toISOString()
const newId = (prefix) => `${prefix}_${randomUUID().replace(/-/g, '')}`

export function defaultAsrSettings() {
  return {
    protocol: '2pass',
    engine: 'auto',
    services: {
      nano: { ...DEFAULT_ASR_SERVICES.nano },
      '2pass': { ...DEFAULT_ASR_SERVICES['2pass'] }
    },
    language: 'zh',
    spkThreshold: 0.55,
    maxSpeakers: 8,
    punc: true,
    vad: true,
    hotwords: ''
  }
}

function normalizeAsrSettings(raw = {}) {
  const base = defaultAsrSettings()
  const merged = { ...base, ...(raw || {}) }
  merged.protocol = raw?.protocol === 'nano' ? 'nano' : '2pass'
  merged.engine = ['remote', 'local', 'auto'].includes(raw?.engine) ? raw.engine : base.engine
  merged.vad = raw?.vad !== false
  merged.services = {
    nano: { ...base.services.nano, ...(raw?.services?.nano || {}) },
    '2pass': { ...base.services['2pass'], ...(raw?.services?.['2pass'] || {}) }
  }
  // Migrate the single-service settings shape used before 0.2.0.
  if (typeof raw?.url === 'string' && raw.url.trim()) {
    const target = merged.protocol === '2pass' ? '2pass' : 'nano'
    merged.services[target].url = raw.url.trim()
    if (typeof raw.token === 'string') merged.services[target].token = raw.token
    if (typeof raw.tlsInsecure === 'boolean') merged.services[target].tlsInsecure = raw.tlsInsecure
  }
  delete merged.url
  delete merged.token
  delete merged.tlsInsecure
  return merged
}

export function normalizeAiSettings(raw = {}) {
  const model = raw && typeof raw === 'object' ? raw.model : null
  if (!model || typeof model !== 'object') return { model: null }
  const provider = typeof model.provider === 'string' ? model.provider.trim() : ''
  const id = typeof model.model === 'string' ? model.model.trim() : ''
  if (!provider || !id) return { model: null }
  const out = { provider: asString(provider, 200), model: asString(id, 200) }
  const effort = typeof model.reasoningEffort === 'string' ? model.reasoningEffort.trim() : ''
  if (effort) out.reasoningEffort = asString(effort, 100)
  return { model: out }
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

function asString(value, max = 500) {
  if (typeof value !== 'string') return ''
  return value.length > max ? value.slice(0, max) : value
}

function asNumber(value, fallback, min, max) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

export class NoteStore {
  constructor(root) {
    this.root = root
    this.dataFile = path.join(root, 'data.json')
    this.settingsFile = path.join(root, 'settings.json')
    this.audioDir = path.join(root, 'audio')
    this.data = null
    this.settings = null
    this.queue = Promise.resolve()
    this.initPromise = null
  }

  async init() {
    if (this.data) return
    if (!this.initPromise) {
      this.initPromise = (async () => {
        await fs.mkdir(this.audioDir, { recursive: true })
        this.data = await this.readJson(this.dataFile, () => ({
          version: DATA_VERSION,
          categories: [],
          notes: [],
          recordings: []
        }))
        this.settings = await this.readJson(this.settingsFile, () => ({ asr: defaultAsrSettings(), ai: { model: null } }))
        this.data.categories = Array.isArray(this.data.categories) ? this.data.categories : []
        this.data.notes = Array.isArray(this.data.notes) ? this.data.notes : []
        this.data.recordings = Array.isArray(this.data.recordings) ? this.data.recordings : []
        this.settings.asr = normalizeAsrSettings(this.settings.asr || {})
        this.settings.ai = normalizeAiSettings(this.settings.ai || {})
        await this.writeJson(this.settingsFile, this.settings)
        // A recording still marked active from a previous process can no longer stream;
        // keep its audio on disk and let the user re-run transcription when ready.
        let changed = false
        for (const rec of this.data.recordings) {
          if (typeof rec.minutes !== 'string') rec.minutes = ''
          if (rec.engine !== 'local' && rec.engine !== 'remote') {
            rec.engine = 'remote'
            changed = true
          }
          if (typeof rec.fallbackReason !== 'string') rec.fallbackReason = ''
          // Older 2pass transcripts were stored as one continuous line; add
          // readable line breaks without changing the recognized text.
          if (rec.protocol === '2pass' && typeof rec.transcript === 'string' && rec.transcript && !rec.transcript.includes('\n')) {
            const formatted = formatTwoPassTranscript(rec.transcript)
            if (formatted && formatted !== rec.transcript) {
              rec.transcript = formatted
              changed = true
            }
          }
          if (ACTIVE_RECORDING_STATUSES.has(rec.status)) {
            rec.status = 'recorded'
            rec.partial = ''
            rec.needsTranscribe = true
            changed = true
          }
        }
        if (changed) await this.writeJson(this.dataFile, this.data)
      })()
    }
    await this.initPromise
  }

  async ensureReady() {
    await this.init()
  }

  async readJson(file, fallback) {
    try {
      const raw = await fs.readFile(file, 'utf8')
      if (!raw.trim()) return fallback()
      return JSON.parse(raw)
    } catch (error) {
      if (error && error.code === 'ENOENT') return fallback()
      throw new Error(`无法读取数据文件 ${path.basename(file)}：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  async writeJson(file, value) {
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
    await fs.writeFile(tmp, JSON.stringify(value, null, 2), { mode: 0o600 })
    await fs.rename(tmp, file)
  }

  enqueue(task) {
    const run = this.queue.then(task, task)
    this.queue = run.catch(() => {})
    return run
  }

  async saveData() {
    await this.writeJson(this.dataFile, this.data)
  }

  async saveSettings() {
    await this.writeJson(this.settingsFile, this.settings)
  }

  pcmPath(id) {
    if (!/^[A-Za-z0-9_-]+$/.test(String(id))) throw new Error('录音标识无效。')
    return path.join(this.audioDir, `${id}.pcm`)
  }

  async getBundle() {
    await this.ensureReady()
    return {
      categories: clone(this.data.categories),
      notes: clone(this.data.notes),
      recordings: clone(this.data.recordings),
      settings: this.maskedSettings()
    }
  }

  maskedSettings() {
    const { services, ...rest } = this.settings.asr
    const maskedServices = {}
    for (const key of ['nano', '2pass']) {
      const service = services[key] || { url: '', token: '', tlsInsecure: false }
      maskedServices[key] = {
        url: service.url || '',
        tokenConfigured: Boolean(service.token),
        tlsInsecure: Boolean(service.tlsInsecure)
      }
    }
    return { ...rest, services: maskedServices, ai: clone(this.settings.ai) || { model: null } }
  }

  async getAsrSettings() {
    await this.ensureReady()
    const settings = this.settings.asr
    const protocol = settings.protocol === '2pass' ? '2pass' : 'nano'
    const service = settings.services[protocol] || { url: '', token: '', tlsInsecure: false }
    return {
      ...settings,
      protocol,
      url: service.url || '',
      token: service.token || '',
      tlsInsecure: Boolean(service.tlsInsecure)
    }
  }

  async updateSettings(patch = {}) {
    await this.ensureReady()
    return this.enqueue(async () => {
      const current = this.settings.asr
      const next = { ...current }
      if (patch.protocol === 'nano' || patch.protocol === '2pass') next.protocol = patch.protocol
      if (patch.engine === 'remote' || patch.engine === 'local' || patch.engine === 'auto') next.engine = patch.engine
      if (typeof patch.vad === 'boolean') next.vad = patch.vad
      if (typeof patch.language === 'string' && patch.language.trim()) next.language = asString(patch.language.trim(), 20)
      if (patch.spkThreshold !== undefined) next.spkThreshold = asNumber(patch.spkThreshold, current.spkThreshold, 0, 1)
      if (patch.maxSpeakers !== undefined) next.maxSpeakers = Math.round(asNumber(patch.maxSpeakers, current.maxSpeakers, 1, 32))
      if (typeof patch.punc === 'boolean') next.punc = patch.punc
      if (typeof patch.hotwords === 'string') next.hotwords = asString(patch.hotwords.trim(), 2000)
      const applyService = (target, servicePatch) => {
        if (!servicePatch || typeof servicePatch !== 'object') return
        if (typeof servicePatch.url === 'string') target.url = asString(servicePatch.url.trim(), 2000)
        if (servicePatch.clearToken === true) target.token = ''
        else if (typeof servicePatch.token === 'string' && servicePatch.token.trim()) target.token = asString(servicePatch.token.trim(), 4000)
        if (typeof servicePatch.tlsInsecure === 'boolean') target.tlsInsecure = servicePatch.tlsInsecure
      }
      for (const key of ['nano', '2pass']) {
        next.services[key] = { ...(current.services[key] || {}) }
        applyService(next.services[key], patch.services?.[key])
      }
      // Backward-compatible flat patch: applies to the selected protocol.
      const selected = next.protocol === '2pass' ? '2pass' : 'nano'
      applyService(next.services[selected], {
        url: patch.url,
        token: patch.token,
        clearToken: patch.clearToken,
        tlsInsecure: patch.tlsInsecure
      })
      this.settings.asr = next
      await this.saveSettings()
      return this.maskedSettings()
    })
  }

  async updateAiSettings(patch = {}) {
    await this.ensureReady()
    return this.enqueue(async () => {
      this.settings.ai = normalizeAiSettings(patch)
      await this.saveSettings()
      return this.maskedSettings()
    })
  }

  // ---- categories -------------------------------------------------------

  async createCategory(name) {
    await this.ensureReady()
    const clean = asString(String(name || '').trim(), 60)
    if (!clean) throw new Error('分类名称不能为空。')
    return this.enqueue(async () => {
      const existing = this.data.categories.find((c) => c.name === clean)
      if (existing) return { category: clone(existing), created: false }
      const category = { id: newId('cat'), name: clean, createdAt: nowIso() }
      this.data.categories.push(category)
      await this.saveData()
      return { category: clone(category), created: true }
    })
  }

  async renameCategory(id, name) {
    await this.ensureReady()
    const clean = asString(String(name || '').trim(), 60)
    if (!clean) throw new Error('分类名称不能为空。')
    return this.enqueue(async () => {
      const category = this.data.categories.find((c) => c.id === id)
      if (!category) throw new Error('分类不存在。')
      if (this.data.categories.some((c) => c.id !== id && c.name === clean)) {
        throw new Error('已有同名分类。')
      }
      category.name = clean
      await this.saveData()
      return { category: clone(category) }
    })
  }

  async deleteCategory(id) {
    await this.ensureReady()
    return this.enqueue(async () => {
      const index = this.data.categories.findIndex((c) => c.id === id)
      if (index < 0) throw new Error('分类不存在。')
      this.data.categories.splice(index, 1)
      for (const note of this.data.notes) {
        if (note.categoryId === id) note.categoryId = ''
      }
      await this.saveData()
      return { ok: true }
    })
  }

  // ---- notes ------------------------------------------------------------

  async createNote(input = {}) {
    await this.ensureReady()
    return this.enqueue(async () => {
      const title = asString(String(input.title ?? '未命名笔记'), 300) || '未命名笔记'
      const content = asString(typeof input.content === 'string' ? input.content : '', 2_000_000)
      const categoryId = this.data.categories.some((c) => c.id === input.categoryId) ? input.categoryId : ''
      const now = nowIso()
      const note = {
        id: newId('note'),
        title,
        content,
        categoryId,
        createdAt: typeof input.createdAt === 'string' && !Number.isNaN(Date.parse(input.createdAt)) ? new Date(input.createdAt).toISOString() : now,
        updatedAt: now
      }
      this.data.notes.push(note)
      await this.saveData()
      return { note: clone(note) }
    })
  }

  async updateNote(id, patch = {}) {
    await this.ensureReady()
    return this.enqueue(async () => {
      const note = this.data.notes.find((n) => n.id === id)
      if (!note) throw new Error('笔记不存在，可能已被删除。')
      if (typeof patch.title === 'string') note.title = asString(patch.title, 300) || '未命名笔记'
      if (typeof patch.content === 'string') note.content = asString(patch.content, 2_000_000)
      if (patch.categoryId !== undefined) {
        note.categoryId = this.data.categories.some((c) => c.id === patch.categoryId) ? patch.categoryId : ''
      }
      note.updatedAt = nowIso()
      await this.saveData()
      return { note: clone(note) }
    })
  }

  async deleteNote(id) {
    await this.ensureReady()
    return this.enqueue(async () => {
      const index = this.data.notes.findIndex((n) => n.id === id)
      if (index < 0) throw new Error('笔记不存在，可能已被删除。')
      const [note] = this.data.notes.splice(index, 1)
      for (const rec of this.data.recordings) {
        if (rec.noteId === note.id) rec.noteId = ''
      }
      await this.saveData()
      return { ok: true, deleted: { id: note.id, title: note.title } }
    })
  }

  // ---- recordings -------------------------------------------------------

  async createRecording(input = {}) {
    await this.ensureReady()
    return this.enqueue(async () => {
      const now = nowIso()
      const recording = {
        id: newId('rec'),
        title: asString(String(input.title || '').trim(), 200) || `录音 ${now.slice(0, 16).replace('T', ' ')}`,
        noteId: this.data.notes.some((n) => n.id === input.noteId) ? input.noteId : '',
        createdAt: now,
        durationMs: 0,
        transcript: '',
        minutes: '',
        partial: '',
        status: 'recording',
        needsTranscribe: false,
        error: '',
        protocol: input.protocol === '2pass' ? '2pass' : 'nano',
        engine: input.engine === 'local' ? 'local' : 'remote',
        fallbackReason: '',
        hasAudio: false,
        transcribeOffset: 0
      }
      this.data.recordings.push(recording)
      await fs.writeFile(this.pcmPath(recording.id), Buffer.alloc(0), { mode: 0o600 })
      await this.saveData()
      return { recording: clone(recording) }
    })
  }

  async updateRecording(id, patch = {}) {
    await this.ensureReady()
    return this.enqueue(async () => {
      const rec = this.data.recordings.find((r) => r.id === id)
      if (!rec) return null
      for (const key of ['status', 'partial', 'error', 'protocol']) {
        if (typeof patch[key] === 'string') rec[key] = patch[key]
      }
      if (patch.engine === 'local' || patch.engine === 'remote') rec.engine = patch.engine
      if (typeof patch.fallbackReason === 'string') rec.fallbackReason = asString(patch.fallbackReason, 500)
      if (typeof patch.transcript === 'string') rec.transcript = asString(patch.transcript, 2_000_000)
      if (typeof patch.minutes === 'string') rec.minutes = asString(patch.minutes, 2_000_000)
      if (typeof patch.title === 'string' && patch.title.trim()) rec.title = asString(patch.title.trim(), 200)
      if (typeof patch.noteId === 'string') {
        rec.noteId = patch.noteId === '' || this.data.notes.some((n) => n.id === patch.noteId) ? patch.noteId : rec.noteId
      }
      if (typeof patch.needsTranscribe === 'boolean') rec.needsTranscribe = patch.needsTranscribe
      if (patch.transcribeOffset !== undefined) {
        rec.transcribeOffset = Math.max(0, Math.round(asNumber(patch.transcribeOffset, rec.transcribeOffset || 0, 0, 1e12)))
      }
      if (patch.durationMs !== undefined) rec.durationMs = Math.max(0, Math.round(asNumber(patch.durationMs, rec.durationMs, 0, 1e12)))
      if (typeof patch.hasAudio === 'boolean') rec.hasAudio = patch.hasAudio
      await this.saveData()
      return { recording: clone(rec) }
    })
  }

  async getRecording(id) {
    await this.ensureReady()
    const rec = this.data.recordings.find((r) => r.id === id)
    return rec ? clone(rec) : null
  }

  async deleteRecording(id) {
    await this.ensureReady()
    return this.enqueue(async () => {
      const index = this.data.recordings.findIndex((r) => r.id === id)
      if (index < 0) throw new Error('录音不存在。')
      const [rec] = this.data.recordings.splice(index, 1)
      try { await fs.rm(this.pcmPath(rec.id), { force: true }) } catch {}
      await this.saveData()
      return { ok: true, deleted: { id: rec.id, title: rec.title } }
    })
  }

  // ---- import / export --------------------------------------------------

  async exportAll() {
    await this.ensureReady()
    return {
      app: 'lingxi-notes',
      version: DATA_VERSION,
      exportedAt: nowIso(),
      categories: clone(this.data.categories),
      notes: clone(this.data.notes),
      recordings: clone(this.data.recordings)
    }
  }

  async importData(input) {
    await this.ensureReady()
    if (!input || typeof input !== 'object') throw new Error('导入文件格式无效。')
    return this.enqueue(async () => {
      const summary = { categoriesAdded: 0, notesAdded: 0, notesSkipped: 0, recordingsAdded: 0, recordingsSkipped: 0 }
      const incomingCategories = Array.isArray(input.categories) ? input.categories : []
      const incomingNotes = Array.isArray(input.notes) ? input.notes : []
      const incomingRecordings = Array.isArray(input.recordings) ? input.recordings : []
      if (!incomingNotes.length && !incomingCategories.length && !incomingRecordings.length) {
        throw new Error('导入文件里没有笔记、分类或录音记录。')
      }
      const categoryIdMap = new Map()
      for (const raw of incomingCategories.slice(0, 500)) {
        if (!raw || typeof raw !== 'object') continue
        const name = asString(String(raw.name || '').trim(), 60)
        if (!name) continue
        let target = this.data.categories.find((c) => c.id === raw.id) || this.data.categories.find((c) => c.name === name)
        if (!target) {
          target = {
            id: newId('cat'),
            name,
            createdAt: typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt)) ? new Date(raw.createdAt).toISOString() : nowIso()
          }
          this.data.categories.push(target)
          summary.categoriesAdded++
        }
        if (raw.id) categoryIdMap.set(raw.id, target.id)
      }
      for (const raw of incomingNotes.slice(0, 20000)) {
        if (!raw || typeof raw !== 'object') continue
        const id = typeof raw.id === 'string' && /^[A-Za-z0-9_-]+$/.test(raw.id) ? raw.id : newId('note')
        if (this.data.notes.some((n) => n.id === id)) {
          summary.notesSkipped++
          continue
        }
        const categoryId = raw.categoryId ? (categoryIdMap.get(raw.categoryId) || (this.data.categories.some((c) => c.id === raw.categoryId) ? raw.categoryId : '')) : ''
        const now = nowIso()
        this.data.notes.push({
          id,
          title: asString(String(raw.title ?? '未命名笔记'), 300) || '未命名笔记',
          content: asString(typeof raw.content === 'string' ? raw.content : '', 2_000_000),
          categoryId,
          createdAt: typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt)) ? new Date(raw.createdAt).toISOString() : now,
          updatedAt: typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt)) ? new Date(raw.updatedAt).toISOString() : now
        })
        summary.notesAdded++
      }
      for (const raw of incomingRecordings.slice(0, 20000)) {
        if (!raw || typeof raw !== 'object') continue
        const id = typeof raw.id === 'string' && /^[A-Za-z0-9_-]+$/.test(raw.id) ? raw.id : newId('rec')
        if (this.data.recordings.some((r) => r.id === id)) {
          summary.recordingsSkipped++
          continue
        }
        this.data.recordings.push({
          id,
          title: asString(String(raw.title || '录音'), 200) || '录音',
          noteId: raw.noteId && this.data.notes.some((n) => n.id === raw.noteId) ? raw.noteId : '',
          createdAt: typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt)) ? new Date(raw.createdAt).toISOString() : nowIso(),
          durationMs: Math.max(0, Math.round(asNumber(raw.durationMs, 0, 0, 1e12))),
          transcript: asString(typeof raw.transcript === 'string' ? raw.transcript : '', 2_000_000),
          minutes: asString(typeof raw.minutes === 'string' ? raw.minutes : '', 2_000_000),
          partial: '',
          status: 'recorded',
          needsTranscribe: false,
          error: '',
          protocol: raw.protocol === '2pass' ? '2pass' : 'nano',
          hasAudio: false,
          transcribeOffset: 0
        })
        summary.recordingsAdded++
      }
      await this.saveData()
      return summary
    })
  }
}
