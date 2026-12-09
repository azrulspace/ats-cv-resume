/** Analysis error codes. The browser shows a translated message per code (never server text). */
export const ANALYSIS_ERROR_CODES = [
  'unauthorized', 'bad_request', 'consent_required', 'ai_unavailable', 'not_set_up', 'not_found',
  'upload_missing', 'unsupported_type', 'unreadable', 'scanned', 'too_short', 'delete_failed',
  'busy', 'quota_exceeded', 'daily_limit', 'global_limit', 'ai_failed', 'save_failed', 'internal',
] as const;
export type AnalysisErrorCode = (typeof ANALYSIS_ERROR_CODES)[number];

export const ANALYSIS_ERROR_STATUS: Record<AnalysisErrorCode, number> = {
  unauthorized: 401, bad_request: 400, consent_required: 400, ai_unavailable: 503, not_set_up: 503, not_found: 404,
  upload_missing: 400, unsupported_type: 400, unreadable: 422, scanned: 422, too_short: 422, delete_failed: 500,
  busy: 429, quota_exceeded: 429, daily_limit: 429, global_limit: 429, ai_failed: 502, save_failed: 500, internal: 500,
};

export class AnalysisError extends Error {
  constructor(public code: AnalysisErrorCode) {
    super(code);
    this.name = 'AnalysisError';
  }
}
