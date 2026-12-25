function tool(options) {
  return {
    name: options.name,
    description: options.description,
    parameters: {
      type: 'object',
      properties: options.properties || {},
      ...(options.required?.length ? { required: options.required } : {}),
      additionalProperties: false
    },
    timeoutMs: options.timeoutMs || 30000,
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }]
      }
    },
    async execute(args) {
      return options.execute(args || {})
    }
  }
}

const stringProp = (description) => ({ type: 'string', description })
const numberProp = (description) => ({ type: 'number', description })

function clip(text, max) {
  const value = typeof text === 'string' ? text : ''
  return value.length > max ? `${value.slice(0, max)}…（已截断）` : value
}

function snippetAround(text, needle, radius = 70) {
  const source = typeof text === 'string' ? text : ''
  if (!needle) return clip(source.replace(/\s+/g, ' '), 140)
  const index = source.toLowerCase().indexOf(needle.toLowerCase())
  if (index < 0) return clip(source.replace(/\s+/g, ' '), 140)
  const start = Math.max(0, index - radius)
  const end = Math.min(source.length, index + needle.length + radius)
  return `${start > 0 ? '…' : ''}${source.slice(start, end).replace(/\s+/g, ' ')}${end < source.length ? '…' : ''}`
}

function noteSummary(note, categoryName) {
  return {
    id: note.id,
    title: note.title,
    categoryId: note.categoryId || '',
    categoryName: categoryName || '未分类',
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    characters: String(note.content || '').length,
    preview: clip(String(note.content || '').replace(/\s+/g, ' '), 140)
  }
}

function categoryNames(data) {
  return new Map(data.categories.map((c) => [c.id, c.name]))
}

function recordingLinkMarkdown(recording) {
  const title = String(recording.title || '录音').replace(/[\[\]\r\n]+/g, ' ').trim() || '录音'
  return `[录音：${title}](lingxi-recording://${recording.id})`
}

function minutesSection(minutes) {
  const clean = String(minutes || '').trim()
  if (!clean) return ''
  return /^#{1,6}\s*会议纪要/.test(clean) ? clean : `### 会议纪要\n\n${clean}`
}

function recordingNoteBlock(recording, minutes, transcript) {
  const blocks = [recordingLinkMarkdown(recording)]
  const text = String(transcript ?? recording.transcript ?? '').trim()
  if (text) blocks.push(`### 文字内容\n\n${text}`)
  const section = minutesSection(minutes ?? recording.minutes ?? '')
  if (section) blocks.push(section)
  return blocks.join('\n\n')
}

