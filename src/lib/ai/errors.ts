/** Classified AI failures. Messages never contain document content or provider details. */
export type AiErrorCode =
  | 'not_configured' | 'rate_limited' | 'timeout' | 'unavailable' | 'blocked'
  | 'truncated' | 'invalid_output' | 'bad_request' | 'internal';

export class AiError extends Error {
  constructor(public code: AiErrorCode, public status?: number) {
    super(`AI request failed: ${code}`);
    this.name = 'AiError';
  }
  get retryable(): boolean {
    return this.code === 'rate_limited' || this.code === 'unavailable';
  }
}
