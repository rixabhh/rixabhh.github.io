import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  extractCandidateSentences,
  selectMmrSentences,
} from '../src/lib/extractive-summarizer.mjs';

test('deduplicates overlapping chunks and keeps the first source citation', () => {
  const repeated = 'EvoFox improved product quality through a structured testing process.';
  const candidates = extractCandidateSentences([
    `Amkette launched EvoFox accessories for gaming customers. ${repeated}`,
    'EvoFox improved product quality through a structured testing processes.',
    repeated,
  ], 5);

  assert.equal(candidates.length, 2);
  assert.equal(candidates[1].text, repeated);
  assert.equal(candidates[1].chunkIndex, 0);
});

test('uses MMR to diversify sentences and restores their document order', () => {
  const candidates = [
    { text: 'EshopBox coordinated product improvements across warehouse operations.', chunkIndex: 0, index: 0 },
    { text: 'Amkette launched EvoFox gaming accessories to expand the portfolio.', chunkIndex: 1, index: 1 },
    { text: 'EvoFox introduced a new gaming accessory line for customers.', chunkIndex: 2, index: 2 },
  ];
  const embeddings = [
    [1, 0, 0],
    [0.9, 0, 0.435],
    [0.96, 0.28, 0],
    [0.95, 0.31, 0],
  ];

  const selected = selectMmrSentences(candidates, embeddings, { topK: 2, lambda: 0.7 });

  assert.equal(selected.length, 2);
  assert.deepEqual(selected.map(({ chunkIndex }) => chunkIndex), [0, 1]);
  assert.ok(selected[0].score < selected[1].score);

  const fewerThanTopK = selectMmrSentences(
    candidates.slice(0, 1),
    [embeddings[0], embeddings[1]],
    { topK: 4, lambda: 0.7 },
  );
  assert.equal(fewerThanTopK.length, 1);
});

test('returns no candidates for empty input and filters sentence fragments', () => {
  assert.deepEqual(extractCandidateSentences([], 5), []);
  assert.deepEqual(
    extractCandidateSentences(['Short fragment. This sentence contains enough words to keep.'], 5)
      .map(({ text }) => text),
    ['This sentence contains enough words to keep.'],
  );
});

test('excludes first-person source sentences to keep answers in third person', () => {
  const candidates = extractCandidateSentences([
    'I led the roadmap and coordinated product releases across engineering.',
    'Rishabh delivered measurable improvements across customer support workflows.',
  ], 5);

  assert.deepEqual(candidates.map(({ text }) => text), [
    'Rishabh delivered measurable improvements across customer support workflows.',
  ]);
});
