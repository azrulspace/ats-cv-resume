/** The provider sometimes answers 503 (overloaded); evals wait and retry so one busy moment doesn't fail the run. */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e) {
      const retryable = (e as { retryable?: boolean }).retryable === true;
      if (!retryable || i >= attempts) throw e;
      await new Promise((r) => setTimeout(r, 3000 * i));
    }
  }
}
