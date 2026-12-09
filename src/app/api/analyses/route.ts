import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { runAnalysis, StartAnalysisSchema } from '@/lib/analysis/service';
import { AnalysisError, ANALYSIS_ERROR_STATUS, type AnalysisErrorCode } from '@/lib/analysis/errors';

// One request covers reading the CV and one AI call (bounded by the adapter's timeout and one retry).
export const maxDuration = 300;

const fail = (code: AnalysisErrorCode) => NextResponse.json({ error: { code } }, { status: ANALYSIS_ERROR_STATUS[code] });

/** Runs a general analysis of one of the user's resumes or an uploaded file, and saves the report. */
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

  try {
    const { id, duplicate } = await runAnalysis(db, user.id, body.data);
    return NextResponse.json({ id, duplicate });
  } catch (e) {
    if (!(e instanceof AnalysisError)) console.error('[analysis] unexpected error:', e instanceof Error ? e.name : 'unknown');
    return fail(e instanceof AnalysisError ? e.code : 'internal');
  }
}
