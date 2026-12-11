/**
 * Real steps of one analysis, in order, as the server reports them while it works (v1.4.1).
 * `writing` (summary, experience, skills) and `scoring` (categories, career level) run at the same time.
 * Uploads are imported into the Resume Library first (import pipeline), so they have their own progress.
 */
export const ANALYSIS_STAGES = [
  'validating', 'extracting', 'structure', 'writing', 'scoring', 'salary', 'report', 'saving',
] as const;
export type AnalysisStage = (typeof ANALYSIS_STAGES)[number];

/** One line of the streamed response (application/x-ndjson). */
export type AnalysisEvent =
  | { type: 'stage'; stage: AnalysisStage; status: 'active' | 'done' }
  | { type: 'done'; id: string; duplicate: boolean; resumeId: string | null }
  | { type: 'error'; code: string; resumeId?: string | null };
