import test from 'node:test'
import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function flatten(children, out = []) {
  for (const child of children) {
    if (Array.isArray(child)) flatten(child, out)
    else if (child === null || child === undefined || child === false || child === true) continue
    else out.push(child)
  }
  return out
}

async function loadMarkdown() {
  const source = await fs.readFile(path.join(root, 'lib/client.js'), 'utf8')
  let definition = null
  const sandbox = { window: { __ModuleLoader__: { load(def) { definition = def } } } }
  vm.runInNewContext(source, sandbox, { filename: 'lib/client.js' })
  assert.ok(definition, '客户端模块应通过 __ModuleLoader__ 注册')
  const React = {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children: flatten(children) }
    },
    Fragment: 'Fragment',
    Component: class { constructor(props) { this.props = props } },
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
  assert.ok(mod.markdown && typeof mod.markdown.render === 'function')
  return mod.markdown
}

function textOf(node) {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node.type === 'br') return '\n'
  return (node.children || []).map(textOf).join('')
}

function nodesOf(tree, predicate, out = []) {
  if (!tree) return out
  if (Array.isArray(tree)) {
    for (const item of tree) nodesOf(item, predicate, out)
    return out
  }
  if (typeof tree === 'object' && tree.type) {
    if (predicate(tree)) out.push(tree)
    for (const child of tree.children || []) nodesOf(child, predicate, out)
  }
  return out
}

const byType = (tree, type) => nodesOf(tree, (node) => node.type === type)

test('markdown renderer renders headings, paragraphs and inline styles', async () => {
  const md = await loadMarkdown()
  const tree = md.render('# 标题一\n\n正文 **加粗** 和 *斜体* 以及 ~~删除~~ 和 `代码`。\n第二行\n\n### 三级标题')
  assert.equal(tree[0].type, 'h1')
  assert.equal(textOf(tree[0]), '标题一')
  assert.equal(tree[1].type, 'p')
  assert.equal(textOf(byType(tree[1], 'strong')[0]), '加粗')
  assert.equal(textOf(byType(tree[1], 'em')[0]), '斜体')
  assert.equal(textOf(byType(tree[1], 'del')[0]), '删除')
  assert.equal(textOf(byType(tree[1], 'code')[0]), '代码')
  assert.equal(byType(tree[1], 'br').length, 1)
  assert.equal(textOf(tree[1]), '正文 加粗 和 斜体 以及 删除 和 代码。\n第二行')
  assert.equal(tree[2].type, 'h3')
  assert.equal(textOf(tree[2]), '三级标题')

  const setext = md.render('标题二\n===')
  assert.equal(setext[0].type, 'h1')
  assert.equal(textOf(setext[0]), '标题二')
})

test('markdown renderer renders lists, nested lists, task lists and quotes', async () => {
  const md = await loadMarkdown()
  const nested = md.render('- 第一项\n- 第二项\n  - 子项甲\n  - 子项乙')
  const ul = byType(nested, 'ul')
  assert.equal(ul.length, 2)
  assert.equal(byType(nested, 'li').length, 4)
  assert.equal(textOf(byType(nested, 'li')[0]), '第一项')
  assert.equal(textOf(byType(nested, 'li')[1]), '第二项子项甲子项乙')

  const ordered = md.render('3. 第三项\n4. 第四项')
  assert.equal(ordered[0].type, 'ol')
  assert.equal(ordered[0].props.start, 3)
  assert.equal(textOf(byType(ordered, 'li')[1]), '第四项')

  const tasks = md.render('- [x] 已完成\n- [ ] 待完成')
  const boxes = byType(tasks, 'input')
  assert.equal(boxes.length, 2)
  assert.equal(boxes[0].props.checked, true)
  assert.equal(boxes[1].props.checked, false)
  assert.equal(textOf(tasks).trim(), '已完成待完成')

  const quote = md.render('> 引用第一行\n> 引用第二行')
  assert.equal(quote[0].type, 'blockquote')
  assert.match(textOf(quote[0]), /引用第一行\s*引用第二行/)
})

test('markdown renderer renders code blocks, tables, horizontal rules and images', async () => {
  const md = await loadMarkdown()
  const tree = md.render('```js\nconst a = 1\n\nconst b = 2\n```\n\n---\n\n| 名称 | 状态 | 备注 |\n| --- | :---: | ---: |\n| 甲 | 完成 | 无 |\n| 乙 | 进行中 | **重要** |')
  const pre = byType(tree, 'pre')[0]
  assert.ok(pre)
  assert.equal(textOf(pre), 'const a = 1\n\nconst b = 2')
  assert.equal(byType(tree, 'hr').length, 1)
  const table = byType(tree, 'table')[0]
  assert.ok(table)
  assert.equal(byType(table, 'th').length, 3)
  assert.equal(byType(table, 'td').length, 6)
  assert.equal(textOf(byType(table, 'th')[1]), '状态')
  assert.equal(byType(table, 'td')[1].props.style.textAlign, 'center')
  assert.equal(byType(table, 'td')[2].props.style.textAlign, 'right')
  assert.equal(textOf(byType(table, 'strong')[0]), '重要')

  const image = md.render('![示例](https://example.com/a.png)')
  assert.equal(byType(image, 'img')[0].props.src, 'https://example.com/a.png')
  const unsafeImage = md.render('![本地](file:///etc/passwd)')
  assert.equal(byType(unsafeImage, 'img').length, 0)
  assert.match(textOf(unsafeImage), /本地/)
})

test('markdown renderer keeps recording links clickable and rejects unsafe link schemes', async () => {
  const md = await loadMarkdown()
  const opened = []
  const tree = md.render('[录音：周会](lingxi-recording://rec_abc123) 和 [官网](https://example.com/a?b=1)', {
    openRecording: (id) => opened.push(id)
  })
  const button = byType(tree, 'button')[0]
  assert.ok(button)
  assert.equal(textOf(button), '录音：周会')
  button.props.onClick()
  assert.deepEqual(opened, ['rec_abc123'])
  const anchor = byType(tree, 'a').find((node) => node.props.href === 'https://example.com/a?b=1')
  assert.ok(anchor)
  assert.equal(anchor.props.target, '_blank')

  const unsafe = md.render('[点我](javascript:alert(1))')
  assert.equal(byType(unsafe, 'a').length, 0)
  assert.match(textOf(unsafe), /点我/)
  assert.match(textOf(unsafe), /javascript:alert\(1\)/)

  const bare = md.render('访问 https://example.com/x。然后继续')
  const bareAnchor = byType(bare, 'a')[0]
  assert.equal(bareAnchor.props.href, 'https://example.com/x')
  assert.equal(textOf(bare), '访问 https://example.com/x。然后继续')
})

test('markdown renderer preserves ordinary text and never injects HTML', async () => {
  const md = await loadMarkdown()
  const tree = md.render('<script>alert(1)</script> 与 <b>标签</b>\n\nsnake_case_name 和 2 * 3 * 4')
  assert.equal(byType(tree, 'script').length, 0)
  assert.equal(byType(tree, 'b').length, 0)
  assert.match(textOf(tree), /<script>alert\(1\)<\/script>/)
  assert.match(textOf(tree), /snake_case_name 和 2 \* 3 \* 4/)
  assert.equal(byType(tree, 'em').length, 0)

  const recordingMarkup = md.render('[录音：标题](lingxi-recording://rec_1)')
  assert.equal(byType(recordingMarkup, 'button').length, 1)
})
