import { extractiveSummarize } from './extractive-summarizer.mjs';
import type {
  ExtractiveSummaryConfig,
  ModelProgress,
} from './extractive-summarizer.mjs';

interface SummaryRequest {
  requestId: string;
  query: string;
  retrievedChunks: string[];
  config?: ExtractiveSummaryConfig;
}

interface ProgressMessage {
  requestId: string;
  type: 'progress';
  progress: ModelProgress;
}

interface ResultMessage {
  requestId: string;
  type: 'result';
  summary: string;
  sentences: Array<{ text: string; score: number; chunkIndex: number }>;
}

interface ErrorMessage {
  requestId: string;
  type: 'error';
  error: string;
}

interface WorkerScope extends EventTarget {
  postMessage(message: ProgressMessage | ResultMessage | ErrorMessage): void;
}

const workerScope = self as WorkerScope;
let requestQueue = Promise.resolve();

workerScope.addEventListener('message', (event) => {
  const { data } = event as MessageEvent<SummaryRequest>;
  const { requestId, query, retrievedChunks, config } = data;
  requestQueue = requestQueue.then(async () => {
    try {
      const result = await extractiveSummarize(query, retrievedChunks, config, (progress: ModelProgress) => {
        const message: ProgressMessage = { requestId, type: 'progress', progress };
        workerScope.postMessage(message);
      });
      const message: ResultMessage = { requestId, type: 'result', ...result };
      workerScope.postMessage(message);
    } catch (error) {
      const message: ErrorMessage = {
        requestId,
        type: 'error',
        error: error instanceof Error ? error.message : 'Unable to summarize the retrieved portfolio details.',
      };
      workerScope.postMessage(message);
    }
  });
});

export {};
