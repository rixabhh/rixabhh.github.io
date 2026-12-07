import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSentenceCandidates,
  evaluateQuota,
  findSemanticMatch,
  normalizeEmbedding,
  parseSentenceSelection,
  redactQuestion,
  selectFallbackSentences,
  validateChunkIds,
  validateQuestion,
  validateSentenceIds,
} from '../src/core.mjs';

test('redacts contact and credential data without damaging ordinary questions', () => {
  const scrubbed = redactQuestion("I'm looking for roles. My name is Rishabh Singh; email me at rishabh@example.com; password=secret123.");
  assert.match(scrubbed, /looking for roles/i);
  assert.doesNotMatch(scrubbed, /Rishabh Singh|rishabh@example\.com|secret123/);
  assert.match(scrubbed, /\[NAME\]|\[EMAIL\]|\[SECRET\]/);
});

test('validates question size and candidate identifier boundaries', () => {
  assert.equal(validateQuestion('  ').ok, false);
  assert.equal(validateQuestion('x'.repeat(501)).ok, false);
  assert.equal(validateQuestion('What has he shipped?').ok, true);
  assert.deepEqual(validateChunkIds(['work-case-study-1']), ['work-case-study-1']);
  assert.deepEqual(validateChunkIds(['../../secret']), []);
  assert.deepEqual(validateSentenceIds(['work-case-study-1::0']), ['work-case-study-1::0']);
  assert.deepEqual(validateSentenceIds(['work-case-study-1::0', 'work-case-study-1::0']), []);
});

test('creates unique exact sentence candidates with source chunk identifiers', () => {
  const chunks = [
    { id: 'work-one', content: 'Owned product discovery and launched the workflow for support teams.' },
    { id: 'work-two', content: 'Owned product discovery and launched the workflow for support teams. Built an API integration for Shopify merchants.' },
  ];
  const candidates = createSentenceCandidates(chunks);
  assert.equal(candidates.length, 2);
  assert.equal(candidates[0].chunkId, 'work-one');
  assert.equal(candidates[0].text, chunks[0].content);
  assert.equal(candidates[1].chunkId, 'work-two');
});

test('normalizes 384-dimensional vectors and rejects invalid model output', () => {
  const vector = Array.from({ length: 384 }, (_, index) => Number(index === 0));
  assert.deepEqual(normalizeEmbedding(vector), vector);
  assert.equal(normalizeEmbedding([1, 2]), null);
  assert.equal(normalizeEmbedding(Array.from({ length: 384 }, () => 0)), null);
});

test('semantic cache only returns answers tied to current candidates', () => {
  const embedding = normalizeEmbedding(Array.from({ length: 384 }, (_, index) => Number(index === 0)));
  const entry = { embedding, sentenceIds: ['work-one::0'] };
  assert.deepEqual(findSemanticMatch([entry], embedding, ['work-one::0'])?.sentenceIds, ['work-one::0']);
  assert.equal(findSemanticMatch([entry], embedding, ['work-two::0']), null);
  assert.equal(findSemanticMatch([{ ...entry, embedding: null }], embedding, ['work-one::0']), null);
});

test('accepts only model-selected sentence IDs that exist in the evidence', () => {
  const candidates = [
    { id: 'work-one::0', chunkId: 'work-one', text: 'Built an API integration for Shopify merchants.' },
    { id: 'work-one::1', chunkId: 'work-one', text: 'Reduced support handoffs for the operations team.' },
  ];
  assert.deepEqual(
    parseSentenceSelection('{"sentenceIds":["work-one::1","work-one::0","invented"]}', candidates).map(({ id }) => id),
    ['work-one::0', 'work-one::1'],
  );
  assert.deepEqual(parseSentenceSelection('not json', candidates), []);
});

test('fallback selects relevant exact evidence and ignores unrelated questions', () => {
  const candidates = createSentenceCandidates([{
    id: 'work-one',
    content: 'Owned product discovery and launched an AI support workflow for operations teams.',
  }]);

  assert.equal(
    selectFallbackSentences('Which AI support workflow did he launch?', candidates)[0].text,
    'Owned product discovery and launched an AI support workflow for operations teams.',
  );
  assert.deepEqual(selectFallbackSentences('Where is the office in London?', candidates), []);
});

test('applies per-IP burst, minute, daily and global quotas with window resets', () => {
  const now = Date.parse('2026-12-07T10:20:30Z');
  const allowed = evaluateQuota({ ipRecord: null, globalCount: 0, now });
  assert.equal(allowed.allowed, true);
  assert.equal(allowed.ipRecord.dayCount, 1);
  assert.equal(allowed.ipRecord.minuteCount, 1);
  assert.equal(allowed.ipRecord.tenSecondsCount, 1);

  assert.equal(evaluateQuota({
    ipRecord: { day: allowed.day, dayCount: 20 },
    globalCount: 20,
    now,
  }).reason, 'ip-day');
  assert.equal(evaluateQuota({
    ipRecord: { day: allowed.day, dayCount: 1, minute: allowed.minute, minuteCount: 8 },
    globalCount: 20,
    now,
  }).reason, 'ip-minute');
  assert.equal(evaluateQuota({ ipRecord: null, globalCount: 150, now }).reason, 'global');

  const nextMinute = evaluateQuota({
    ipRecord: { day: allowed.day, dayCount: 1, minute: allowed.minute, minuteCount: 8 },
    globalCount: 20,
    now: now + 60_000,
  });
  assert.equal(nextMinute.allowed, true);
});
