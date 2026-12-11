import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { cancelImport } from '@/lib/import/pipeline';

/** The user cancelled the import in the review step. Nothing is created. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in again.' } }, { status: 401 });
  try {
    return NextResponse.json({ job: await cancelImport(db, id) });
  } catch {
    return NextResponse.json({ error: { code: 'not_found', message: 'Import not found.' } }, { status: 404 });
  }
}
