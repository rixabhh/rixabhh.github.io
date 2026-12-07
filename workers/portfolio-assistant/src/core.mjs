export const LIMITS = Object.freeze({
  globalPerDay: 150,
  perIpPerDay: 20,
  perIpPerMinute: 8,
  perIpPerTenSeconds: 4,
});

export const CACHE_LIMIT = 128;
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const EMBEDDING_DIMENSIONS = 384;
export const MAX_SENTENCES = 3;

const stopWords = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'from', 'he', 'her',
  'his', 'how', 'i', 'in', 'is', 'it', 'me', 'of', 'on', 'or', 'our', 'she', 'that',
  'the', 'their', 'them', 'they', 'this', 'to', 'was', 'we', 'what', 'when', 'where',
  'which', 'who', 'why', 'with', 'you', 'your',
]);

const normalize = (value) => value
  .toLowerCase()
  .normalize('NFKC')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

export function redactQuestion(value) {
  return value
    .normalize('NFKC')
    .replace(/https?:\/\/\S+/gi, '[URL]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL]')
    .replace(/\b(?:password|passcode|secret|api[\s_-]?key|access[\s_-]?token)\s*[:=]\s*\S+/gi, '[SECRET]')
    .replace(/\b(?:ssn|social security|passport|aadhaar|national id)\s*(?:number|no\.?)?\s*[:#]?\s*[A-Z0-9-]{4,}\b/gi, '[ID]')
    .replace(/\bmy name is\s+[\p{L}'-]+(?:\s+[\p{L}'-]+){0,2}\b/giu, '[NAME]')
    .replace(/\b\d{1,5}\s+(?:[\p{L}0-9.'-]+\s+){1,6}(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd)\b/giu, '[ADDRESS]')
    .replace(/\+?\d[\d\s().-]{8,}\d/g, (candidate) => (
      (candidate.match(/\d/g) ?? []).length >= 9 ? '[PHONE]' : candidate
    ))
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[IP]')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateQuestion(value) {
  if (typeof value !== 'string') return { ok: false, error: 'Question must be a string.' };
  if (value.length > 500) return { ok: false, error: 'Question is too long.' };
  const question = redactQuestion(value);
  if (question.length < 2) return { ok: false, error: 'Question is too short.' };
  return { ok: true, question };
}

export function validateChunkIds(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 3) return [];
  const ids = [...new Set(value)];
  if (ids.length !== value.length) return [];
  if (ids.some((id) => typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,159}$/i.test(id))) return [];
  return ids;
}

export function validateSentenceIds(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 24) return [];
  const ids = [...new Set(value)];
  if (ids.length !== value.length) return [];
  if (ids.some((id) => typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,159}::\d{1,2}$/i.test(id))) return [];
  return ids;
}

export function splitSentences(text) {
  if (typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
    return [...segmenter.segment(text)].map(({ segment }) => segment.trim()).filter(Boolean);
  }

  return text
    .replace(/\bB\.Tech\b/gi, 'B-Tech')
    .match(/[^.!?]+[.!?]+|[^.!?]+$/g)
    ?.map((sentence) => sentence.replace(/\bB-Tech\b/gi, 'B.Tech').trim())
    .filter(Boolean) ?? [];
}

export function createSentenceCandidates(chunks) {
  const candidates = [];
  const seen = new Set();
  for (const chunk of chunks) {
    for (const sentence of splitSentences(chunk.content)) {
      const text = sentence.replace(/\s+/g, ' ').trim();
      const words = text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? [];
      const key = normalize(text);
      if (words.length < 5 || !key || seen.has(key)) continue;
      seen.add(key);
      const id = `${chunk.id}::${candidates.filter(({ chunkId }) => chunkId === chunk.id).length}`;
      candidates.push({ id, chunkId: chunk.id, text });
      if (candidates.length >= 24) return candidates;
    }
  }
  return candidates;
}

