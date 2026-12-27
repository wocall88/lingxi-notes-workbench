import { LocalSpeechEngine } from './local-speech.js'

const BASE = '/api/lingxi-notes'

class RouteError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers
    }
  })
}

async function readJson(request, maxBytes = 8 * 1024 * 1024) {
  if (request.method === 'GET' || request.method === 'HEAD') return {}
  const raw = await request.text()
  if (raw.length > maxBytes) throw new RouteError('提交的内容过大，请分批处理。', 413)
  if (!raw.trim()) return {}
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    throw new RouteError('请求内容不是有效的 JSON。')
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new RouteError('请求内容格式无效。')
  return body
}

function queryOf(request) {
  return new URL(request.url, 'http://localhost').searchParams
}

function needId(value, label = '标识') {
  const id = String(value || '')
  if (!id) throw new RouteError(`缺少${label}。`)
  return id
}

function wavHeader(dataBytes) {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + dataBytes, 4)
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
  header.writeUInt32LE(dataBytes, 40)
  return header
}

function safeError(error) {
  if (error instanceof RouteError) return { message: error.message, status: error.status }
  const message = error instanceof Error ? error.message : String(error)
  return { message: message || '操作失败。', status: 400 }
}

function safeGet(ctx, name) {
  try {
    if (typeof ctx.get === 'function') return ctx.get(name)
    return ctx[name]
  } catch {
    return undefined
  }
}

function providerRows(value) {
  const rows = Array.isArray(value) ? value : Array.isArray(value?.providers) ? value.providers : []
  return rows.filter((item) => item && typeof item.id === 'string' && item.id)
}

function modelRows(value) {
  const rows = Array.isArray(value) ? value : Array.isArray(value?.models) ? value.models : []
  const models = []
  const seen = new Set()
  for (const item of rows) {
    const id = typeof item?.id === 'string' ? item.id : ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    models.push({
      id,
      name: typeof item?.name === 'string' && item.name.trim() ? item.name.trim() : id
    })
  }
  return models
}

/** List the models BISHENG currently offers, grouped by provider. */
async function listHostModels(ctx) {
  const llm = safeGet(ctx, 'llm')
  if (!llm || typeof llm.listProviders !== 'function') {
    return { providers: [], default: { provider: '', model: '' }, errors: ['当前 BISHENG 没有提供模型列表接口。'] }
  }
  let defaultSelection = null
  try {
    const defaults = safeGet(ctx, 'agentDefaultModel')
    defaultSelection = defaults && typeof defaults.currentSelection === 'function' ? defaults.currentSelection() : null
  } catch {
    defaultSelection = null
  }
  const fallbackDefault = {
    provider: typeof defaultSelection?.provider === 'string' ? defaultSelection.provider : '',
    model: typeof defaultSelection?.model === 'string' ? defaultSelection.model : ''
  }
  let providerList
  try {
    providerList = providerRows(await llm.listProviders())
  } catch (error) {
    return { providers: [], default: fallbackDefault, errors: [error instanceof Error ? error.message : String(error)] }
  }
  const results = await Promise.all(providerList.map(async (provider) => {
    const id = provider.id
    const name = (typeof provider.name === 'string' && provider.name)
      || (typeof provider.displayName === 'string' && provider.displayName)
      || id
    try {
      if (typeof llm.listModels !== 'function') {
        return { provider: id, name, models: [], error: '当前 BISHENG 不支持列出模型。' }
      }
      return { provider: id, name, models: modelRows(await llm.listModels(id)), error: '' }
    } catch (error) {
      return { provider: id, name, models: [], error: error instanceof Error ? error.message : String(error) }
    }
  }))
  const providers = results
    .filter((item) => item.models.length)
    .map(({ provider, name, models }) => ({ provider, name, models }))
  if (fallbackDefault.provider) {
    providers.sort((left, right) => Number(right.provider === fallbackDefault.provider) - Number(left.provider === fallbackDefault.provider))
  }
  return {
    providers,
    default: fallbackDefault,
    errors: results.filter((item) => item.error).map((item) => `${item.name}：${item.error}`)
  }
}

