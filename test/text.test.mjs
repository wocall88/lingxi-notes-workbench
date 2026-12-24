import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanText, nanoSentences, parseNanoItem, mergeTwoPassOffline, joinOverlap, buildAsrUrl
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
  assert.equal(committed, '第一句。第二句。')

  let cumulative = ''
  cumulative = mergeTwoPassOffline(cumulative, '第一句。')
  cumulative = mergeTwoPassOffline(cumulative, '第一句。第二句。')
  assert.equal(cumulative, '第一句。第二句。')
  cumulative = mergeTwoPassOffline(cumulative, '第二句。')
  assert.equal(cumulative, '第一句。第二句。')
})

test('joinOverlap joins reconnect ranges without repeating the overlap', () => {
  assert.equal(joinOverlap('今天开会', '开会讨论排期'), '今天开会讨论排期')
  assert.equal(joinOverlap('第一句。', '第一句。第二句。'), '第一句。第二句。')
  assert.equal(joinOverlap('', 'abc'), 'abc')
  assert.equal(joinOverlap('abc', ''), 'abc')
})

test('buildAsrUrl keeps existing token and sets configured token', () => {
  assert.equal(buildAsrUrl('wss://host:10095/', 'tk'), 'wss://host:10095/?token=tk')
  assert.equal(buildAsrUrl('wss://host:10095/?token=old', 'new'), 'wss://host:10095/?token=new')
  assert.equal(buildAsrUrl('wss://host:10095/?token=old', ''), 'wss://host:10095/?token=old')
  assert.throws(() => buildAsrUrl('http://host', ''))
})
