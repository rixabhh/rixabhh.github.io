export type KBCategory = 'bio' | 'work' | 'project' | 'skills' | 'contact';

export interface KBChunk {
  id: string;
  category: KBCategory;
  title: string;
  section?: string;
  company?: string;
  role?: string;
  period?: string;
  url: string;
  impact?: string;
  keywords: string[];
  content: string;
  voiceSummary: string;
}

const stopWords = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'about', 'be', 'did', 'do', 'does', 'for', 'he',
  'his', 'how', 'i', 'in', 'is', 'it', 'me', 'of', 'on', 'or', 'the', 'tell', 'to',
  'was', 'what', 'when', 'where', 'which', 'who', 'with',
]);

const intents = [
  { words: ['hire', 'why', 'impact', 'fit'], terms: ['outcome', 'ownership', 'roadmap', 'delivery'], categories: ['bio', 'work'] },
  { words: ['best', 'strength', 'strengths', 'good'], terms: ['skills', 'discovery', 'evaluation', 'delivery'], categories: ['skills', 'bio'] },
  { words: ['technical', 'code', 'stack', 'eval', 'api'], terms: ['engineering', 'integrations', 'tools', 'product'], categories: ['skills', 'project'] },
  { words: ['built', 'shipped', 'launch', 'projects'], terms: ['work', 'project', 'release', 'outcome'], categories: ['work', 'project'] },
  { words: ['experience', 'career', 'worked'], terms: ['role', 'company', 'timeline'], categories: ['work', 'bio'] },
  { words: ['looking', 'open', 'available', 'job', 'contact', 'email', 'availability'], terms: ['associate', 'freelance', 'mentor'], categories: ['contact'] },
  { words: ['result', 'results', 'metric', 'metrics', 'success'], terms: ['impact', 'outcome', 'automated', 'accuracy'], categories: ['work'] },
];

const synonymGroups = [
  { triggers: ['hire', 'fit', 'suitable'], terms: ['ownership', 'outcome', 'delivery'] },
  { triggers: ['best', 'strength', 'strengths', 'good'], terms: ['discovery', 'prioritization', 'evaluation'] },
  { triggers: ['built', 'shipped', 'launch'], terms: ['project', 'rollout', 'production'] },
  { triggers: ['result', 'results', 'metric', 'metrics', 'success'], terms: ['impact', 'accuracy', 'automated'] },
  { triggers: ['worked', 'experience', 'career'], terms: ['role', 'company', 'period'] },
  { triggers: ['team', 'people'], terms: ['stakeholder', 'support', 'sales'] },
  { triggers: ['technical', 'code', 'stack', 'api'], terms: ['engineering', 'platform', 'integration', 'systems'] },
  { triggers: ['pm'], terms: ['product', 'management', 'roadmap', 'delivery'] },
  { triggers: ['education', 'degree', 'university', 'college', 'study', 'studies'], terms: ['degree', 'university', 'college', 'data', 'science'] },
];

function normalizeToken(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 3 && word.endsWith('ed')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s')) return word.slice(0, -1);
  return word;
}

const tokenize = (value: string) =>
  value.toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map(normalizeToken)
    .filter((word) => word && !stopWords.has(word));

function splitSentences(value: string): string[] {
  return value
    .replace(/\bB\.Tech\b/gi, 'B-Tech')
    .match(/[^.!?]+[.!?]?/g)
    ?.map((sentence) => sentence.replace(/\bB-Tech\b/gi, 'B.Tech').trim())
    .filter(Boolean) ?? [];
}

function countTerm(text: string, term: string): number {
  return tokenize(text).filter((word) => word === term).length;
}

function buildQueryTerms(query: string): Map<string, number> {
  const terms = new Map(tokenize(query).map((term) => [term, 1]));
  for (const group of synonymGroups) {
    if (group.triggers.some((trigger) => terms.has(normalizeToken(trigger)))) {
      for (const term of group.terms) {
        const normalized = normalizeToken(term);
        if (!terms.has(normalized)) terms.set(normalized, 0.3);
      }
    }
  }
  return terms;
}

function scoreChunk(
  chunk: KBChunk,
  terms: Map<string, number>,
  documentFrequencies: Map<string, number>,
  documentCount: number,
): number {
  const fields: Array<[string, number]> = [
    [chunk.title, 4],
    [chunk.section ?? '', 2.5],
    [chunk.company ?? '', 4],
    [chunk.role ?? '', 2],
    [chunk.period ?? '', 2],
    [chunk.keywords.join(' '), 2.5],
    [chunk.impact ?? '', 2.5],
    [chunk.content, 1],
  ];
  let score = 0;
  for (const [term, queryWeight] of terms) {
    const frequency = documentFrequencies.get(term) ?? 0;
    const inverseDocumentFrequency = Math.log(1 + (documentCount - frequency + 0.5) / (frequency + 0.5));
    const fieldScore = fields.reduce((sum, [text, weight]) => {
      const count = countTerm(text, term);
      return sum + Math.min(count, 3) * weight;
    }, 0);
    if (fieldScore) score += inverseDocumentFrequency * queryWeight * fieldScore;
  }
  return score;
}

