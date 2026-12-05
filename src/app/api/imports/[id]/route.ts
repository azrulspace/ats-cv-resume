import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getJob } from '@/lib/import/pipeline';

/** Current status of one of the user's import jobs (RLS: other users' jobs are not found). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in again.' } }, { status: 401 });
  const job = await getJob(db, id);
  if (!job) return NextResponse.json({ error: { code: 'not_found', message: 'Import not found.' } }, { status: 404 });
  return NextResponse.json({ job });
}
