import Schema from '@deepseek-ai/schemastery'
import { NoteStore } from './store.js'
import { AsrManager } from './asr.js'
import { LocalSpeechEngine } from './local-speech.js'
import { registerRoutes } from './api.js'
import { createTools } from './tools.js'

export const name = 'lingxi-notes'
export const inject = ['connection', 'tools']
export const Config = Schema.object({
  root: Schema.string().required()
})

export function apply(ctx, config) {
  const store = new NoteStore(config.root)
  // The speech-to-text service comes from BISHENG's optional "语音输入" bundle;
  // read it lazily so the notes workbench loads even when that bundle is off.
  const optional = (name) => {
    try {
      return typeof ctx.get === 'function' ? ctx.get(name) : ctx[name]
    } catch {
      return undefined
    }
  }
  const localSpeech = new LocalSpeechEngine({
    getService: () => optional('speechToText'),
    getPluginManager: () => optional('pluginManager')
  })
  const asr = new AsrManager(store, { localSpeech })
  const context = { noteId: '', recordingId: '' }

  registerRoutes(ctx, store, asr, context, localSpeech)
  for (const definition of createTools(store, context)) {
    ctx.tools.register(definition)
  }

  ctx.effect(() => () => {
    asr.dispose()
  })

  store.ensureReady()
    .then(() => ctx.logger?.info?.('[lingxi-notes] 灵犀笔记已就绪', config.root))
    .catch((error) => {
      console.error('[lingxi-notes] 数据目录初始化失败', error)
    })
}
