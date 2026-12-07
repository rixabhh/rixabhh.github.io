import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.mjs';

const origin = 'https://rixabhh.github.io';
const knowledge = {
  chunks: [{
    id: 'work-support-platform-overview-1',
    category: 'work',
    title: 'AI Support Platform',
    company: 'Amkette',
    url: '/work/ai-support-platform/',
    content: 'Owned product discovery and launched an AI support workflow for operations teams.',
  }],
};

function createEnv(denyQuota = false, cacheHit = false, generationResponse) {
  let reservations = 0;
  const aiCalls = [];
  const stateResponse = async (url) => {
    if (url.pathname === '/reserve') {
      reservations += 1;
      return Response.json(denyQuota
        ? { allowed: false, retryAfter: 60 }
        : { allowed: true });
    }
    if (url.pathname === '/cache/find') {
      return Response.json({ sentenceIds: cacheHit ? [`${knowledge.chunks[0].id}::0`] : [] });
    }
    if (url.pathname === '/cache/store') return Response.json({ stored: true });
    return new Response('Not found.', { status: 404 });
  };
  const env = {
    SITE_ORIGIN: origin,
    KB_URL: `${origin}/portfolio-kb.json`,
    IP_HASH_SECRET: 'x'.repeat(40),
    STATE: {
      idFromName: () => 'global',
      get: () => ({ fetch: (input) => stateResponse(new URL(input)) }),
    },
    AI: {
      async run(model, input) {
        aiCalls.push({ model, input });
        if (model === '@cf/baai/bge-small-en-v1.5') {
          return { data: [Array.from({ length: 384 }, (_, index) => Number(index === 0))] };
        }
        const prompt = JSON.parse(input.messages[1].content);
        return {
          response: generationResponse ?? JSON.stringify({ sentenceIds: [prompt.candidates[0].id] }),
        };
      },
    },
  };
  return { env, aiCalls, getReservations: () => reservations };
}

test('answers with exact knowledge-base sentences and scrubs PII before model use', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    assert.equal(new URL(input.url ?? input).href, `${origin}/portfolio-kb.json`);
    return Response.json(knowledge);
  };

  try {
    const { env, aiCalls, getReservations } = createEnv();
    const response = await worker.fetch(new Request('https://assistant.test/v1/answer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        'CF-Connecting-IP': '192.0.2.10',
      },
      body: JSON.stringify({
        question: 'What did he launch? Contact me at private@example.com',
        chunkIds: [knowledge.chunks[0].id],
      }),
    }), env, { waitUntil: () => {} });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
    const result = await response.json();
    assert.equal(result.sentences[0].text, knowledge.chunks[0].content);
    assert.equal(result.sentences[0].chunkId, knowledge.chunks[0].id);
    assert.equal(getReservations(), 1);
    const generationPrompt = aiCalls.find(({ model }) => model === '@cf/google/gemma-4-26b-a4b-it').input.messages[1].content;
    assert.doesNotMatch(generationPrompt, /private@example\.com/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('rejects disallowed browser origins before reading or charging the request', async () => {
  const { env, getReservations } = createEnv();
  const response = await worker.fetch(new Request('https://assistant.test/v1/answer', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://attacker.example',
      'CF-Connecting-IP': '192.0.2.20',
    },
    body: JSON.stringify({ question: 'What did he build?', chunkIds: [knowledge.chunks[0].id] }),
  }), env, { waitUntil: () => {} });

  assert.equal(response.status, 403);
  assert.equal(getReservations(), 0);
});

test('serves a semantic cache hit without calling the generation model', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => Response.json(knowledge);
  const { env, aiCalls } = createEnv(false, true);
  try {
    const response = await worker.fetch(new Request('https://assistant.test/v1/answer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        'CF-Connecting-IP': '192.0.2.25',
      },
      body: JSON.stringify({ question: 'What did he launch?', chunkIds: [knowledge.chunks[0].id] }),
    }), env, { waitUntil: () => {} });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.cached, true);
    assert.equal(result.sentences[0].text, knowledge.chunks[0].content);
    assert.equal(aiCalls.filter(({ model }) => model === '@cf/google/gemma-4-26b-a4b-it').length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('uses grounded local evidence when the generation model returns an empty response', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json(knowledge);
  const { env } = createEnv(false, false, '');
  try {
    const response = await worker.fetch(new Request('https://assistant.test/v1/answer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        'CF-Connecting-IP': '192.0.2.26',
      },
      body: JSON.stringify({
        question: 'Which AI support workflow did he launch?',
        chunkIds: [knowledge.chunks[0].id],
      }),
    }), env, { waitUntil: () => {} });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.sentences[0].text, knowledge.chunks[0].content);
    assert.equal(result.sentences[0].chunkId, knowledge.chunks[0].id);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('charges invalid requests to the quota before rejecting their source IDs', async () => {
  const { env, aiCalls, getReservations } = createEnv();
  const response = await worker.fetch(new Request('https://assistant.test/v1/answer', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      'CF-Connecting-IP': '192.0.2.30',
    },
    body: JSON.stringify({ question: 'What did he build?', chunkIds: ['../../outside'] }),
  }), env, { waitUntil: () => {} });

  assert.equal(response.status, 400);
  assert.equal(getReservations(), 1);
  assert.equal(aiCalls.length, 0);
});

test('enforces quota before running any Workers AI model', async () => {
  const { env, aiCalls, getReservations } = createEnv(true);
  const response = await worker.fetch(new Request('https://assistant.test/v1/answer', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: origin,
      'CF-Connecting-IP': '192.0.2.40',
    },
    body: JSON.stringify({ question: 'What did he build?', chunkIds: [knowledge.chunks[0].id] }),
  }), env, { waitUntil: () => {} });

  assert.equal(response.status, 429);
  assert.equal(response.headers.get('Retry-After'), '60');
  assert.equal(getReservations(), 1);
  assert.equal(aiCalls.length, 0);
});