export function registerRoutes(ctx, store, asr, context, localSpeech) {
  const routes = new Map()

  function route(path, method, handler) {
    let entry = routes.get(path)
    if (!entry) {
      entry = { handlers: {} }
      routes.set(path, entry)
    }
    entry.handlers[method] = handler
  }

  route('/data', 'GET', async () => jsonResponse(await store.getBundle()))

  route('/note/create', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse(await store.createNote(body))
  })
  route('/note/save', 'POST', async (request) => {
    const body = await readJson(request)
    const id = needId(body.id, '笔记标识')
    const patch = {}
    if (typeof body.title === 'string') patch.title = body.title
    if (typeof body.content === 'string') patch.content = body.content
    if (body.categoryId !== undefined) patch.categoryId = String(body.categoryId || '')
    return jsonResponse(await store.updateNote(id, patch))
  })
  route('/note/delete', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse(await store.deleteNote(needId(body.id, '笔记标识')))
  })

  route('/category/create', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse(await store.createCategory(body.name))
  })
  route('/category/rename', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse(await store.renameCategory(needId(body.id, '分类标识'), body.name))
  })
  route('/category/delete', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse(await store.deleteCategory(needId(body.id, '分类标识')))
  })

  route('/settings', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse({ settings: await store.updateSettings(body.asr || body) })
  })

  const resolveLocalSpeech = () => {
    if (localSpeech && typeof localSpeech.snapshot === 'function') return localSpeech
    return new LocalSpeechEngine({
      getService: () => safeGet(ctx, 'speechToText'),
      getPluginManager: () => safeGet(ctx, 'pluginManager')
    })
  }

  route('/local-speech/status', 'GET', async () => {
    try {
      return jsonResponse({ local: resolveLocalSpeech().snapshot() })
    } catch (error) {
      return jsonResponse({
        local: {
          available: false,
          ready: false,
          serviceAvailable: false,
          providerId: '',
          label: '本地离线转写',
          model: '',
          phase: 'failed',
          busy: false,
          reason: error instanceof Error ? error.message : String(error),
          providers: []
        }
      })
    }
  })

  route('/local-speech/prepare', 'POST', async () => {
    const engine = resolveLocalSpeech()
    try {
      const local = await engine.prepare()
      return jsonResponse({ ok: true, local })
    } catch (error) {
      return jsonResponse({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        local: engine.snapshot()
      })
    }
  })

  route('/settings/ai', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse({ settings: await store.updateAiSettings(body) })
  })

  route('/models', 'GET', async () => jsonResponse(await listHostModels(ctx)))

  route('/models/apply', 'POST', async (request) => {
    const body = await readJson(request)
    const sessionId = needId(body.sessionId, '会话标识')
    const provider = String(body.provider || '').trim()
    const model = String(body.model || '').trim()
    if (!provider || !model) throw new RouteError('缺少模型标识。')
    const controller = safeGet(ctx, 'sessionController')
    if (!controller || typeof controller.selectModel !== 'function') {
      return jsonResponse({ ok: false, error: '当前 BISHENG 不支持在服务端切换会话模型。' })
    }
    const reasoningEffort = typeof body.reasoningEffort === 'string' && body.reasoningEffort.trim()
      ? body.reasoningEffort.trim()
      : undefined
    try {
      const result = await controller.selectModel({
        sessionId,
        provider,
        model,
        ...(reasoningEffort ? { reasoningEffort } : {})
      })
      return jsonResponse({ ok: true, selected: result?.selected || { provider, model } })
    } catch (error) {
      return jsonResponse({ ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  })

  route('/export', 'GET', async () => {
    const data = await store.exportAll()
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
    return jsonResponse(data, 200, {
      'content-disposition': `attachment; filename="lingxi-notes-${stamp}.json"`
    })
  })
  route('/import', 'POST', async (request) => {
    const body = await readJson(request, 64 * 1024 * 1024)
    const summary = await store.importData(body.data || body)
    return jsonResponse({ ok: true, summary, bundle: await store.getBundle() })
  })

  route('/context', 'POST', async (request) => {
    const body = await readJson(request)
    context.noteId = typeof body.noteId === 'string' ? body.noteId : ''
    context.recordingId = typeof body.recordingId === 'string' ? body.recordingId : ''
    return jsonResponse({ ok: true })
  })

  route('/recording/start', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse({ recording: await asr.startRecording({ title: body.title, noteId: body.noteId }) })
  })
  route('/recording/continue', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse({ recording: await asr.continueRecording(needId(body.id, '录音标识')) })
  })
  route('/recording/stop', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse({ recording: await asr.stop(needId(body.id, '录音标识')) })
  })
  route('/recording/transcribe', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse({ recording: await asr.transcribe(needId(body.id, '录音标识')) })
  })
  route('/recording/delete', 'POST', async (request) => {
    const body = await readJson(request)
    return jsonResponse(await asr.deleteRecording(needId(body.id, '录音标识')))
  })
  route('/recording/rename', 'POST', async (request) => {
    const body = await readJson(request)
    const id = needId(body.id, '录音标识')
    const title = String(body.title || '').trim()
    if (!title) throw new RouteError('录音标题不能为空。')
    const result = await store.updateRecording(id, { title })
    if (!result) throw new RouteError('录音不存在。')
    return jsonResponse(result)
  })
  route('/recording/state', 'GET', async (request) => {
    const id = needId(queryOf(request).get('id'), '录音标识')
    return jsonResponse({ recording: await asr.getState(id) })
  })
  route('/recording/audio', 'POST', async (request) => {
    const query = queryOf(request)
    const id = needId(query.get('id'), '录音标识')
    const rawOffset = query.get('offset')
    let offset
    if (rawOffset !== null && rawOffset !== '') {
      offset = Number(rawOffset)
      if (!Number.isFinite(offset) || offset < 0) throw new RouteError('音频位置参数无效。')
    }
    const ab = await request.arrayBuffer()
    if (ab.byteLength > 1024 * 1024) throw new RouteError('单次音频数据过大。', 413)
    const result = await asr.appendAudio(id, Buffer.from(ab), offset)
    return jsonResponse(result)
  })
  route('/recording/audio', 'GET', async (request) => {
    const id = needId(queryOf(request).get('id'), '录音标识')
    const rec = await store.getRecording(id)
    if (!rec) throw new RouteError('录音不存在。', 404)
    let data
    try {
      data = await (await import('node:fs/promises')).readFile(store.pcmPath(id))
    } catch {
      throw new RouteError('这段录音没有可播放的音频文件。', 404)
    }
    if (!data.length) throw new RouteError('这段录音还没有音频内容。', 404)
    const body = Buffer.concat([wavHeader(data.length), data])
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'audio/wav',
        'content-length': String(body.length),
        'cache-control': 'no-store'
      }
    })
  })

  for (const [path, entry] of routes) {
    ctx.connection.fetch.register({
      path: `${BASE}${path}`,
      methods: Object.keys(entry.handlers),
      requestBody: 'buffered',
      async fetch(request) {
        await store.ensureReady()
        try {
          const handler = entry.handlers[request.method]
          if (!handler) return jsonResponse({ error: '不支持的请求方法。' }, 405)
          return await handler(request, request.signal)
        } catch (error) {
          const mapped = safeError(error)
          if (mapped.status >= 500) console.error('[lingxi-notes] 请求失败', error)
          return jsonResponse({ error: mapped.message, message: mapped.message }, mapped.status)
        }
      }
    })
  }
}
