import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { AnalysisFailedAfterSave, runAnalysis, StartAnalysisSchema } from '@/lib/analysis/service';
import { AnalysisError, ANALYSIS_ERROR_STATUS, type AnalysisErrorCode } from '@/lib/analysis/errors';
import type { AnalysisEvent } from '@/lib/analysis/stages';

// One request covers reading the CV and the AI calls (bounded by the adapter's timeouts and budget).
export const maxDuration = 300;

const fail = (code: AnalysisErrorCode, resumeId?: string | null) =>
  NextResponse.json({ error: { code, ...(resumeId ? { resumeId } : {}) } }, { status: ANALYSIS_ERROR_STATUS[code] });

const errorOf = (e: unknown): { code: AnalysisErrorCode; resumeId: string | null } => {
  if (!(e instanceof AnalysisError)) console.error('[analysis] unexpected error:', e instanceof Error ? e.name : 'unknown');
  return { code: e instanceof AnalysisError ? e.code : 'internal', resumeId: e instanceof AnalysisFailedAfterSave ? e.resumeId : null };
};

/**
 * Runs a general analysis of one of the user's resumes or an uploaded file, and saves the report.
 * With `Accept: application/x-ndjson` the response streams one JSON line per real step
 * (see src/lib/analysis/stages.ts) and ends with a `done` or `error` line; otherwise it is one JSON body.
 */
export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return fail('unauthorized');

  const raw = await request.json().catch(() => null);
  const body = StartAnalysisSchema.safeParse(raw);
  if (!body.success) {
    const consentMissing = !!raw && typeof raw === 'object' && (raw as { consent?: unknown }).consent !== true;
    return fail(consentMissing ? 'consent_required' : 'bad_request');
  }

  if (!(request.headers.get('accept') ?? '').includes('application/x-ndjson')) {
    try {
      const { id, duplicate, resumeId } = await runAnalysis(db, user.id, body.data);
      return NextResponse.json({ id, duplicate, resumeId });
    } catch (e) {
      const { code, resumeId } = errorOf(e);
      return fail(code, resumeId);
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AnalysisEvent) => {
        try { controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)); } catch { /* the browser went away: the analysis still finishes and is saved */ }
      };
      try {
        const result = await runAnalysis(db, user.id, body.data, (stage, status) => send({ type: 'stage', stage, status }));
        send({ type: 'done', ...result });
      } catch (e) {
        const { code, resumeId } = errorOf(e);
        send({ type: 'error', code, resumeId });
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  });
}
