import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { advanceImport } from '@/lib/import/pipeline';
import { ImportError } from '@/lib/import/limits';

// One step per request; the AI and OCR steps are the longest (see PLANS.md §8, D6).
export const maxDuration = 150;

/** Runs the next processing step of an import job and returns its new status. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in again.' } }, { status: 401 });
  try {
    const job = await advanceImport(db, id);
    return NextResponse.json({ job });
  } catch (e) {
    const message = e instanceof ImportError ? e.message : 'Something went wrong.';
    return NextResponse.json({ error: { code: 'not_found', message } }, { status: 404 });
  }
}
