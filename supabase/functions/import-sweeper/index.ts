// Supabase Edge Function: import-sweeper (decision D6)
// -----------------------------------------------------------------------------
// Runs on a schedule (Supabase Cron, every 10 minutes). Removes original resume
// files that are no longer needed, for ALL users:
//   1. jobs that stopped progressing for 15+ minutes  -> marked failed (timed_out)
//      (jobs waiting for the user's review: after 60 minutes; their file is already gone)
//   2. finished/failed jobs whose file still exists    -> file deleted
//   3. any file older than 60 minutes                  -> file deleted
//   4. files in the bucket with no job (orphans)       -> deleted after 60 minutes
// Each deletion is verified by listing the folder again.
// Uses the project's service-role key, which Supabase provides to Edge Functions
// automatically (SUPABASE_SERVICE_ROLE_KEY). It never leaves Supabase.
// Logs contain counts and job ids only, never file contents or names.
// -----------------------------------------------------------------------------
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKET = 'resume-imports';
const STALE_MINUTES = 15;
const REVIEW_STALE_MINUTES = 60;
const MAX_AGE_MINUTES = 60;

Deno.serve(async (req) => {
  const secret = Deno.env.get('SWEEPER_SECRET');
  // Optional extra check on top of Supabase's JWT verification.
  if (secret && req.headers.get('x-sweeper-secret') !== secret) {
    return new Response('Forbidden', { status: 403 });
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
  const now = new Date().toISOString();
  const report = { timedOut: 0, deleted: 0, orphansDeleted: 0, failedDeletes: 0 };

  // 1. Stalled jobs.
  const { data: stalled } = await db.from('import_jobs')
    .update({ status: 'failed', error_code: 'timed_out', error_message: 'The import took too long and was stopped. Please try again.',
              extracted_text: null, result: null, locked_until: null, updated_at: now })
    .not('status', 'in', '(completed,failed,review)')
    .lt('updated_at', ago(STALE_MINUTES))
    .select('id');
  const { data: stalledReviews } = await db.from('import_jobs')
    .update({ status: 'failed', error_code: 'timed_out', error_message: 'The import took too long and was stopped. Please try again.',
              extracted_text: null, result: null, locked_until: null, updated_at: now })
    .eq('status', 'review')
    .lt('updated_at', ago(REVIEW_STALE_MINUTES))
    .select('id');
  report.timedOut = (stalled?.length ?? 0) + (stalledReviews?.length ?? 0);

  // 2 + 3. Files that should be gone.
  const { data: jobs } = await db.from('import_jobs')
    .select('id, status, file_path, created_at')
    .is('file_deleted_at', null)
    .not('file_path', 'is', null)
    .or(`status.in.(completed,failed),created_at.lt.${ago(MAX_AGE_MINUTES)}`)
    .limit(500);

  for (const job of jobs ?? []) {
    const path = job.file_path as string;
    const folder = path.slice(0, path.lastIndexOf('/'));
    const name = path.slice(path.lastIndexOf('/') + 1);
    await db.storage.from(BUCKET).remove([path]);
    const { data: left, error } = await db.storage.from(BUCKET).list(folder, { search: name });
    const gone = !error && !(left ?? []).some((o) => o.name === name);
    if (gone) {
      await db.from('import_jobs').update({ file_path: null, file_deleted_at: now, extracted_text: null, result: null }).eq('id', job.id);
      report.deleted++;
    } else {
      report.failedDeletes++;
      console.error('[import-sweeper] could not delete file for job', job.id);
    }
  }

  // 4. Orphans: files without a job row (a job row that was never created, or a v1.3.4 analysis
  //    upload, analysis-<id>.ext, whose request never reached the server).
  const { data: folders } = await db.storage.from(BUCKET).list('', { limit: 1000 });
  for (const folder of folders ?? []) {
    const { data: files } = await db.storage.from(BUCKET).list(folder.name, { limit: 1000 });
    const old = (files ?? []).filter((f) => f.created_at && f.created_at < ago(MAX_AGE_MINUTES));
    if (!old.length) continue;
    const paths = old.map((f) => `${folder.name}/${f.name}`);
    const { data: removed } = await db.storage.from(BUCKET).remove(paths);
    report.orphansDeleted += removed?.length ?? 0;
  }

  console.log('[import-sweeper]', JSON.stringify(report));
  return new Response(JSON.stringify(report), { headers: { 'Content-Type': 'application/json' } });
});
