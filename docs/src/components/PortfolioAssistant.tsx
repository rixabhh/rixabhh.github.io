import { useEffect, useRef, useState } from 'react';
import { retrieveChunks, synthesizeAnswer, type KBChunk } from '../lib/rag-retriever';
import {
  cancelSpeech,
  createSpeechRecognition,
  supportsSpeechRecognition,
  speakText,
  type SpeechRecognitionPort,
} from '../lib/voice-io';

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

const starterQuestions = [
  'Why hire Rishabh Singh?',
  'What is he best at?',
  'What has he built and shipped?',
  'How technical is he as a PM?',
  'What roles is he looking for right now?',
];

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

export default function PortfolioAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [knowledge, setKnowledge] = useState<AssistantKnowledge | null>(null);
  const [knowledgeError, setKnowledgeError] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [statusText, setStatusText] = useState('');
  const [hasSpeechRecognition, setHasSpeechRecognition] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const recognitionRef = useRef<SpeechRecognitionPort | null>(null);
  const sequenceRef = useRef(0);

  useEffect(() => {
    setHasSpeechRecognition(supportsSpeechRecognition());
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

  const stopVoice = () => {
    cancelSpeech();
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setIsListening(false);
  };

  const closeAssistant = () => {
    stopVoice();
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    setIsOpen(false);
  };

  const submitQuestion = (question: string) => {
    const query = question.trim();
    if (!query || !knowledge) return;
    cancelSpeech();
    setVoiceError('');
    const matches = retrieveChunks(query, knowledge.chunks);
    const prepared = knowledge.starterResponses[query];
    const answer = prepared?.answer ?? synthesizeAnswer(matches, query);
    const sources = prepared?.sources ?? [...new Map(matches.map((chunk) => [
      chunk.url,
      { title: chunk.title, url: chunk.url, company: chunk.company },
    ])).values()];
    const answerId = `assistant-${++sequenceRef.current}`;
    const userMessage: ChatMessage = {
      id: `user-${sequenceRef.current}`,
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
    setStatusText('Answer ready');
    if (autoSpeak) speakText(answer);
  };

  const startVoice = () => {
    stopVoice();
    setVoiceError('');
    const recognition = createSpeechRecognition({
      onTranscript: setDraft,
      onFinal: submitQuestion,
      onError: setVoiceError,
      onEnd: () => setIsListening(false),
    });
    if (!recognition) {
      setHasSpeechRecognition(false);
      return;
    }
    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch (error) {
      console.error('Voice input could not be started.', error);
      setVoiceError('Voice input could not start. You can type instead.');
      setIsListening(false);
    }
  };

  const handleClose = () => {
    stopVoice();
    setIsOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className="assistant-launcher"
        onClick={() => setIsOpen(true)}
        aria-label="Ask AI about Rishabh"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 11l5.6-2L12 3.5Z" />
          <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
        </svg>
        <span>Ask AI about Rishabh</span>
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
              <h1 id="assistant-title">Ask AI about Rishabh</h1>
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

          <div className="assistant-conversation">
            {knowledgeError && (
              <p className="assistant-error" role="status">
                Portfolio details could not load. Please reload the page or <a href="/contact/">contact Rishabh</a>.
              </p>
            )}
            {!knowledge && !knowledgeError && <p className="assistant-loading" role="status">Loading portfolio details…</p>}
            {messages.length === 0 && knowledge && (
              <div className="assistant-starters">
                <p>What would you like to know?</p>
                {starterQuestions.map((question) => (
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
            <span className="assistant-live-status" role="status" aria-live="polite">
              {statusText}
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
              onChange={(event) => {
                cancelSpeech();
                setDraft(event.currentTarget.value);
              }}
              placeholder="Type a question…"
              autoComplete="off"
              autoFocus
            />
            <div className="assistant-controls">
              <div className="assistant-voice-controls">
                {hasSpeechRecognition && (
                  <button
                    type="button"
                    className="assistant-microphone"
                    onClick={startVoice}
                    aria-label={isListening ? 'Listening; click to restart voice input' : 'Ask using your voice'}
                    aria-pressed={isListening}
                  >
                    {isListening ? 'Listening…' : 'Use voice'}
                  </button>
                )}
                <button
                  type="button"
                  className="assistant-autospeak"
                  onClick={() => {
                    if (autoSpeak) cancelSpeech();
                    setAutoSpeak((enabled) => !enabled);
                  }}
                  aria-pressed={autoSpeak}
                >
                  Auto-speak {autoSpeak ? 'On' : 'Off'}
                </button>
              </div>
              <button type="submit" className="assistant-send" disabled={!knowledge || !draft.trim()}>
                Send
              </button>
            </div>
            {voiceError && <p className="assistant-error" role="status">{voiceError}</p>}
            <p className="assistant-privacy">
              Voice input uses your browser’s speech service; processing varies by browser. No microphone is used until you choose voice input.
            </p>
          </form>
        </dialog>
      )}

    </>
  );
}
