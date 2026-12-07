import { useEffect, useRef, useState } from 'react';
import { retrieveChunks, synthesizeAnswer, type KBChunk } from '../lib/rag-retriever';
import type {
  ExtractiveSummary,
  SummarySentence,
} from '../lib/extractive-summarizer.mjs';

interface Source {
  title: string;
  url: string;
  company?: string;
}

interface AssistantKnowledge {
  chunks: KBChunk[];
  starterResponses: Record<string, { answer: string; sources: Source[] }>;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources: Source[];
}

interface WorkerProgressMessage {
  requestId: string;
  type: 'progress';
}

interface WorkerResultMessage {
  requestId: string;
  type: 'result';
  summary: string;
  sentences: SummarySentence[];
}

interface WorkerErrorMessage {
  requestId: string;
  type: 'error';
  error: string;
}

type SummaryWorkerMessage = WorkerProgressMessage | WorkerResultMessage | WorkerErrorMessage;

interface PendingSummary {
  resolve: (result: ExtractiveSummary) => void;
  reject: (error: Error) => void;
}

interface WorkerSentence {
  id: string;
  chunkId: string;
  text: string;
}

interface WorkerAnswer {
  sentences: WorkerSentence[];
  cached: boolean;
}

const assistantWorkerEndpoint = import.meta.env.PUBLIC_ASSISTANT_WORKER_URL?.trim();

function isKnowledge(value: unknown): value is AssistantKnowledge {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<AssistantKnowledge>;
  return Array.isArray(data.chunks) && Boolean(data.starterResponses && typeof data.starterResponses === 'object');
}

function followUpFor(question: string): string {
  const normalized = question.toLowerCase();
  if (normalized.includes('role') || normalized.includes('job') || normalized.includes('contact')) {
    return 'What has he built and shipped?';
  }
  if (normalized.includes('technical') || normalized.includes('stack') || normalized.includes('code')) {
    return 'What is he best at?';
  }
  return 'How technical is he as a PM?';
}

function preparedResponseFor(
  query: string,
  responses: AssistantKnowledge['starterResponses'],
): AssistantKnowledge['starterResponses'][string] | undefined {
  const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const normalizedQuery = normalize(query);
  const exact = Object.entries(responses).find(([question]) => normalize(question) === normalizedQuery);
  if (exact) return exact[1];

  const aliases: Array<{ pattern: RegExp; question: string }> = [
    { pattern: /\bwhat\s+(?:does|is)\s+(?:he|rishabh)\s+do\b|\bwhat\s+he\s+does\b|\bwhat\s+is\s+his\s+role\b/i, question: 'What does Rishabh do?' },
    { pattern: /\bwhy\b.*\bhire\b/i, question: 'Why hire Rishabh Singh?' },
    { pattern: /\b(?:best at|strengths?)\b/i, question: 'What is he best at?' },
    { pattern: /\b(?:built|shipped|launched)\b/i, question: 'What has he built and shipped?' },
    { pattern: /\btechnical\b/i, question: 'How technical is he as a PM?' },
    { pattern: /\b(?:roles?|looking for|available|open to|seeking)\b/i, question: 'What roles is he looking for right now?' },
  ];
  const alias = aliases.find(({ pattern }) => pattern.test(query));
  return alias ? responses[alias.question] : undefined;
}

function isWorkerAnswer(value: unknown, matches: KBChunk[]): value is WorkerAnswer {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<WorkerAnswer>;
  if (typeof data.cached !== 'boolean' || !Array.isArray(data.sentences) || data.sentences.length > 3) return false;

  return data.sentences.every((sentence) => {
    if (!sentence || typeof sentence !== 'object') return false;
    const chunk = matches.find(({ id }) => id === sentence.chunkId);
    if (!chunk || typeof sentence.text !== 'string' || typeof sentence.id !== 'string') return false;
    const normalizedContent = chunk.content.replace(/\s+/g, ' ');
    const normalizedSentence = sentence.text.replace(/\s+/g, ' ').trim();
    return sentence.id.startsWith(`${chunk.id}::`)
      && normalizedSentence.length > 0
      && normalizedContent.includes(normalizedSentence);
  });
}

