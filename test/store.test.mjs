import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { NoteStore } from '../dsh/store.js'
import { createTools } from '../dsh/tools.js'

async function tempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-notes-test-'))
  const store = new NoteStore(dir)
  await store.ensureReady()
  return { dir, store }
}

test('notes, categories and export/import round trip', async () => {
  const { dir, store } = await tempStore()
  try {
    const { category } = await store.createCategory('工作')
    const { note } = await store.createNote({ title: '周会', content: '讨论排期', categoryId: category.id })
    assert.equal(note.categoryId, category.id)
    await store.updateNote(note.id, { content: '讨论排期和预算' })
    const exported = await store.exportAll()
    assert.equal(exported.notes.length, 1)
    assert.equal(exported.notes[0].content, '讨论排期和预算')
    assert.equal(exported.settings, undefined)

    // Importing the same payload again should skip existing ids.
    const summary = await store.importData(exported)
    assert.equal(summary.notesAdded, 0)
    assert.equal(summary.notesSkipped, 1)

    // Importing a different note adds it and preserves its category by name.
    const summary2 = await store.importData({
      categories: [{ id: 'cat_imported', name: '生活' }],
      notes: [{ id: 'note_imported', title: '采购清单', content: '牛奶', categoryId: 'cat_imported', createdAt: '2026-01-01T00:00:00.000Z' }]
    })
    assert.equal(summary2.notesAdded, 1)
    const data = await store.getBundle()
    const imported = data.notes.find((n) => n.id === 'note_imported')
    assert.equal(data.categories.find((c) => c.id === imported.categoryId).name, '生活')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('deleting a category keeps notes as uncategorized', async () => {
  const { dir, store } = await tempStore()
  try {
    const { category } = await store.createCategory('临时')
    const { note } = await store.createNote({ title: '笔记', content: 'x', categoryId: category.id })
    await store.deleteCategory(category.id)
    const data = await store.getBundle()
    assert.equal(data.notes.find((n) => n.id === note.id).categoryId, '')
    assert.equal(data.categories.length, 0)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('settings mask the token and allow updating or clearing it', async () => {
  const { dir, store } = await tempStore()
  try {
    await store.updateSettings({ protocol: 'nano' })
    let masked = await store.updateSettings({ url: 'wss://host:10095/', token: 'secret-token' })
    assert.equal(masked.services.nano.token, undefined)
    assert.equal(masked.services.nano.tokenConfigured, true)
    const internal = await store.getAsrSettings()
    assert.equal(internal.token, 'secret-token')
    assert.equal(internal.url, 'wss://host:10095/')
    masked = await store.updateSettings({ clearToken: true })
    assert.equal(masked.services.nano.tokenConfigured, false)
    assert.equal((await store.getAsrSettings()).token, '')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('default ASR protocol is FunASR 2pass and explicit nano is preserved', async () => {
  const { dir, store } = await tempStore()
  try {
    let bundle = await store.getBundle()
    assert.equal(bundle.settings.protocol, '2pass')
    assert.equal((await store.getAsrSettings()).protocol, '2pass')
    await store.updateSettings({ protocol: 'nano' })
    assert.equal((await store.getAsrSettings()).protocol, 'nano')
    bundle = await store.getBundle()
    assert.equal(bundle.settings.protocol, 'nano')
    await store.updateSettings({ protocol: '2pass' })
    assert.equal((await store.getAsrSettings()).protocol, '2pass')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
  // Older settings without a protocol field fall back to the new default.
  const legacyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-legacy-settings-'))
  try {
    await fs.writeFile(path.join(legacyDir, 'settings.json'), JSON.stringify({ asr: {} }))
    const legacy = new NoteStore(legacyDir)
    await legacy.ensureReady()
    assert.equal((await legacy.getAsrSettings()).protocol, '2pass')
  } finally {
    await fs.rm(legacyDir, { recursive: true, force: true })
  }
})

test('each ASR protocol keeps its own address and token', async () => {
  const { dir, store } = await tempStore()
  try {
    const masked = await store.updateSettings({
      protocol: '2pass',
      services: {
        nano: { url: 'wss://nano.example:10095/', token: 'nano-token', tlsInsecure: true },
        '2pass': { url: 'wss://twopass.example:10096/', token: 'two-pass-token', tlsInsecure: false }
      }
    })
    assert.equal(masked.protocol, '2pass')
    assert.equal(masked.services.nano.url, 'wss://nano.example:10095/')
    assert.equal(masked.services['2pass'].url, 'wss://twopass.example:10096/')
    assert.equal(masked.services.nano.tokenConfigured, true)
    assert.equal(masked.services['2pass'].tokenConfigured, true)
    let effective = await store.getAsrSettings()
    assert.equal(effective.url, 'wss://twopass.example:10096/')
    assert.equal(effective.token, 'two-pass-token')
    assert.equal(effective.tlsInsecure, false)
    await store.updateSettings({ protocol: 'nano' })
    effective = await store.getAsrSettings()
    assert.equal(effective.url, 'wss://nano.example:10095/')
    assert.equal(effective.token, 'nano-token')
    assert.equal(effective.tlsInsecure, true)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('AI model selection is stored and cleared independently of ASR settings', async () => {
  const { dir, store } = await tempStore()
  try {
    let bundle = await store.getBundle()
    assert.equal(bundle.settings.ai.model, null)
    const saved = await store.updateAiSettings({ model: { provider: 'bisheng-enterprise', model: 'bisheng:9' } })
    assert.deepEqual(saved.ai.model, { provider: 'bisheng-enterprise', model: 'bisheng:9' })
    bundle = await store.getBundle()
    assert.deepEqual(bundle.settings.ai.model, { provider: 'bisheng-enterprise', model: 'bisheng:9' })
    assert.equal(bundle.settings.protocol, '2pass')
    const cleared = await store.updateAiSettings({ model: null })
    assert.equal(cleared.ai.model, null)
    const invalid = await store.updateAiSettings({ model: { provider: '', model: 'x' } })
    assert.equal(invalid.ai.model, null)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('AI tools list, search, read and create notes', async () => {
  const { dir, store } = await tempStore()
  try {
    const { category } = await store.createCategory('会议')
    const { note } = await store.createNote({ title: '项目周会', content: '讨论了排期和预算', categoryId: category.id })
    const context = { noteId: note.id, recordingId: '' }
    const tools = createTools(store, context)
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]))

    const list = await byName.lingxi_list_notes.execute({})
    assert.equal(list.total, 1)
    assert.equal(list.notes[0].title, '项目周会')

    const search = await byName.lingxi_search_notes.execute({ query: '预算' })
    assert.equal(search.notes.length, 1)
    assert.match(search.notes[0].snippet, /预算/)

    const read = await byName.lingxi_read_note.execute({ id: note.id })
    assert.equal(read.note.content, '讨论了排期和预算')
    assert.equal(read.note.categoryName, '会议')

    const contextResult = await byName.lingxi_get_current_context.execute({})
    assert.equal(contextResult.currentNote.id, note.id)

    const created = await byName.lingxi_create_note.execute({ title: '纪要', content: '待办：周报' })
    assert.equal(created.created, true)
    const duplicate = await byName.lingxi_create_note.execute({ title: '纪要', content: '待办：周报' })
    assert.equal(duplicate.created, false)
    assert.equal(duplicate.note.id, created.note.id)

    const appended = await byName.lingxi_append_to_note.execute({ id: note.id, heading: '补充', text: '确认负责人' })
    assert.match(appended.note.preview, /补充/)
    const reread = await byName.lingxi_read_note.execute({ id: note.id })
    assert.match(reread.note.content, /确认负责人/)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('saving recording minutes creates a note with clean link, transcript and minutes', async () => {
  const { dir, store } = await tempStore()
  try {
    const { recording } = await store.createRecording({ title: '产品周会' })
    await store.updateRecording(recording.id, { transcript: '发言人1：讨论下季度预算。' })
    const tools = createTools(store, { noteId: '', recordingId: recording.id })
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]))
    const result = await byName.lingxi_save_recording_minutes.execute({
      recordingId: recording.id,
      minutes: '## 会议纪要\n\n决定下季度预算为 10 万。'
    })
    assert.equal(result.created, true)
    const data = await store.getBundle()
    const note = data.notes.find((n) => n.id === result.noteId)
    assert.match(note.content, /^\[录音：产品周会\]\(lingxi-recording:\/\/rec_/)
    assert.match(note.content, /### 文字内容/)
    assert.match(note.content, /发言人1：讨论下季度预算。/)
    assert.match(note.content, /## 会议纪要/)
    assert.match(note.content, /决定下季度预算为 10 万。/)
    assert.equal(data.recordings.find((r) => r.id === recording.id).minutes, '## 会议纪要\n\n决定下季度预算为 10 万。')
    const again = await byName.lingxi_save_recording_minutes.execute({
      recordingId: recording.id,
      minutes: '## 会议纪要\n\n决定下季度预算为 10 万。'
    })
    assert.equal(again.created, false)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('AI recording tools default to the current note and insert link plus transcript', async () => {
  const { dir, store } = await tempStore()
  try {
    const { note } = await store.createNote({ title: '当前笔记', content: '已有一段内容。' })
    const { recording } = await store.createRecording({ title: '访谈' })
    await store.updateRecording(recording.id, { transcript: '发言人1：访谈内容。', noteId: note.id })
    const tools = createTools(store, { noteId: note.id, recordingId: recording.id })
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]))

    const inserted = await byName.lingxi_insert_recording_to_note.execute({ recordingId: recording.id })
    assert.equal(inserted.updated, true)
    assert.equal(inserted.noteId, note.id)
    let data = await store.getBundle()
    let saved = data.notes.find((n) => n.id === note.id)
    assert.match(saved.content, /已有一段内容。/)
    assert.match(saved.content, /\[录音：访谈\]\(lingxi-recording:\/\/rec_/)
    assert.match(saved.content, /### 文字内容/)
    assert.match(saved.content, /发言人1：访谈内容。/)

    const minutes = '### 会议纪要\n\n确认下一步计划。'
    const savedMinutes = await byName.lingxi_save_recording_minutes.execute({ recordingId: recording.id, minutes })
    assert.equal(savedMinutes.updated, true)
    assert.equal(savedMinutes.noteId, note.id)
    data = await store.getBundle()
    saved = data.notes.find((n) => n.id === note.id)
    assert.match(saved.content, /确认下一步计划。/)
    assert.equal(data.notes.length, 1)
    assert.equal(data.recordings.find((r) => r.id === recording.id).minutes, minutes)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('updating recording minutes stores them on the recording without touching notes', async () => {
  const { dir, store } = await tempStore()
  try {
    const { recording } = await store.createRecording({ title: '自动纪要' })
    await store.updateRecording(recording.id, { transcript: '发言人1：内容。' })
    const tools = createTools(store, { noteId: '', recordingId: recording.id })
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]))
    const result = await byName.lingxi_update_recording_minutes.execute({
      recordingId: recording.id,
      minutes: '### 会议纪要\n\n自动生成内容。'
    })
    assert.equal(result.ok, true)
    const data = await store.getBundle()
    assert.equal(data.notes.length, 0)
    assert.equal(data.recordings.find((r) => r.id === recording.id).minutes, '### 会议纪要\n\n自动生成内容。')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('legacy single-line 2pass transcripts gain readable line breaks when loaded', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-2pass-legacy-'))
  try {
    const legacy = '你好你好啊，将关联到当前笔记录音保存的录音库，可在顶部录音库中，统一插看插入或读取等会议纪要，录音质量，说明本录音长为2分23 秒今天开门红呱呱叫，呱呱叫，看起来更像是产品功能演示和系统提示语'
    const base = { noteId: '', createdAt: new Date().toISOString(), durationMs: 1000, minutes: '', partial: '', status: 'done', needsTranscribe: false, error: '', hasAudio: true, transcribeOffset: 0 }
    await fs.writeFile(path.join(dir, 'data.json'), JSON.stringify({
      version: 1,
      categories: [],
      notes: [],
      recordings: [
        { ...base, id: 'rec_legacy', title: '旧录音', protocol: '2pass', transcript: legacy },
        { ...base, id: 'rec_nano', title: 'Nano', protocol: 'nano', transcript: '发言人1：你好。' }
      ]
    }))
    const store = new NoteStore(dir)
    await store.ensureReady()
    assert.equal((await store.getRecording('rec_legacy')).transcript, [
      '你好你好啊，将关联到当前笔记录音保存的录音库，可在顶部录音库中，',
      '统一插看插入或读取等会议纪要，录音质量，',
      '说明本录音长为2分23 秒今天开门红呱呱叫，呱呱叫，',
      '看起来更像是产品功能演示和系统提示语'
    ].join('\n'))
    assert.equal((await store.getRecording('rec_nano')).transcript, '发言人1：你好。')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('transcription engine and voice activity settings persist with automatic fallback defaults', async () => {
  const { dir, store } = await tempStore()
  try {
    let bundle = await store.getBundle()
    assert.equal(bundle.settings.engine, 'auto')
    assert.equal(bundle.settings.vad, true)
    assert.equal((await store.getAsrSettings()).engine, 'auto')
    await store.updateSettings({ engine: 'local', vad: false })
    bundle = await store.getBundle()
    assert.equal(bundle.settings.engine, 'local')
    assert.equal(bundle.settings.vad, false)
    let effective = await store.getAsrSettings()
    assert.equal(effective.engine, 'local')
    assert.equal(effective.vad, false)
    await store.updateSettings({ engine: 'remote' })
    effective = await store.getAsrSettings()
    assert.equal(effective.engine, 'remote')
    assert.equal(effective.vad, false, 'omitting vad keeps the saved value')
    await store.updateSettings({ engine: 'bogus' })
    assert.equal((await store.getAsrSettings()).engine, 'remote', 'unknown engine values are ignored')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
  // Older settings without engine/vad fall back to automatic mode with VAD on.
  const legacyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-legacy-engine-'))
  try {
    await fs.writeFile(path.join(legacyDir, 'settings.json'), JSON.stringify({ asr: { protocol: 'nano', url: 'wss://old.example/' } }))
    const legacy = new NoteStore(legacyDir)
    await legacy.ensureReady()
    const effective = await legacy.getAsrSettings()
    assert.equal(effective.engine, 'auto')
    assert.equal(effective.vad, true)
  } finally {
    await fs.rm(legacyDir, { recursive: true, force: true })
  }
})

test('recording engine and fallback notice are stored, with legacy recordings defaulting to remote', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-rec-engine-'))
  try {
    const store = new NoteStore(dir)
    await store.ensureReady()
    const { recording } = await store.createRecording({ title: '本地录音', engine: 'local' })
    assert.equal(recording.engine, 'local')
    await store.updateRecording(recording.id, { fallbackReason: '远程不可用，已改用本地' })
    let saved = await store.getRecording(recording.id)
    assert.equal(saved.fallbackReason, '远程不可用，已改用本地')
    await store.updateRecording(recording.id, { engine: 'remote' })
    saved = await store.getRecording(recording.id)
    assert.equal(saved.engine, 'remote')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
  const legacyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lingxi-legacy-rec-engine-'))
  try {
    const base = { title: '旧录音', createdAt: '2026-01-01T00:00:00.000Z', durationMs: 0, transcript: '', minutes: '', partial: '', status: 'done', needsTranscribe: false, error: '', protocol: '2pass', hasAudio: false, transcribeOffset: 0 }
    await fs.writeFile(path.join(legacyDir, 'data.json'), JSON.stringify({ version: 1, categories: [], notes: [], recordings: [{ ...base, id: 'rec_legacy' }] }))
    const legacy = new NoteStore(legacyDir)
    await legacy.ensureReady()
    const rec = await legacy.getRecording('rec_legacy')
    assert.equal(rec.engine, 'remote')
    assert.equal(rec.fallbackReason, '')
  } finally {
    await fs.rm(legacyDir, { recursive: true, force: true })
  }
})
