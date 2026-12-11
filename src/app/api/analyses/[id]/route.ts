import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { deleteAnalysis } from '@/lib/analysis/service';

/** Deletes one of the user's saved reports (RLS: another user's report counts as not found). */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: { code: 'unauthorized' } }, { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: { code: 'not_found' } }, { status: 404 });
  const ok = await deleteAnalysis(db, id);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: { code: 'not_found' } }, { status: 404 });
}
