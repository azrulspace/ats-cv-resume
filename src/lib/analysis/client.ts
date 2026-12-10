import { ANALYSIS_ERROR_CODES, type AnalysisErrorCode } from './errors';
import type { AnalysisEvent, AnalysisStage } from './stages';

/**
 * Browser side of starting an analysis (v1.4.1): posts the request and reads the server's
 * progress stream line by line, so the progress view only marks a step done when the server
 * says it is done. Shared by the Analysis page and the builder's report panel.
 */

export type StartBody = {
  requestId: string;
  language: 'en' | 'id';
  consent: true;
  source: { type: 'resume'; resumeId: string; pageCount?: number } | { type: 'upload'; fileType: 'pdf' | 'docx'; fileName: string; saveToLibrary?: boolean };
};

export type AnalysisOutcome =
  | { ok: true; id: string; resumeId: string | null }
  | { ok: false; code: AnalysisErrorCode; resumeId: string | null; lost: boolean };

export const toErrorCode = (value: unknown): AnalysisErrorCode =>
  (ANALYSIS_ERROR_CODES as readonly string[]).includes(String(value)) ? (value as AnalysisErrorCode) : 'internal';

export async function runAnalysisRequest(
  body: StartBody,
  onStage: (stage: AnalysisStage, status: 'active' | 'done') => void,
  fetchImpl: typeof fetch = fetch,
): Promise<AnalysisOutcome> {
  let res: Response;
  try {
    res = await fetchImpl('/api/analyses', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/x-ndjson' },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, code: 'internal', resumeId: null, lost: true };
  }
  // Errors found before the work starts (sign-in, bad request) come back as one JSON body.
  if (!res.ok || !res.body || !(res.headers.get('content-type') ?? '').includes('ndjson')) {
    const json = await res.json().catch(() => null);
    if (res.ok && json?.id) return { ok: true, id: json.id, resumeId: json.resumeId ?? null };
    return { ok: false, code: toErrorCode(json?.error?.code), resumeId: json?.error?.resumeId ?? null, lost: false };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let outcome: AnalysisOutcome | null = null;
  const handle = (line: string) => {
    if (!line.trim()) return;
    let event: AnalysisEvent;
    try { event = JSON.parse(line); } catch { return; }
    if (event.type === 'stage') onStage(event.stage, event.status);
    else if (event.type === 'done') outcome = { ok: true, id: event.id, resumeId: event.resumeId ?? null };
    else if (event.type === 'error') outcome = { ok: false, code: toErrorCode(event.code), resumeId: event.resumeId ?? null, lost: false };
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        handle(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
      }
    }
    handle(buffer);
  } catch {
    // The connection dropped mid-way: the server may still finish and save the report.
  }
  return outcome ?? { ok: false, code: 'internal', resumeId: null, lost: true };
}