async function requestWorkerAnswer(query: string, matches: KBChunk[]): Promise<WorkerAnswer> {
  if (!assistantWorkerEndpoint) throw new Error('The portfolio Worker is not configured.');
  const response = await fetch(assistantWorkerEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: query, chunkIds: matches.map(({ id }) => id) }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Portfolio Worker request failed: ${response.status}`);
  const data: unknown = await response.json();
  if (!isWorkerAnswer(data, matches)) throw new Error('Portfolio Worker returned invalid evidence.');
  return data;
}

export default function PortfolioAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [knowledge, setKnowledge] = useState<AssistantKnowledge | null>(null);
  const [knowledgeError, setKnowledgeError] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [statusText, setStatusText] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const summarizerWorkerRef = useRef<Worker | null>(null);
  const pendingSummariesRef = useRef(new Map<string, PendingSummary>());
  const sequenceRef = useRef(0);

  useEffect(() => {
    let active = true;
    fetch('/portfolio-kb.json')
      .then(async (response) => {
        if (!response.ok) throw new Error(`Knowledge base request failed: ${response.status}`);
        const data: unknown = await response.json();
        if (!isKnowledge(data)) throw new Error('Knowledge base has an unexpected format.');
        if (active) setKnowledge(data);
      })
      .catch((error: unknown) => {
        console.error('Unable to load the portfolio assistant knowledge base.', error);
        if (active) setKnowledgeError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && dialog && !dialog.open) dialog.showModal();
  }, [isOpen]);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (conversation) conversation.scrollTop = conversation.scrollHeight;
  }, [messages, statusText]);

  useEffect(() => () => {
    summarizerWorkerRef.current?.terminate();
    summarizerWorkerRef.current = null;
    for (const pending of pendingSummariesRef.current.values()) {
      pending.reject(new Error('The assistant was closed.'));
    }
    pendingSummariesRef.current.clear();
  }, []);

  const requestSummary = (query: string, retrievedChunks: string[]): Promise<ExtractiveSummary> => new Promise((resolve, reject) => {
    let worker = summarizerWorkerRef.current;
    if (!worker) {
      worker = new Worker(new URL('../lib/extractive-summarizer.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<SummaryWorkerMessage>) => {
        const message = event.data;
        const pending = pendingSummariesRef.current.get(message.requestId);
        if (!pending) return;
        if (message.type === 'progress') return;

        pendingSummariesRef.current.delete(message.requestId);
        if (message.type === 'error') {
          pending.reject(new Error(message.error));
        } else {
          pending.resolve({ summary: message.summary, sentences: message.sentences });
        }
      };
      worker.onerror = (event) => {
        event.preventDefault();
        const error = new Error('The on-device summarizer could not start.');
        for (const pending of pendingSummariesRef.current.values()) pending.reject(error);
        pendingSummariesRef.current.clear();
        worker?.terminate();
        summarizerWorkerRef.current = null;
      };
      summarizerWorkerRef.current = worker;
    }

    const requestId = `summary-${++sequenceRef.current}`;
    pendingSummariesRef.current.set(requestId, { resolve, reject });
    worker.postMessage({ requestId, query, retrievedChunks, config: { topK: 2 } });
  });

  const closeAssistant = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    setIsOpen(false);
  };

  const submitQuestion = (question: string) => {
    const query = question.trim();
    if (!query || !knowledge) return;
    const matches = retrieveChunks(query, knowledge.chunks);
    const prepared = preparedResponseFor(query, knowledge.starterResponses);
    const answer = prepared?.answer ?? synthesizeAnswer(matches, query);
    const sources = prepared?.sources ?? [...new Map(matches.map((chunk) => [
      chunk.url,
      { title: chunk.title, url: chunk.url, company: chunk.company },
    ])).values()];
    const messageSequence = ++sequenceRef.current;
    const answerId = `assistant-${messageSequence}`;
    const userMessage: ChatMessage = {
      id: `user-${messageSequence}`,
      role: 'user',
      content: query,
      sources: [],
    };
    const assistantMessage: ChatMessage = {
      id: answerId,
      role: 'assistant',
      content: answer,
      sources,
    };
    setMessages((current) => [...current, userMessage, assistantMessage]);
    setDraft('');
    setStatusText(matches.length && !prepared
      ? assistantWorkerEndpoint ? 'Checking published portfolio details' : 'Preparing an answer'
      : 'Answer ready');

    if (matches.length && !prepared) {
      const applyAnswer = (summary: string, citedSources: Source[]) => {
        if (summary) {
          setMessages((current) => current.map((message) => (
            message.id === answerId
              ? { ...message, content: summary, sources: citedSources }
              : message
          )));
        }
        setStatusText('Answer ready');
      };

      const useLocalSummary = () => requestSummary(query, matches.map((chunk) => chunk.content))
        .then((result) => {
          const citedSources = [...new Set(result.sentences.map(({ chunkIndex }) => chunkIndex))]
            .map((chunkIndex) => matches[chunkIndex])
            .filter((chunk): chunk is KBChunk => Boolean(chunk))
            .map((chunk) => ({ title: chunk.title, url: chunk.url, company: chunk.company }));
          applyAnswer(result.summary, citedSources);
        })
        .catch((error: unknown) => {
          console.error('On-device portfolio summarization failed; keeping the source summary.', error);
          setStatusText('Using the portfolio summary');
        });

      if (assistantWorkerEndpoint) {
        requestWorkerAnswer(query, matches)
          .then((result) => {
            if (!result.sentences.length) return useLocalSummary();
            const sourcesByUrl = new Map<string, Source>();
            for (const { chunkId } of result.sentences) {
              const chunk = matches.find(({ id }) => id === chunkId);
              if (chunk && !sourcesByUrl.has(chunk.url)) {
                sourcesByUrl.set(chunk.url, { title: chunk.title, url: chunk.url, company: chunk.company });
              }
            }
            const citedSources = [...sourcesByUrl.values()];
            applyAnswer(result.sentences.map(({ text }) => text).join(' '), citedSources);
          })
          .catch((error: unknown) => {
            console.error('Cloudflare portfolio answer failed; using local extraction.', error);
            setStatusText('Using the portfolio summary');
            return useLocalSummary();
          });
      } else {
        void useLocalSummary();
      }
    }
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className="assistant-launcher"
        onClick={() => setIsOpen(true)}
        aria-label="Ask about Rishabh"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6a7.5 7.5 0 1 1 17-3.5Z" />
          <path d="M8 11h8M8 14h5" />
        </svg>
        <span>Ask about Rishabh</span>
      </button>

      {isOpen && (
        <dialog
          ref={dialogRef}
          className="assistant-dialog"
          aria-labelledby="assistant-title"
          aria-describedby="assistant-description"
          onClose={handleClose}
        >
          <header className="assistant-header">
            <div>
              <p className="assistant-eyebrow">Portfolio assistant</p>
              <h1 id="assistant-title">Ask about Rishabh</h1>
              <p id="assistant-description">Answers are grounded in published portfolio content.</p>
            </div>
            <div className="assistant-header-actions">
              <button type="button" className="assistant-close" onClick={closeAssistant} aria-label="Close assistant">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
          </header>

          <div ref={conversationRef} className="assistant-conversation">
            {knowledgeError && (
              <p className="assistant-error" role="status">
                Portfolio details could not load. Please reload the page or <a href="/contact/">contact Rishabh</a>.
              </p>
            )}
            {!knowledge && !knowledgeError && <p className="assistant-loading" role="status">Loading portfolio details…</p>}
            {messages.length === 0 && knowledge && (
              <div className="assistant-starters">
                <p>What would you like to know?</p>
                {Object.keys(knowledge.starterResponses).map((question) => (
                  <button type="button" key={question} onClick={() => submitQuestion(question)}>
                    <span>{question}</span>
                    <svg aria-hidden="true" viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M3 8h10M8 3l5 5-5 5" />
                    </svg>
                  </button>
                ))}
              </div>
            )}
            {messages.map((message) => (
              <article className={`assistant-message assistant-message-${message.role}`} key={message.id}>
                <p className="assistant-message-label">{message.role === 'user' ? 'You' : 'Rishabh’s portfolio'}</p>
                <p className="assistant-message-copy">{message.content}</p>
                {message.role === 'assistant' && message.sources.length > 0 && (
                  <nav className="assistant-citations" aria-label="Answer sources">
                    {message.sources.map(({ title, url, company }) => (
                      <a href={url} key={`${url}-${title}`} className="assistant-citation">
                        {company ? `${company}: ` : ''}{title}
                        <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M5 11 11 5M5 5h6v6" />
                        </svg>
                      </a>
                    ))}
                  </nav>
                )}
              </article>
            ))}
            {messages.length > 0 && knowledge && (
              <div className="assistant-followups">
                <button type="button" onClick={() => submitQuestion(followUpFor(messages[messages.length - 2]?.content ?? ''))}>
                  {followUpFor(messages[messages.length - 2]?.content ?? '')}
                </button>
                <a href="/contact/">Contact or book a call</a>
              </div>
            )}
            {statusText && statusText !== 'Answer ready' && (
              <p className="assistant-progress" role="status" aria-live="polite">{statusText}</p>
            )}
            <span className="assistant-live-status" role="status" aria-live="polite">
              {statusText === 'Answer ready' ? statusText : ''}
            </span>
          </div>

          <form
            className="assistant-composer"
            onSubmit={(event) => {
              event.preventDefault();
              submitQuestion(draft);
            }}
          >
            <label htmlFor="assistant-question">Ask about experience, projects, skills, or availability</label>
            <input
              id="assistant-question"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              placeholder="Type a question…"
              autoComplete="off"
              autoFocus
            />
            <div className="assistant-controls">
              <button type="submit" className="assistant-send" disabled={!knowledge || !draft.trim()}>
                Send
              </button>
            </div>
          </form>
        </dialog>
      )}

    </>
  );
}
