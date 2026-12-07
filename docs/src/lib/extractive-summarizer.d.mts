export interface ExtractiveSummaryConfig {
  topK?: number;
  lambda?: number;
  minWords?: number;
}

export interface ModelProgress {
  status?: string;
  progress?: number;
  file?: string;
}

export type ProgressCallback = (progress: ModelProgress) => void;

export interface SummarySentence {
  text: string;
  score: number;
  chunkIndex: number;
}

export interface ExtractiveSummary {
  summary: string;
  sentences: SummarySentence[];
}

export interface CandidateSentence {
  text: string;
  chunkIndex: number;
  index: number;
}

export function extractCandidateSentences(
  retrievedChunks: string[],
  minWords: number,
): CandidateSentence[];

export function selectMmrSentences(
  candidates: CandidateSentence[],
  embeddings: number[][],
  config: { topK: number; lambda: number },
): SummarySentence[];

export function extractiveSummarize(
  query: string,
  retrievedChunks: string[],
  config?: ExtractiveSummaryConfig,
  onProgress?: ProgressCallback,
): Promise<ExtractiveSummary>;
