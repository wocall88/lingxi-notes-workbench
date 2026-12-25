import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

async function loadEditorSync() {
  const source = await fs.readFile(path.join(root, 'lib/client.js'), 'utf8')
  let definition = null
  const sandbox = { window: { __ModuleLoader__: { load(def) { definition = def } } } }
  vm.runInNewContext(source, sandbox, { filename: 'lib/client.js' })
  assert.ok(definition)
  const React = {
    createElement() { return null },
    Fragment: 'Fragment',
    Component: class {},
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {},
    useRef: (value) => ({ current: value }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn
  }
  const mod = definition.factory((name) => {
    if (name === 'react') return React
    throw new Error(`unexpected require: ${name}`)
  })
  assert.ok(mod.editorSync && typeof mod.editorSync.reconcile === 'function')
  return mod.editorSync.reconcile
}

test('external append refreshes a clean editor immediately', async () => {
  const reconcile = await loadEditorSync()
  const note = { id: 'n1', title: '会议记录', content: '原内容\n\n新增纪要', categoryId: '' }
  const result = reconcile({
    current: { title: '会议记录', content: '原内容', categoryId: '' },
    base: { id: 'n1', title: '会议记录', content: '原内容', categoryId: '' },
    note,
    dirty: false
  })
  assert.equal(result.action, 'apply')
  assert.match(result.toast, /已刷新/)
})

test('unchanged server snapshot and already-synced editor produce no action or toast', async () => {
  const reconcile = await loadEditorSync()
  const base = { id: 'n1', title: '记录', content: '内容', categoryId: '' }
  assert.equal(reconcile({ current: base, base, note: { ...base }, dirty: false }).action, 'none')
  const same = reconcile({
    current: base,
    base: { id: '', title: '', content: '', categoryId: '' },
    note: { ...base },
    dirty: false
  })
  assert.equal(same.action, 'none')
  assert.equal(same.toast, undefined)
})

test('unsaved local typing is preserved and an append-only AI update is merged', async () => {
  const reconcile = await loadEditorSync()
  const base = { id: 'n1', title: '记录', content: '原内容', categoryId: '' }
  const result = reconcile({
    current: { title: '记录', content: '原内容\n我补充的一句', categoryId: '' },
    base,
    note: { id: 'n1', title: '记录', content: '原内容\n\nAI 新增内容', categoryId: '' },
    dirty: true
  })
  assert.equal(result.action, 'merge')
  assert.equal(result.content, '原内容\n我补充的一句\n\nAI 新增内容')
  assert.match(result.toast, /已合并/)
})

test('conflicting external rewrite does not overwrite unsaved local edits', async () => {
  const reconcile = await loadEditorSync()
  const base = { id: 'n1', title: '记录', content: '原内容', categoryId: '' }
  const result = reconcile({
    current: { title: '记录', content: '原内容\n我的修改', categoryId: '' },
    base,
    note: { id: 'n1', title: '记录', content: '完全不同的内容', categoryId: '' },
    dirty: true
  })
  assert.equal(result.action, 'conflict')
  assert.equal(result.content, undefined)
  assert.match(result.toast, /暂未覆盖/)
})

test('external title update on a clean editor is applied', async () => {
  const reconcile = await loadEditorSync()
  const result = reconcile({
    current: { title: '旧标题', content: '内容', categoryId: '' },
    base: { id: 'n1', title: '旧标题', content: '内容', categoryId: '' },
    note: { id: 'n1', title: '新标题', content: '内容', categoryId: '' },
    dirty: false
  })
  assert.equal(result.action, 'apply')
})