export function retrieveChunks(query: string, chunks: KBChunk[], limit = 2): KBChunk[] {
  const chunkLimit = Math.max(1, Math.min(3, limit));
  const terms = buildQueryTerms(query);
  if (!terms.size) return [];

  const queryTokens = tokenize(query);
  const normalizedQuery = queryTokens.join(' ');
  const asksAboutDates = /\b(when|how long|what period|which year)\b/i.test(query);
  const asksAboutEducation = /\b(education|degree|university|college|study|studies)\b/i.test(query);
  const asksAboutAvailability = /\b(looking for|open to|available|availability|current roles)\b/i.test(query);
  const exactCompanyChunks = chunks.filter(({ category, company }) =>
    category === 'work' && company && tokenize(company).some((term) => queryTokens.includes(term)),
  );
  const shopifyWork = queryTokens.includes('shopify')
    ? chunks.filter((chunk) => chunk.category === 'work' && tokenize(chunk.content).includes('shopify'))
    : [];
  const candidates = asksAboutEducation
    ? chunks.filter((chunk) => chunk.category === 'bio' && /education/i.test(chunk.title))
    : asksAboutAvailability
      ? chunks.filter((chunk) => chunk.category === 'contact')
      : shopifyWork.length
      ? shopifyWork
      : asksAboutDates && exactCompanyChunks.length
        ? exactCompanyChunks
        : exactCompanyChunks.length
          ? exactCompanyChunks
          : chunks;
  const frequencies = new Map<string, number>();
  for (const chunk of chunks) {
    const documentTerms = new Set(tokenize([
      chunk.title, chunk.section ?? '', chunk.company ?? '', chunk.role ?? '', chunk.period ?? '',
      ...chunk.keywords, chunk.impact ?? '', chunk.content,
    ].join(' ')));
    for (const term of documentTerms) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
  }

  const intent = intents.find(({ words }) => words.some((word) => terms.has(normalizeToken(word))));
  const ranked = candidates.map((chunk, index) => {
    let score = scoreChunk(chunk, terms, frequencies, chunks.length);
    if (intent?.categories.includes(chunk.category)) score += 1.5;
    if (exactCompanyChunks.length) score += 12;
    if (asksAboutDates && chunk.period) score += 8;
    if (asksAboutEducation && chunk.category === 'bio') score += 8;
    if (/\b(hire|fit|suitable)\b/i.test(query) && /\d/.test(chunk.impact ?? '')) score += 3;

    const queryPhrase = normalizedQuery;
    const searchableFields = [
      chunk.title, chunk.section ?? '', chunk.company ?? '', ...chunk.keywords, chunk.content,
    ].map((field) => tokenize(field).join(' '));
    if (queryPhrase.length > 3 && searchableFields.some((field) => field.includes(queryPhrase))) score += 2;
    return { chunk, score, index };
  }).sort((a, b) => b.score - a.score || a.index - b.index);

  const selected: KBChunk[] = [];
  const selectedSources = new Set<string>();
  for (const { chunk, score } of ranked) {
    if (score < 1.25) continue;
    if (selected.length >= chunkLimit) break;
    if (selectedSources.has(chunk.url)) continue;
    selected.push(chunk);
    selectedSources.add(chunk.url);
  }
  return selected;
}

export function synthesizeAnswer(chunks: KBChunk[], query = ''): string {
  if (!chunks.length) {
    return 'I do not have that detail in the published portfolio. You can contact Rishabh at pro.rishabhsingh@gmail.com.';
  }

  const asksAboutDates = /\b(when|how long|what period|which year)\b/i.test(query);
  if (asksAboutDates) {
    const datedWork = chunks.find((chunk) => chunk.category === 'work' && chunk.period);
    if (datedWork) {
      return `${datedWork.title} at ${datedWork.company ?? 'the company'}: ${datedWork.period}.`;
    }
  }

  const terms = buildQueryTerms(query);
  const summaries = [...new Map(chunks.map((chunk) => [`${chunk.url}:${chunk.title}`, chunk])).values()]
    .slice(0, 2)
    .map((chunk) => {
      const sentences = splitSentences(chunk.content);
      const scoredSentences = sentences.map((sentence, index) => ({
        sentence,
        index,
        score: sentence.split(/\s+/).length < 4
          ? 0
          : [...terms.keys()].reduce((score, term) => score + countTerm(sentence, term), 0),
      })).sort((a, b) => b.score - a.score || a.index - b.index);
      const bestMatch = scoredSentences[0];
      let firstSentence = chunk.voiceSummary.match(/[^.!?]+[.!?]/)?.[0]?.trim() ?? chunk.voiceSummary.trim();
      if (bestMatch && bestMatch.score > 0) {
        firstSentence = sentences[bestMatch.index];
      } else if (terms.has('shopify') && chunk.content.includes('Shopify.')) {
        firstSentence = `Shopify integration: ${sentences.find((sentence) => sentence.startsWith('Owned the app integration lifecycle')) ?? chunk.voiceSummary}`;
      }
      if (!/[.!?]$/.test(firstSentence)) firstSentence += '.';
      const hasTitle = firstSentence.toLowerCase().includes(chunk.title.toLowerCase());
      const shouldNameSource = !terms.has('shopify')
        && (chunks.length > 1 || chunk.category === 'work' || chunk.category === 'project');
      return shouldNameSource && !hasTitle ? `${chunk.title}: ${firstSentence}` : firstSentence;
    })
    .filter(Boolean);

  return summaries.join(' ');
}