export function createTools(store, context) {
  const listNotes = tool({
    name: 'lingxi_list_notes',
    description: '列出灵犀笔记里的笔记摘要，可按分类筛选，按创建时间从新到旧排列。适合先看有哪些笔记。只返回摘要，不返回全文。',
    properties: {
      categoryId: stringProp('分类 id；留空表示全部。传 uncategorized 只看未分类笔记。'),
      limit: numberProp('最多返回多少条，默认 50，最大 200。')
    },
    async execute({ categoryId, limit }) {
      const data = await store.getBundle()
      const names = categoryNames(data)
      let notes = data.notes
      if (categoryId === 'uncategorized') notes = notes.filter((n) => !n.categoryId)
      else if (categoryId) notes = notes.filter((n) => n.categoryId === categoryId)
      notes = [...notes].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      const max = Math.min(200, Math.max(1, Number(limit) || 50))
      return {
        ok: true,
        total: notes.length,
        notes: notes.slice(0, max).map((n) => noteSummary(n, names.get(n.categoryId)))
      }
    }
  })

  const searchNotes = tool({
    name: 'lingxi_search_notes',
    description: '在灵犀笔记中按关键词搜索历史笔记和录音转写文字，返回匹配的笔记摘要、命中片段，以及匹配的录音。用于回答“我之前记过什么”“历史笔记里怎么说”。',
    properties: {
      query: stringProp('搜索关键词；留空时返回最近的笔记。'),
      limit: numberProp('每类最多返回多少条，默认 10，最大 50。')
    },
    required: ['query'],
    async execute({ query, limit }) {
      const data = await store.getBundle()
      const names = categoryNames(data)
      const needle = String(query || '').trim()
      const max = Math.min(50, Math.max(1, Number(limit) || 10))
      const noteResults = []
      for (const note of data.notes) {
        if (needle) {
          const inTitle = note.title.toLowerCase().includes(needle.toLowerCase())
          const inContent = note.content.toLowerCase().includes(needle.toLowerCase())
          if (!inTitle && !inContent) continue
          noteResults.push({
            ...noteSummary(note, names.get(note.categoryId)),
            score: (inTitle ? 2 : 0) + (inContent ? 1 : 0),
            snippet: inContent ? snippetAround(note.content, needle) : clip(note.title, 140)
          })
        } else {
          noteResults.push({ ...noteSummary(note, names.get(note.categoryId)), score: 0, snippet: snippetAround(note.content, '') })
        }
      }
      noteResults.sort((a, b) => b.score - a.score || String(b.createdAt).localeCompare(String(a.createdAt)))
      const recordingResults = []
      if (needle) {
        for (const rec of data.recordings) {
          const inTitle = rec.title.toLowerCase().includes(needle.toLowerCase())
          const inTranscript = String(rec.transcript || '').toLowerCase().includes(needle.toLowerCase())
          if (!inTitle && !inTranscript) continue
          const note = data.notes.find((n) => n.id === rec.noteId)
          recordingResults.push({
            recordingId: rec.id,
            noteId: rec.noteId || '',
            noteTitle: note?.title || '',
            title: rec.title,
            createdAt: rec.createdAt,
            snippet: inTranscript ? snippetAround(rec.transcript, needle) : clip(rec.title, 140)
          })
        }
      }
      recordingResults.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      return {
        ok: true,
        query: needle,
        noteTotal: noteResults.length,
        recordingTotal: recordingResults.length,
        notes: noteResults.slice(0, max),
        recordings: recordingResults.slice(0, max)
      }
    }
  })

  const readNote = tool({
    name: 'lingxi_read_note',
    description: '读取一篇灵犀笔记的正文（最多约 2 万字，超出会注明截断），以及这篇笔记关联的录音转写摘要。',
    properties: {
      id: stringProp('笔记 id，可先用 lingxi_search_notes 或 lingxi_list_notes 找到。')
    },
    required: ['id'],
    async execute({ id }) {
      const data = await store.getBundle()
      const note = data.notes.find((n) => n.id === id)
      if (!note) throw new Error('笔记不存在，可能已被删除。')
      const names = categoryNames(data)
      const recordings = data.recordings
        .filter((r) => r.noteId === note.id)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map((r) => ({
          recordingId: r.id,
          title: r.title,
          createdAt: r.createdAt,
          durationMs: r.durationMs,
          needsTranscribe: Boolean(r.needsTranscribe),
          transcript: clip(r.transcript || '', 4000)
        }))
      const content = String(note.content || '')
      return {
        ok: true,
        note: {
          ...noteSummary(note, names.get(note.categoryId)),
          content: clip(content, 20000),
          truncated: content.length > 20000
        },
        recordings
      }
    }
  })

  const currentContext = tool({
    name: 'lingxi_get_current_context',
    description: '读取用户在灵犀笔记界面当前打开的笔记和当前录音（含转写文字），以及分类列表和最近笔记。用于“当前笔记”“刚刚的录音”“帮我整理一下”这类请求。',
    properties: {},
    async execute() {
      const data = await store.getBundle()
      const names = categoryNames(data)
      const note = data.notes.find((n) => n.id === context.noteId) || null
      let recording = data.recordings.find((r) => r.id === context.recordingId) || null
      if (!recording && note) {
        recording = [...data.recordings]
          .filter((r) => r.noteId === note.id)
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0] || null
      }
      return {
        ok: true,
        currentNote: note ? {
          id: note.id,
          title: note.title,
          categoryName: names.get(note.categoryId) || '未分类',
          createdAt: note.createdAt,
          updatedAt: note.updatedAt,
          content: clip(note.content || '', 8000),
          truncated: String(note.content || '').length > 8000
        } : null,
        currentRecording: recording ? {
          recordingId: recording.id,
          noteId: recording.noteId || '',
          title: recording.title,
          createdAt: recording.createdAt,
          durationMs: recording.durationMs,
          status: recording.status,
          needsTranscribe: Boolean(recording.needsTranscribe),
          transcript: clip(recording.transcript || '', 12000),
          truncated: String(recording.transcript || '').length > 12000,
          minutes: clip(recording.minutes || '', 12000),
          minutesTruncated: String(recording.minutes || '').length > 12000
        } : null,
        categories: data.categories.map((c) => ({
          id: c.id,
          name: c.name,
          noteCount: data.notes.filter((n) => n.categoryId === c.id).length
        })),
        recentNotes: [...data.notes]
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
          .slice(0, 8)
          .map((n) => noteSummary(n, names.get(n.categoryId)))
      }
    }
  })

  const listCategories = tool({
    name: 'lingxi_list_categories',
    description: '列出灵犀笔记的全部分类及每个分类下的笔记数量。',
    properties: {},
    async execute() {
      const data = await store.getBundle()
      return {
        ok: true,
        categories: data.categories.map((c) => ({
          id: c.id,
          name: c.name,
          noteCount: data.notes.filter((n) => n.categoryId === c.id).length
        }))
      }
    }
  })

  const createNote = tool({
    name: 'lingxi_create_note',
    description: '在灵犀笔记新建一篇笔记（例如把会议纪要、整理归纳结果保存成新笔记）。相同标题和内容的笔记已存在时不会重复创建，会返回已有笔记。',
    properties: {
      title: stringProp('笔记标题'),
      content: stringProp('笔记正文（Markdown 文本）'),
      categoryId: stringProp('放入哪个分类的 id，可留空；不确定可先用 lingxi_list_categories 查询。')
    },
    required: ['title', 'content'],
    async execute({ title, content, categoryId }) {
      const data = await store.getBundle()
      const cleanTitle = String(title || '').trim() || '未命名笔记'
      const cleanContent = typeof content === 'string' ? content : ''
      const existing = data.notes.find((n) => n.title === cleanTitle && n.content === cleanContent)
      const names = categoryNames(data)
      if (existing) return { ok: true, created: false, note: noteSummary(existing, names.get(existing.categoryId)) }
      const { note } = await store.createNote({ title: cleanTitle, content: cleanContent, categoryId: categoryId || '' })
      return { ok: true, created: true, note: noteSummary(note, names.get(note.categoryId)) }
    }
  })

  const appendNote = tool({
    name: 'lingxi_append_to_note',
    description: '把一段文字追加到某篇灵犀笔记末尾（不会覆盖原有内容）。用于用户明确同意把 AI 生成的内容写入现有笔记时。',
    properties: {
      id: stringProp('笔记 id'),
      text: stringProp('要追加的正文'),
      heading: stringProp('可选：追加内容前的小标题')
    },
    required: ['id', 'text'],
    async execute({ id, text, heading }) {
      const data = await store.getBundle()
      const note = data.notes.find((n) => n.id === id)
      if (!note) throw new Error('笔记不存在，可能已被删除。')
      const appendText = String(text || '')
      if (!appendText.trim()) throw new Error('要追加的内容不能为空。')
      const head = heading ? `\n\n## ${String(heading).trim()}\n` : '\n\n'
      const content = `${note.content || ''}${head}${appendText}`.trimStart()
      const { note: saved } = await store.updateNote(note.id, { content })
      return { ok: true, note: noteSummary(saved, categoryNames(data).get(saved.categoryId)) }
    }
  })

  const updateNoteMeta = tool({
    name: 'lingxi_update_note_meta',
    description: '修改灵犀笔记的标题或所属分类，不修改正文。分类 id 传空字符串表示移出分类（未分类）。',
    properties: {
      id: stringProp('笔记 id'),
      title: stringProp('新的标题，不修改可留空'),
      categoryId: stringProp('新的分类 id；留空不修改，传空字符串表示未分类')
    },
    required: ['id'],
    async execute({ id, title, categoryId }) {
      const data = await store.getBundle()
      const note = data.notes.find((n) => n.id === id)
      if (!note) throw new Error('笔记不存在，可能已被删除。')
      const patch = {}
      if (typeof title === 'string' && title.trim()) patch.title = title.trim()
      if (categoryId !== undefined) patch.categoryId = categoryId === 'uncategorized' ? '' : String(categoryId || '')
      const { note: saved } = await store.updateNote(note.id, patch)
      return { ok: true, note: noteSummary(saved, categoryNames(data).get(saved.categoryId)) }
    }
  })

  const listRecordings = tool({
    name: 'lingxi_list_recordings',
    description: '列出灵犀笔记里的录音记录（标题、所属笔记、时长、是否需要补转写、转写文字开头）。可按笔记筛选，按创建时间从新到旧。',
    properties: {
      noteId: stringProp('只看某篇笔记关联的录音，可留空')
    },
    async execute({ noteId }) {
      const data = await store.getBundle()
      const names = categoryNames(data)
      let recordings = [...data.recordings]
      if (noteId) recordings = recordings.filter((r) => r.noteId === noteId)
      recordings.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      return {
        ok: true,
        recordings: recordings.slice(0, 100).map((r) => {
          const note = data.notes.find((n) => n.id === r.noteId)
          return {
            id: r.id,
            title: r.title,
            noteId: r.noteId || '',
            noteTitle: note?.title || '',
            categoryName: note ? (names.get(note.categoryId) || '未分类') : '',
            createdAt: r.createdAt,
            durationMs: r.durationMs,
            status: r.status,
            needsTranscribe: Boolean(r.needsTranscribe),
            hasMinutes: Boolean(r.minutes),
            preview: clip(String(r.transcript || '').replace(/\s+/g, ' '), 200)
          }
        })
      }
    }
  })

  const readRecording = tool({
    name: 'lingxi_read_recording',
    description: '读取一段录音的完整转写文字（最多约 3 万字，超出会注明截断）。id 留空时读取灵犀笔记界面当前的录音。用于会议纪要或录音分析。',
    properties: {
      id: stringProp('录音 id，可留空读取当前录音')
    },
    async execute({ id }) {
      const data = await store.getBundle()
      let rec = id ? data.recordings.find((r) => r.id === id) : data.recordings.find((r) => r.id === context.recordingId)
      if (!rec && !id && context.noteId) {
        rec = [...data.recordings]
          .filter((r) => r.noteId === context.noteId)
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]
      }
      if (!rec) throw new Error('没有找到录音。请先在录音库里选择一段录音。')
      const text = String(rec.transcript || '')
      return {
        ok: true,
        recording: {
          recordingId: rec.id,
          title: rec.title,
          noteId: rec.noteId || '',
          createdAt: rec.createdAt,
          durationMs: rec.durationMs,
          status: rec.status,
          needsTranscribe: Boolean(rec.needsTranscribe),
          transcript: clip(text, 30000),
          truncated: text.length > 30000,
          minutes: clip(String(rec.minutes || ''), 30000),
          minutesTruncated: String(rec.minutes || '').length > 30000
        }
      }
    }
  })

  const saveRecordingMinutes = tool({
    name: 'lingxi_save_recording_minutes',
    description: '保存 AI 生成的会议纪要到一段录音，并写入笔记：默认追加到用户当前打开的笔记（没有当前笔记时新建一篇），内容依次包含干净的录音链接、录音转写文字和会议纪要。提供 noteId 时追加到指定笔记；传 newNote=true 强制新建笔记。相同内容不会重复写入。用于录音纪要生成后用户确认保存时。如果用户要求“插入当前笔记”，调用前必须先调用 lingxi_get_current_context 读取此刻打开的笔记，再把 currentNote.id 作为 noteId 传入，不要沿用对话中之前出现的旧 noteId；如果 currentNote 为空，则不传 noteId。',
    properties: {
      recordingId: stringProp('录音 id'),
      minutes: stringProp('完整的会议纪要正文（Markdown）'),
      noteId: stringProp('可选：保存到已有笔记的 id；留空时优先用用户当前打开的笔记。'),
      newNote: { type: 'boolean', description: '可选：传 true 时新建一篇笔记，不追加到当前笔记。' }
    },
    required: ['recordingId', 'minutes'],
    async execute({ recordingId, minutes, noteId, newNote }) {
      const data = await store.getBundle()
      const recording = data.recordings.find((r) => r.id === recordingId)
      if (!recording) throw new Error('录音不存在，可能已被删除。')
      const cleanMinutes = String(minutes || '').trim()
      if (!cleanMinutes) throw new Error('会议纪要内容不能为空。')
      await store.updateRecording(recording.id, { minutes: cleanMinutes })
      const updatedRecording = { ...recording, minutes: cleanMinutes }
      const link = recordingLinkMarkdown(updatedRecording)
      const block = recordingNoteBlock(updatedRecording, cleanMinutes, updatedRecording.transcript)
      const names = categoryNames(data)
      const targetId = !newNote ? (noteId || context.noteId || '') : ''
      if (targetId) {
        const note = data.notes.find((n) => n.id === targetId)
        if (!note) throw new Error('目标笔记不存在，可能已被删除。')
        const base = String(note.content || '')
        if (base.includes(link)) {
          if (base.includes(cleanMinutes)) {
            await store.updateRecording(recording.id, { noteId: note.id })
            return { ok: true, updated: false, noteId: note.id, title: note.title, message: '目标笔记已经包含这段录音的链接和会议纪要。' }
          }
          const content = `${base}${base.trim() ? '\n\n' : ''}${minutesSection(cleanMinutes)}`
          const { note: saved } = await store.updateNote(note.id, { content })
          await store.updateRecording(recording.id, { noteId: saved.id })
          return { ok: true, updated: true, noteId: saved.id, title: saved.title, note: noteSummary(saved, names.get(saved.categoryId)) }
        }
        const content = `${base}${base.trim() ? '\n\n' : ''}${block}`
        const { note: saved } = await store.updateNote(note.id, { content })
        await store.updateRecording(recording.id, { noteId: saved.id })
        return { ok: true, updated: true, noteId: saved.id, title: saved.title, note: noteSummary(saved, names.get(saved.categoryId)) }
      }
      const title = `${String(recording.title || '录音').replace(/[\[\]\r\n]+/g, ' ').trim() || '录音'} 会议纪要`
      const existing = data.notes.find((n) => n.title === title && n.content === block)
      if (existing) {
        await store.updateRecording(recording.id, { noteId: existing.id })
        return { ok: true, created: false, noteId: existing.id, title: existing.title, note: noteSummary(existing, names.get(existing.categoryId)) }
      }
      const { note } = await store.createNote({ title, content: block, categoryId: '' })
      await store.updateRecording(recording.id, { noteId: note.id })
      return { ok: true, created: true, noteId: note.id, title: note.title, note: noteSummary(note, names.get(note.categoryId)) }
    }
  })

  const updateRecordingMinutes = tool({
    name: 'lingxi_update_recording_minutes',
    description: '把 AI 生成的会议纪要保存到一段录音的“会议纪要”记录中，供录音窗口的“会议纪要”标签页显示；不修改任何笔记。录音停止后自动生成纪要时使用这个工具，然后告诉用户可在录音窗口的“会议纪要”页单独插入笔记。',
    properties: {
      recordingId: stringProp('录音 id'),
      minutes: stringProp('完整的会议纪要正文（Markdown）')
    },
    required: ['recordingId', 'minutes'],
    async execute({ recordingId, minutes }) {
      const data = await store.getBundle()
      const recording = data.recordings.find((r) => r.id === recordingId)
      if (!recording) throw new Error('录音不存在，可能已被删除。')
      const cleanMinutes = String(minutes || '').trim()
      if (!cleanMinutes) throw new Error('会议纪要内容不能为空。')
      await store.updateRecording(recording.id, { minutes: cleanMinutes })
      return { ok: true, recordingId: recording.id, title: recording.title, minutesLength: cleanMinutes.length }
    }
  })

  const insertRecordingToNote = tool({
    name: 'lingxi_insert_recording_to_note',
    description: '把一段录音的干净链接、转写文字（以及已有的会议纪要）插入到用户当前打开的笔记；没有当前笔记时新建笔记。用于“把这个录音插入当前笔记”“把录音链接和文字内容放到笔记里”。不传 noteId 时始终使用此刻打开的笔记（可先用 lingxi_get_current_context 确认）；只有用户明确指定某篇笔记时才传 noteId；已包含该录音链接时不会重复插入。',
    properties: {
      recordingId: stringProp('录音 id，可留空使用当前录音'),
      noteId: stringProp('可选：目标笔记 id；留空时用用户当前打开的笔记。')
    },
    required: [],
    async execute({ recordingId, noteId }) {
      const data = await store.getBundle()
      let recording = recordingId ? data.recordings.find((r) => r.id === recordingId) : data.recordings.find((r) => r.id === context.recordingId)
      if (!recording && !recordingId && context.noteId) {
        recording = [...data.recordings]
          .filter((r) => r.noteId === context.noteId)
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]
      }
      if (!recording) throw new Error('没有找到录音。')
      const link = recordingLinkMarkdown(recording)
      const block = recordingNoteBlock(recording, recording.minutes || '', recording.transcript || '')
      const names = categoryNames(data)
      const targetId = noteId || context.noteId || ''
      if (targetId) {
        const note = data.notes.find((n) => n.id === targetId)
        if (!note) throw new Error('目标笔记不存在，可能已被删除。')
        const base = String(note.content || '')
        if (base.includes(link)) {
          return { ok: true, updated: false, noteId: note.id, title: note.title, message: '目标笔记已包含这段录音链接。' }
        }
        const content = `${base}${base.trim() ? '\n\n' : ''}${block}`
        const { note: saved } = await store.updateNote(note.id, { content })
        await store.updateRecording(recording.id, { noteId: saved.id })
        return { ok: true, updated: true, noteId: saved.id, title: saved.title, note: noteSummary(saved, names.get(saved.categoryId)) }
      }
      const title = `${String(recording.title || '录音').replace(/[\[\]\r\n]+/g, ' ').trim() || '录音'}`
      const { note } = await store.createNote({ title, content: block, categoryId: '' })
      await store.updateRecording(recording.id, { noteId: note.id })
      return { ok: true, created: true, noteId: note.id, title: note.title, note: noteSummary(note, names.get(note.categoryId)) }
    }
  })

  return [
    listNotes,
    searchNotes,
    readNote,
    currentContext,
    listCategories,
    createNote,
    appendNote,
    updateNoteMeta,
    listRecordings,
    readRecording,
    saveRecordingMinutes,
    updateRecordingMinutes,
    insertRecordingToNote
  ]
}
