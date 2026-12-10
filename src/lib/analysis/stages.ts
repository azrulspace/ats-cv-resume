/**
 * Real steps of one analysis, in order, as the server reports them while it works (v1.4.1).
 * `upload` happens in the browser; `library` only when the user saves an upload to the Resume Library.
 * `writing` (summary and experience) and `scoring` (categories, career level) run at the same time.
 */
export const ANALYSIS_STAGES = [
  'upload', 'validating', 'extracting', 'structure', 'library', 'writing', 'scoring', 'salary', 'report', 'saving',
] as const;
export type AnalysisStage = (typeof ANALYSIS_STAGES)[number];

/** One line of the streamed response (application/x-ndjson). */
export type AnalysisEvent =
  | { type: 'stage'; stage: AnalysisStage; status: 'active' | 'done' }
  | { type: 'done'; id: string; duplicate: boolean; resumeId: string | null }
  | { type: 'error'; code: string; resumeId?: string | null };