export function normalizeEmbedding(value) {
  if (!Array.isArray(value) || value.length !== EMBEDDING_DIMENSIONS) return null;
  if (value.some((item) => typeof item !== 'number' || !Number.isFinite(item))) return null;
  const magnitude = Math.sqrt(value.reduce((sum, item) => sum + item * item, 0));
  if (!magnitude) return null;
  return value.map((item) => item / magnitude);
}

export function cosineSimilarity(left, right) {
  if (!Array.isArray(left) || left.length !== right?.length || !left.length) return -1;
  return left.reduce((sum, value, index) => sum + value * right[index], 0);
}

export function findSemanticMatch(entries, embedding, candidateIds, threshold = 0.94) {
  const allowedIds = new Set(candidateIds);
  let best = null;
  for (const entry of entries) {
    if (!Array.isArray(entry.sentenceIds)
      || entry.sentenceIds.length === 0
      || entry.sentenceIds.some((id) => !allowedIds.has(id))) continue;
    const similarity = cosineSimilarity(embedding, entry.embedding);
    if (similarity >= threshold && (!best || similarity > best.similarity)) {
      best = { sentenceIds: entry.sentenceIds, similarity };
    }
  }
  return best;
}

export function parseSentenceSelection(output, candidates) {
  if (typeof output !== 'string' || output.length > 4_000) return [];
  const cleaned = output.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [];
  }
  if (!parsed || !Array.isArray(parsed.sentenceIds)) return [];

  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  return [...new Set(parsed.sentenceIds)]
    .filter((id) => typeof id === 'string' && byId.has(id))
    .slice(0, MAX_SENTENCES)
    .map((id) => byId.get(id))
    .sort((left, right) => candidates.indexOf(left) - candidates.indexOf(right));
}

export function selectFallbackSentences(question, candidates) {
  const queryTerms = new Set(normalize(question).split(/\s+/).filter((term) => term.length > 1 && !stopWords.has(term)));
  if (!queryTerms.size) return [];
  const minimumScore = queryTerms.size <= 2 ? 1 : 2;
  return candidates
    .map((candidate, index) => {
      const terms = normalize(candidate.text).split(/\s+/);
      const score = terms.reduce((sum, term) => sum + Number(queryTerms.has(term)), 0);
      return { candidate, index, score };
    })
    .filter(({ score }) => score >= minimumScore)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, MAX_SENTENCES)
    .map(({ candidate }) => candidate);
}

export function evaluateQuota({ ipRecord, globalCount, now, limits = LIMITS }) {
  const day = new Date(now).toISOString().slice(0, 10);
  const minute = Math.floor(now / 60_000);
  const tenSeconds = Math.floor(now / 10_000);
  const ipDayCount = ipRecord?.day === day ? ipRecord.dayCount : 0;
  const ipMinuteCount = ipRecord?.minute === minute ? ipRecord.minuteCount : 0;
  const ipTenSecondsCount = ipRecord?.tenSeconds === tenSeconds ? ipRecord.tenSecondsCount : 0;

  const retryAfter = (windowEnd) => Math.max(1, Math.ceil((windowEnd - now) / 1000));
  if (globalCount >= limits.globalPerDay) {
    return { allowed: false, reason: 'global', retryAfter: retryAfter(Date.parse(`${day}T23:59:59.999Z`)) };
  }
  if (ipDayCount >= limits.perIpPerDay) {
    return { allowed: false, reason: 'ip-day', retryAfter: retryAfter(Date.parse(`${day}T23:59:59.999Z`)) };
  }
  if (ipMinuteCount >= limits.perIpPerMinute) {
    return { allowed: false, reason: 'ip-minute', retryAfter: retryAfter((minute + 1) * 60_000) };
  }
  if (ipTenSecondsCount >= limits.perIpPerTenSeconds) {
    return { allowed: false, reason: 'ip-burst', retryAfter: retryAfter((tenSeconds + 1) * 10_000) };
  }

  return {
    allowed: true,
    day,
    minute,
    tenSeconds,
    ipRecord: {
      day,
      dayCount: ipDayCount + 1,
      minute,
      minuteCount: ipMinuteCount + 1,
      tenSeconds,
      tenSecondsCount: ipTenSecondsCount + 1,
      lastSeen: now,
    },
  };
}
