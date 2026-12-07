const modelId = 'Xenova/all-MiniLM-L6-v2';
const modelRevision = '751bff37182d3f1213fa05d7196b954e230abad9';
const firstPersonPattern = /\b(?:I|me|my|mine|we|us|our|ours|we're|we've|we'd|we'll)\b/i;
let extractorPromise;

/**
 * @typedef {{ text: string; chunkIndex: number; index: number }} CandidateSentence
 * @typedef {{ text: string; score: number; chunkIndex: number }} SummarySentence
 * @typedef {{ summary: string; sentences: SummarySentence[] }} ExtractiveSummary
 * @typedef {{ topK?: number; lambda?: number; minWords?: number }} ExtractiveSummaryConfig
 * @typedef {{ status?: string; progress?: number; file?: string }} ModelProgress
 * @typedef {(progress: ModelProgress) => void} ProgressCallback
 */

function normalizedText(value) {
  return value
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function characterNgrams(value, size = 3) {
  const normalized = normalizedText(value).replace(/\s/g, ' ');
  const grams = new Set();
  for (let index = 0; index <= normalized.length - size; index += 1) {
    grams.add(normalized.slice(index, index + size));
  }
  return grams;
}

function areNearDuplicates(left, right) {
  const a = normalizedText(left);
  const b = normalizedText(right);
  if (!a || !b) return false;
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 40) return false;

  const leftGrams = characterNgrams(a);
  const rightGrams = characterNgrams(b);
  let overlap = 0;
  for (const gram of leftGrams) {
    if (rightGrams.has(gram)) overlap += 1;
  }
  return (2 * overlap) / (leftGrams.size + rightGrams.size) >= 0.92;
}

function splitSentences(text) {
  if (typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
    return [...segmenter.segment(text)].map(({ segment }) => segment);
  }

  const protectedText = text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, (email) => email.replace(/\./g, '\uE000'))
    .replace(/https?:\/\/\S+/gi, (url) => url.replace(/\./g, '\uE000'))
    .replace(/\bB\.Tech\b/gi, 'B\uE001Tech');
  return protectedText
    .match(/[^.!?]+(?:[.!?]+|$)/g)
    ?.map((sentence) => sentence.replace(/\uE000/g, '.').replace(/B\uE001Tech/g, 'B.Tech')) ?? [];
}

/**
 * Create clean sentence candidates, retaining their first source-chunk location.
 * Exact and near-identical sentences are kept only once before model inference.
 *
 * @param {string[]} retrievedChunks
 * @param {number} minWords
 * @returns {CandidateSentence[]}
 */
export function extractCandidateSentences(retrievedChunks, minWords) {
  const candidates = [];
  const seen = new Set();

  retrievedChunks.forEach((chunk, chunkIndex) => {
    if (typeof chunk !== 'string' || !chunk.trim()) return;

    for (const rawSentence of splitSentences(chunk)) {
      const text = rawSentence.replace(/\s+/g, ' ').trim();
      const words = text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? [];
      if (words.length < minWords || firstPersonPattern.test(text)) continue;

      const normalized = normalizedText(text);
      if (!normalized || seen.has(normalized)) continue;
      if (candidates.some(({ text: previous }) => areNearDuplicates(text, previous))) continue;

      seen.add(normalized);
      candidates.push({ text, chunkIndex, index: candidates.length });
    }
  });

  return candidates;
}

/**
 * Select relevant, diverse sentences from normalized embeddings and restore source order.
 *
 * @param {CandidateSentence[]} candidates
 * @param {number[][]} embeddings Query embedding followed by candidate embeddings.
 * @param {{ topK: number; lambda: number }} config
 * @returns {SummarySentence[]}
 */
export function selectMmrSentences(candidates, embeddings, { topK, lambda }) {
  if (embeddings.length !== candidates.length + 1) {
    throw new RangeError('Expected one query embedding and one embedding per sentence.');
  }
  const queryEmbedding = embeddings[0];
  if (!queryEmbedding?.length || embeddings.some((embedding) => embedding.length !== queryEmbedding.length)) {
    throw new RangeError('Embedding dimensions must be non-empty and consistent.');
  }

  const dot = (left, right) => left.reduce((sum, value, index) => sum + value * right[index], 0);
  const relevance = candidates.map((_, index) => dot(queryEmbedding, embeddings[index + 1]));
  const selected = [];
  const remaining = new Set(candidates.map((_, index) => index));

  while (selected.length < topK && remaining.size) {
    let bestIndex = -1;
    let bestScore = -Infinity;

    for (const candidateIndex of remaining) {
      const maxSimilarity = selected.length
        ? Math.max(...selected.map((selectedIndex) => dot(
          embeddings[candidateIndex + 1],
          embeddings[selectedIndex + 1],
        )))
        : 0;
      const score = lambda * relevance[candidateIndex] - (1 - lambda) * maxSimilarity;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = candidateIndex;
      }
    }

    selected.push(bestIndex);
    remaining.delete(bestIndex);
  }

  return selected
    .sort((left, right) => candidates[left].index - candidates[right].index)
    .map((index) => ({
      text: candidates[index].text,
      score: relevance[index],
      chunkIndex: candidates[index].chunkIndex,
    }));
}

/**
 * Load the quantized sentence embedder once and summarize retrieved evidence locally.
 *
 * @param {ProgressCallback} [onProgress]
 */
async function getExtractor(onProgress) {
  if (!extractorPromise) {
    extractorPromise = import('@huggingface/transformers')
      .then(({ pipeline }) => pipeline('feature-extraction', modelId, {
        dtype: 'q8',
        revision: modelRevision,
        progress_callback: onProgress,
      }))
      .catch((error) => {
        extractorPromise = undefined;
        throw error;
      });
  }
  return extractorPromise;
}

/**
 * Summarize retrieved text by selecting its own sentences; no generative model is used.
 *
 * @param {string} query
 * @param {string[]} retrievedChunks
 * @param {ExtractiveSummaryConfig} [config]
 * @param {ProgressCallback} [onProgress]
 * @returns {Promise<ExtractiveSummary>}
 */
export async function extractiveSummarize(query, retrievedChunks, config = {}, onProgress) {
  const topK = config.topK ?? 4;
  const lambda = config.lambda ?? 0.7;
  const minWords = config.minWords ?? 5;

  if (!Number.isInteger(topK) || topK < 1) throw new RangeError('topK must be a positive integer.');
  if (!Number.isFinite(lambda) || lambda < 0 || lambda > 1) throw new RangeError('lambda must be between 0 and 1.');
  if (!Number.isInteger(minWords) || minWords < 1) throw new RangeError('minWords must be a positive integer.');
  if (typeof query !== 'string' || !Array.isArray(retrievedChunks)) {
    throw new TypeError('Expected a query string and an array of retrieved chunk strings.');
  }

  const candidates = extractCandidateSentences(retrievedChunks, minWords);
  if (!query.trim() || !candidates.length) return { summary: '', sentences: [] };

  const extractor = await getExtractor(onProgress);
  const output = await extractor(
    [query, ...candidates.map(({ text }) => text)],
    { pooling: 'mean', normalize: true },
  );
  const embeddings = output.tolist();
  const sentences = selectMmrSentences(candidates, embeddings, { topK, lambda });

  return {
    summary: sentences.map(({ text }) => text).join(' '),
    sentences,
  };
}
