import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { registerRoutes } from '../dsh/api.js'
import { NoteStore } from '../dsh/store.js'

async function setup(services = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lx-api-'))
  const store = new NoteStore(dir)
  const registered = []
  const ctx = {
    get: (name) => services[name],
    connection: { fetch: { register(definition) { registered.push(definition) } } }
  }
  registerRoutes(ctx, store, {}, { noteId: '', recordingId: '' })
  const byPath = new Map(registered.map((definition) => [definition.path, definition]))
  const call = async (routePath, method = 'GET', body) => {
    const definition = byPath.get(`/api/lingxi-notes${routePath}`)
    assert.ok(definition, `未注册路由 ${routePath}`)
    const request = new Request(`http://localhost/api/lingxi-notes${routePath}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } })
    })
    const res = await definition.fetch(request)
    return { status: res.status, data: await res.json() }
  }
  return { dir, call }
}

test('model list route groups providers and models from the host LLM registry', async () => {
  const { dir, call } = await setup({
    llm: {
      listProviders: async () => [
        { id: 'bisheng-enterprise', name: 'BISHENG 企业模型' },
        { id: 'broken', name: 'Broken' }
      ],
      listModels: async (provider) => {
        if (provider === 'broken') throw new Error('provider offline')
        return [{ id: 'bisheng:9', name: 'bisheng 9' }, { id: 'bisheng:2' }]
      }
    },
    agentDefaultModel: { currentSelection: () => ({ provider: 'bisheng-enterprise', model: 'bisheng:2' }) }
  })
  try {
    const { status, data } = await call('/models')
    assert.equal(status, 200)
    assert.equal(data.providers.length, 1)
    assert.equal(data.providers[0].provider, 'bisheng-enterprise')
    assert.equal(data.providers[0].name, 'BISHENG 企业模型')
    assert.deepEqual(data.providers[0].models.map((m) => m.id), ['bisheng:9', 'bisheng:2'])
    assert.equal(data.providers[0].models[1].name, 'bisheng:2')
    assert.deepEqual(data.default, { provider: 'bisheng-enterprise', model: 'bisheng:2' })
    assert.equal(data.errors.length, 1)
    assert.match(data.errors[0], /Broken：provider offline/)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('model list route reports a missing host LLM registry instead of failing', async () => {
  const { dir, call } = await setup({})
  try {
    const { status, data } = await call('/models')
    assert.equal(status, 200)
    assert.deepEqual(data.providers, [])
    assert.equal(data.errors.length, 1)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('model apply route switches the session model through the session controller', async () => {
  const calls = []
  const { dir, call } = await setup({
    sessionController: {
      selectModel: async (request) => {
        calls.push(request)
        return { selected: { provider: request.provider, model: request.model } }
      }
    }
  })
  try {
    const { status, data } = await call('/models/apply', 'POST', { sessionId: 's1', provider: 'p', model: 'm' })
    assert.equal(status, 200)
    assert.equal(data.ok, true)
    assert.deepEqual(data.selected, { provider: 'p', model: 'm' })
    assert.equal(calls.length, 1)
    assert.equal(calls[0].sessionId, 's1')
    assert.equal(calls[0].reasoningEffort, undefined)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('model apply route surfaces failures and validates input', async () => {
  const failing = await setup({
    sessionController: { selectModel: async () => { throw new Error('session/model-unavailable') } }
  })
  try {
    const failed = await failing.call('/models/apply', 'POST', { sessionId: 's1', provider: 'p', model: 'm' })
    assert.equal(failed.status, 200)
    assert.equal(failed.data.ok, false)
    assert.match(failed.data.error, /model-unavailable/)
    const invalid = await failing.call('/models/apply', 'POST', { sessionId: 's1', provider: '', model: 'm' })
    assert.equal(invalid.status, 400)
  } finally {
    await fs.rm(failing.dir, { recursive: true, force: true })
  }

  const missing = await setup({})
  try {
    const res = await missing.call('/models/apply', 'POST', { sessionId: 's1', provider: 'p', model: 'm' })
    assert.equal(res.status, 200)
    assert.equal(res.data.ok, false)
    assert.match(res.data.error, /不支持/)
    const noSession = await missing.call('/models/apply', 'POST', { provider: 'p', model: 'm' })
    assert.equal(noSession.status, 400)
  } finally {
    await fs.rm(missing.dir, { recursive: true, force: true })
  }
})

test('local speech status route reports the host voice-input provider', async () => {
  const { service, calls } = {
    service: {
      snapshot: () => ({
        providers: [{
          id: 'sensevoice-local',
          name: 'SenseVoiceSmall',
          location: 'host-local',
          languages: ['auto', 'zh', 'en'],
          preparation: { phase: 'ready' }
        }]
      }),
      prepare: (id) => { calls.prepare.push(id) },
      resolve: () => { throw new Error('not used') },
      transcribe: async () => { throw new Error('not used') }
    },
    calls: { prepare: [] }
  }
  const { dir, call } = await setup({ speechToText: service })
  try {
    const status = await call('/local-speech/status')
    assert.equal(status.status, 200)
    assert.equal(status.data.local.available, true)
    assert.equal(status.data.local.ready, true)
    assert.equal(status.data.local.providerId, 'sensevoice-local')
    assert.equal(status.data.local.label, 'SenseVoiceSmall')
    const prepared = await call('/local-speech/prepare', 'POST')
    assert.equal(prepared.status, 200)
    assert.equal(prepared.data.ok, true)
    assert.deepEqual(calls.prepare, ['sensevoice-local'])
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('local speech routes explain a missing voice-input service', async () => {
  const { dir, call } = await setup({})
  try {
    const status = await call('/local-speech/status')
    assert.equal(status.status, 200)
    assert.equal(status.data.local.available, false)
    assert.equal(status.data.local.serviceAvailable, false)
    assert.match(status.data.local.reason, /语音输入/)
    const prepared = await call('/local-speech/prepare', 'POST')
    assert.equal(prepared.status, 200)
    assert.equal(prepared.data.ok, false)
    assert.match(prepared.data.error, /语音输入/)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('local speech prepare enables the voice-input bundle through the plugin manager when needed', async () => {
  const enabled = []
  const { dir, call } = await setup({
    pluginManager: {
      setBundleEnabled: async (bundle, value) => {
        enabled.push([bundle, value])
        return { application: 'restart-required' }
      }
    }
  })
  try {
    const res = await call('/local-speech/prepare', 'POST')
    assert.equal(res.status, 200)
    assert.equal(res.data.ok, true)
    assert.equal(res.data.local.restartRequired, true)
    assert.deepEqual(enabled, [['@deepseek-ai/dsh-experimental-voice-input-bundle', true]])
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})
