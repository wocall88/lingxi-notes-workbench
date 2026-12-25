import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanText, nanoSentences, parseNanoItem, mergeTwoPassOffline, joinOverlap, joinNanoTranscripts,
  joinTwoPassTranscripts, formatTwoPassTranscript, buildAsrUrl
} from '../dsh/asr.js'

test('cleanText removes model markers and duplicate punctuation', () => {
  assert.equal(cleanText('<|zh|><|HAPPY|>今天开会呢。，我们下周再议。'), '今天开会呢，我们下周再议。')
  assert.equal(cleanText('  你好   世界  '), '你好 世界')
  assert.equal(cleanText('<|zh|>'), '')
})

test('nanoSentences accepts array, object map and top-level array', () => {
  assert.equal(nanoSentences({ sentences: [{ text: 'a' }] }).length, 1)
  assert.equal(nanoSentences({ sentences: { 0: { text: 'a' }, 1: { text: 'b' } } }).length, 2)
  assert.equal(nanoSentences([{ text: 'a' }]).length, 1)
  assert.equal(nanoSentences(undefined).length, 0)
})

test('parseNanoItem tolerates strings and numeric strings', () => {
  assert.deepEqual(parseNanoItem(' 你好。 '), { text: '你好。' })
  assert.deepEqual(parseNanoItem({ text: '你好', start: '1840', end: '4020', spk: '1' }), {
    text: '你好', start: 1840, end: 4020, spk: 1
  })
  assert.equal(parseNanoItem({ text: '' }), null)
  assert.deepEqual(parseNanoItem({ text: '好', start_ms: 10 }), { text: '好', start: 10 })
})

test('mergeTwoPassOffline supports incremental and cumulative servers', () => {
  let committed = ''
  committed = mergeTwoPassOffline(committed, '第一句。')
  committed = mergeTwoPassOffline(committed, '第二句。')
  assert.equal(committed, '第一句。\n第二句。')

  let cumulative = ''
  cumulative = mergeTwoPassOffline(cumulative, '第一句。')
  cumulative = mergeTwoPassOffline(cumulative, '第一句。第二句。')
  assert.equal(cumulative, '第一句。\n第二句。')
  cumulative = mergeTwoPassOffline(cumulative, '第二句。')
  assert.equal(cumulative, '第一句。\n第二句。')

  // A reconnected stream may re-recognize the tail of already committed text.
  let overlap = mergeTwoPassOffline('第一句。第二句。第三句。', '第二句。第三句。第四句。')
  assert.equal(overlap, '第一句。\n第二句。\n第三句。\n第四句。')
})

test('2pass transcript splits utterances into sentences and moves leading punctuation', () => {
  let live = ''
  for (const segment of [
    '啊，为了他好',
    '，是他自己有尊严，不向我伸手要钱',
    '，他真赢，我。随时转账',
    '，我平时带他吃喝玩乐，花的钱比你给他花的多得多',
    '。至于社团'
  ]) live = mergeTwoPassOffline(live, segment)
  assert.equal(live, [
    '啊，为了他好，',
    '是他自己有尊严，不向我伸手要钱，',
    '他真赢，我。',
    '随时转账，',
    '我平时带他吃喝玩乐，花的钱比你给他花的多得多。',
    '至于社团'
  ].join('\n'))
  assert.equal(formatTwoPassTranscript('第一句。 第二句？第三句！末尾'), '第一句。\n第二句？\n第三句！\n末尾')
  assert.equal(formatTwoPassTranscript('。，'), '')
  assert.equal(joinTwoPassTranscripts('第一句。\n第二句。', '第二句。\n第三句。'), '第一句。\n第二句。\n第三句。')
  assert.equal(joinTwoPassTranscripts('前文', '，后文。下一句。'), '前文，\n后文。\n下一句。')
})

test('joinOverlap joins reconnect ranges without repeating the overlap', () => {
  assert.equal(joinOverlap('今天开会', '开会讨论排期'), '今天开会讨论排期')
  assert.equal(joinOverlap('第一句。', '第一句。第二句。'), '第一句。第二句。')
  assert.equal(joinOverlap('', 'abc'), 'abc')
  assert.equal(joinOverlap('abc', ''), 'abc')
  // Long overlapping ranges (more than the old 40-char limit) also merge cleanly.
  const longTail = '这是一段很长的已经识别过的文字用来验证重连边界不会重复追加内容第二句'
  assert.equal(joinOverlap(longTail, `已经识别过的文字用来验证重连边界不会重复追加内容第二句${'和后续内容'.repeat(12)}`), `${longTail}${'和后续内容'.repeat(12)}`)
})

test('joinNanoTranscripts keeps prior lines and drops a repeated boundary line', () => {
  assert.equal(joinNanoTranscripts('发言人1：第一句。', '发言人1：第二句。'), '发言人1：第一句。\n发言人1：第二句。')
  assert.equal(
    joinNanoTranscripts('发言人1：第一句。\n发言人1：第二句。', '发言人1：第二句。\n发言人1：第三句。'),
    '发言人1：第一句。\n发言人1：第二句。\n发言人1：第三句。'
  )
  assert.equal(joinNanoTranscripts('', '发言人1：第一句。'), '发言人1：第一句。')
  assert.equal(joinNanoTranscripts('发言人1：第一句。', ''), '发言人1：第一句。')
})

test('buildAsrUrl keeps existing token and sets configured token', () => {
  assert.equal(buildAsrUrl('wss://host:10095/', 'tk'), 'wss://host:10095/?token=tk')
  assert.equal(buildAsrUrl('wss://host:10095/?token=old', 'new'), 'wss://host:10095/?token=new')
  assert.equal(buildAsrUrl('wss://host:10095/?token=old', ''), 'wss://host:10095/?token=old')
  assert.throws(() => buildAsrUrl('http://host', ''))
})
