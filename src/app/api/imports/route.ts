import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { startImport } from '@/lib/import/pipeline';
import { ImportError } from '@/lib/import/limits';
import { aiPolicy } from '@/lib/ai/config';
import { quotaStatus } from '@/lib/ai/usage';

const Body = z.object({
  fileName: z.string().min(1).max(255),
  fileSize: z.number().int().positive(),
  aiConsent: z.boolean(),
});

/** Creates an import job. The browser then uploads the file to the job's private storage path. */
export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in again.' } }, { status: 401 });

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: { code: 'bad_request', message: 'Invalid request.' } }, { status: 400 });

  try {
    const job = await startImport(db, user, body.data);
    return NextResponse.json({ job });
  } catch (e) {
    const err = e instanceof ImportError ? e : new ImportError('internal');
    const status = err.code === 'rate_limited' ? 429 : err.code === 'not_set_up' ? 503 : err.code === 'internal' ? 500 : 400;
    return NextResponse.json({ error: { code: err.code, message: err.message } }, { status });
  }
}

/**
 * Tells the import screen whether AI reading (and OCR for scanned PDFs) is available,
 * whether it runs in test mode (free tier: sample CVs only) and how many uses are left this month.
 */
export async function GET() {
  const policy = aiPolicy();
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  const quota = user && policy.enabled ? await quotaStatus(db, user.id, 'import') : null;
  const aiAvailable = policy.enabled && (quota?.setUp ?? false);
  return NextResponse.json({ aiAvailable, testMode: policy.testMode, quota: aiAvailable ? quota : null });
}
