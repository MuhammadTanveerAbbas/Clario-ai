import test from 'node:test'
import assert from 'node:assert/strict'
import { formatTranscriptParts } from '../src/lib/transcript.ts'
import { extractVideoId } from '../src/lib/youtube-url.ts'

test('empty transcript parts produce an empty string', () => {
  assert.equal(formatTranscriptParts([]), '')
  assert.equal(formatTranscriptParts(['', '   ']), '')
})

test('decodes entities and collapses whitespace', () => {
  const out = formatTranscriptParts(['Tom &amp; Jerry', 'say   hi'])
  assert.equal(out, 'Tom & Jerry say hi')
})

test('groups sentences into paragraphs of three', () => {
  const text = 'One. Two. Three. Four. Five.'
  const out = formatTranscriptParts([text])
  assert.equal(out, 'One. Two. Three.\n\nFour. Five.')
})

test('extracts video ids from every supported YouTube URL shape', () => {
  const id = 'dQw4w9WgXcQ'
  const urls = [
    `https://www.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/watch?feature=share&v=${id}`,
    `https://youtu.be/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/live/${id}`,
    `https://m.youtube.com/watch?v=${id}`,
    id,
  ]
  for (const url of urls) {
    assert.equal(extractVideoId(url), id, url)
  }
})

test('rejects invalid YouTube URLs', () => {
  for (const bad of ['', 'https://vimeo.com/123', 'https://youtube.com/watch?v=short', 'not a url']) {
    assert.equal(extractVideoId(bad), null, bad)
  }
})
