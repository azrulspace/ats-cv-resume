import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { confirmImport, ReviewEditsSchema } from '@/lib/import/pipeline';
import { ImportError } from '@/lib/import/limits';

/** The user checked the extracted values (and may have corrected some): create the resume. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: { code: 'unauthorized', message: 'Please sign in again.' } }, { status: 401 });
  const body = ReviewEditsSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: { code: 'bad_request', message: 'Invalid request.' } }, { status: 400 });
  try {
    return NextResponse.json({ job: await confirmImport(db, id, body.data) });
  } catch (e) {
    const err = e instanceof ImportError ? e : new ImportError('internal');
    return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.code === 'internal' ? 404 : 400 });
  }
}
