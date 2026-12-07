import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { loadPublishedProjects, loadPublishedWork } from './lib/source-content.mjs';

const startedAt = performance.now();
let phaseStartedAt = startedAt;
const phaseDurations = [];
const markPhase = (name) => {
  const now = performance.now();
  phaseDurations.push(`${name} ${Math.round(now - phaseStartedAt)}ms`);
  phaseStartedAt = now;
};
const docsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const goldenSet = JSON.parse(await readFile(join(docsRoot, 'evals', 'rag-golden-set.json'), 'utf8'));
markPhase('read golden set');

if (!Array.isArray(goldenSet.cases) || goldenSet.cases.length < 15 || goldenSet.cases.length > 20) {
  throw new Error('The RAG golden set must contain 15 to 20 cases.');
}
if (typeof goldenSet.minimumRecallAt3 !== 'number' || goldenSet.minimumRecallAt3 < 0.9 || goldenSet.minimumRecallAt3 > 1) {
  throw new Error('minimumRecallAt3 must be between 0.9 and 1.');
}

async function loadTypeScriptModule(relativePath) {
  const filePath = join(docsRoot, relativePath);
  const source = await readFile(filePath, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: filePath,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const errors = (result.diagnostics ?? []).filter(({ category }) => category === ts.DiagnosticCategory.Error);
  if (errors.length) {
    const message = errors.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')).join('\n');
    throw new Error(`Could not load ${relativePath}:\n${message}`);
  }
  const sourceUrl = `data:text/javascript;base64,${Buffer.from(result.outputText).toString('base64')}`;
  return import(sourceUrl);
}

const [{ buildPortfolioChunks }, { site }, { retrieveChunks, synthesizeAnswer }, { recruiterAnswers }] = await Promise.all([
  loadTypeScriptModule('src/lib/portfolio-kb-builder.ts'),
  loadTypeScriptModule('src/data/site.ts'),
  loadTypeScriptModule('src/lib/rag-retriever.ts'),
  loadTypeScriptModule('src/data/recruiter-answers.ts'),
]);
markPhase('transpile modules');
const [work, projects] = await Promise.all([
  loadPublishedWork(docsRoot),
  loadPublishedProjects(docsRoot),
]);
markPhase('read source content');
const chunks = buildPortfolioChunks(work, projects, site);
markPhase('build chunks');
const chunksById = new Map(chunks.map((chunk) => [chunk.id, chunk]));
if (chunksById.size !== chunks.length) {
  const seen = new Set();
  const duplicates = [];
  for (const { id } of chunks) {
    if (seen.has(id)) duplicates.push(id);
    else seen.add(id);
  }
  throw new Error(`Generated knowledge base chunk IDs must be unique: ${[...new Set(duplicates)].join(', ')}`);
}
const validCitationUrls = new Set([
  ...work.map(({ slug }) => `/work/${slug}/`),
  ...projects.map(({ data }) => `/projects/#${data.route}`),
  '/#hello',
  '/#education',
  '/#facts',
  '/#skills',
  '/contact/',
]);
const normalize = (value) => value.toLowerCase().replace(/[^a-z0-9@.+]+/g, ' ').replace(/\s+/g, ' ').trim();

let expectedCount = 0;
let retrievedCount = 0;
const failures = [];

for (const testCase of goldenSet.cases) {
  const results = retrieveChunks(testCase.query, chunks, 3);
  if (process.argv.includes('--verbose')) {
    console.log(`${testCase.query}: ${results.map(({ id }) => id).join(', ') || '(no results)'}`);
  }
  const resultIds = new Set(results.map(({ id }) => id));
  const matchingIds = testCase.expectedChunkIds.filter((id) => resultIds.has(id));
  expectedCount += testCase.expectedChunkIds.length;
  retrievedCount += matchingIds.length;

  const caseFailures = [];
  for (const id of testCase.expectedChunkIds) {
    if (!chunksById.has(id)) caseFailures.push(`expected chunk does not exist: ${id}`);
  }
  if (testCase.expectNoResults && results.length) {
    caseFailures.push(`expected no results, got ${results.map(({ id }) => id).join(', ')}`);
  }
  for (const chunk of results) {
    if (!validCitationUrls.has(chunk.url)) {
      caseFailures.push(`invalid citation URL for ${chunk.id}: ${chunk.url}`);
    }
  }
  const retrievedText = normalize(results.map((chunk) => [
    chunk.title,
    chunk.company,
    chunk.role,
    chunk.period,
    chunk.impact,
    ...chunk.keywords,
    chunk.content,
  ].filter(Boolean).join(' ')).join(' '));
  for (const fact of testCase.requiredFacts) {
    if (!retrievedText.includes(normalize(fact))) caseFailures.push(`required fact missing: ${fact}`);
  }

  if (caseFailures.length) {
    failures.push({
      query: testCase.query,
      details: caseFailures,
      retrievedIds: results.map(({ id }) => id),
    });
  }
}
markPhase('retrieve and verify cases');

const recruiterQueries = [
  'Why hire Rishabh Singh?',
  'What is he best at?',
  'What has he built and shipped?',
  'How technical is he as a PM?',
  'What roles is he looking for right now?',
];
for (const query of recruiterQueries) {
  const answer = synthesizeAnswer(retrieveChunks(query, chunks, 3), query);
  if (/\b(?:I|me|my|mine|we|us|our|ours|we're|we've|we'd|we'll)\b/i.test(answer)) {
    failures.push({ query, details: [`answer unexpectedly uses first-person wording: ${answer}`] });
  }
  if (query.startsWith('What roles') && !normalize(answer).includes(normalize('associate product manager and product manager roles'))) {
    failures.push({ query, details: ['answer is missing the current product management role types'] });
  }
}
markPhase('verify recruiter answer voice');

if (!Array.isArray(goldenSet.answerCases) || goldenSet.answerCases.length < recruiterAnswers.length) {
  throw new Error('Answer cases must cover every curated recruiter response and relevant recruiter intents.');
}
for (const testCase of goldenSet.answerCases) {
  const response = recruiterAnswers.find(({ query }) => query === testCase.query);
  const matches = retrieveChunks(testCase.query, chunks, 3);
  const answer = response?.answer ?? synthesizeAnswer(matches, testCase.query);
  const answerCitations = response?.sources ?? [...new Map(matches.map((chunk) => [
    chunk.url,
    { url: chunk.url, title: chunk.title },
  ])).values()];
  const answerText = normalize(answer);
  if (process.argv.includes('--verbose')) {
    console.log(`Answer [${testCase.query}]: ${answer}`);
    console.log(`Citations: ${answerCitations.map(({ url }) => url).join(', ') || '(none)'}`);
  }
  for (const fact of testCase.requiredFacts) {
    if (!answerText.includes(normalize(fact))) failures.push({
      query: testCase.query,
      details: [`answer is missing required fact: ${fact}`],
    });
  }
  if (/\b(?:I|me|my|mine|we|us|our|ours|we're|we've|we'd|we'll)\b/i.test(answer)) {
    failures.push({ query: testCase.query, details: ['answer unexpectedly uses first-person wording'] });
  }
  if (!answerCitations.length) {
    failures.push({ query: testCase.query, details: ['answer has no citations'] });
  }
  for (const citation of answerCitations) {
    if (!validCitationUrls.has(citation.url)) {
      failures.push({ query: testCase.query, details: [`invalid citation URL: ${citation.url}`] });
    }
    if (!chunks.some((chunk) => chunk.url === citation.url && (!citation.title || chunk.title === citation.title))) {
      failures.push({ query: testCase.query, details: [`citation has no matching published content: ${citation.url}`] });
    }
  }
}
markPhase('verify recruiter answers');

const recallAt3 = expectedCount ? retrievedCount / expectedCount : 0;
const elapsedMs = performance.now() - startedAt;
if (process.argv.includes('--profile')) console.log(`Eval phases: ${phaseDurations.join(', ')}`);
if (recallAt3 < goldenSet.minimumRecallAt3) {
  failures.push({
    query: 'Recall@3 threshold',
    details: [`${(recallAt3 * 100).toFixed(1)}% is below ${(goldenSet.minimumRecallAt3 * 100).toFixed(0)}%`],
  });
}

if (failures.length) {
  for (const failure of failures) {
    console.error(`FAIL: ${failure.query}`);
    for (const detail of failure.details) console.error(`  - ${detail}`);
    if (failure.retrievedIds) console.error(`  retrieved: ${failure.retrievedIds.join(', ') || '(none)'}`);
  }
  console.error(`RAG eval failed: Recall@3 ${(recallAt3 * 100).toFixed(1)}% (${retrievedCount}/${expectedCount}); ${failures.length} case(s) failed.`);
  process.exitCode = 1;
} else {
  console.log(`RAG eval passed: Recall@3 ${(recallAt3 * 100).toFixed(1)}% (${retrievedCount}/${expectedCount}); ${goldenSet.cases.length} cases, citations and required facts valid in ${elapsedMs.toFixed(0)}ms.`);
}
