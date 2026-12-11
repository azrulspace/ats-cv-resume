// v1.4.1: an upload on the Analysis page becomes one Resume Library item through the import pipeline.
// A retry after a lost response continues the same import job, so the same file never becomes two resumes.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const uploads: string[] = [];
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ storage: { from: () => ({ upload: async (path: string) => { uploads.push(path); return { error: null }; } }) } }),
}));

import { uploadToLibrary } from '@/lib/import/client';

type Job = { id: string; status: string; filePath: string | null; resumeId: string | null; error: null | { code: string } };

/** A tiny server: creating, processing and confirming import jobs; `lose` drops one response after the server did the work. */
function server() {
  const jobs = new Map<string, Job>();
  let created = 0;
  let resumes = 0;
  const state = { lose: null as null | string, jobs, get created() { return created; }, get resumes() { return resumes; } };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url === '/api/imports' && method === 'POST') {
      const id = `job-${++created}`;
      const job: Job = { id, status: 'awaiting_upload', filePath: `u1/${id}.pdf`, resumeId: null, error: null };
      jobs.set(id, job);
      return json({ job });
    }
    const [, , , id, action] = url.split('/');
    const job = jobs.get(id);
    if (!job) return json({ error: { code: 'not_found' } }, 404);
    if (action === 'process') {
      const next: Record<string, string> = { awaiting_upload: 'analyzing', analyzing: 'review', creating: 'completed' };
      if (job.status === 'creating') { job.resumeId = `resume-${++resumes}`; }
      job.status = next[job.status] ?? job.status;
    } else if (action === 'confirm') {
      job.status = 'creating';
    }
    if (state.lose === `${action ?? 'get'}:${job.status}`) { state.lose = null; throw new TypeError('network'); }
    return json({ job: { ...job } });
  });
  return { state, fetchImpl };
}

const file = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });

describe('upload to the Resume Library from the Analysis page', () => {
  beforeEach(() => { uploads.length = 0; });

  it('imports the file into one resume with its own id', async () => {
    const { state, fetchImpl } = server();
    vi.stubGlobal('fetch', fetchImpl);
    const phases: string[] = [];
    const result = await uploadToLibrary(file, { aiConsent: false, language: 'en' }, p => phases.push(p));
    expect(result).toEqual({ ok: true, resumeId: 'resume-1', jobId: 'job-1' });
    expect(state.resumes).toBe(1);
    expect(uploads).toEqual(['u1/job-1.pdf']);
    expect(phases).toEqual(expect.arrayContaining(['uploading', 'reading', 'saving']));
  });

  it('a retry after the last answer was lost returns the same resume and creates nothing new', async () => {
    const { state, fetchImpl } = server();
    vi.stubGlobal('fetch', fetchImpl);
    let jobId: string | null = null;
    // The server creates the resume, but the browser never sees the answer.
    state.lose = 'process:completed';
    const first = await uploadToLibrary(file, { aiConsent: false, language: 'en', onJob: id => { jobId = id; } }, () => {});
    expect(first.ok).toBe(false);
    expect(state.resumes).toBe(1);

    const retry = await uploadToLibrary(file, { aiConsent: false, language: 'en', previousJobId: jobId }, () => {});
    expect(retry).toEqual({ ok: true, resumeId: 'resume-1', jobId: 'job-1' });
    expect(state.created).toBe(1); // no second import job
    expect(state.resumes).toBe(1); // no second resume
  });

  it('a retry continues a job that stopped part-way, and starts over only after a failed job', async () => {
    const { state, fetchImpl } = server();
    vi.stubGlobal('fetch', fetchImpl);
    let jobId: string | null = null;
    state.lose = 'process:review';
    expect((await uploadToLibrary(file, { aiConsent: false, language: 'en', onJob: id => { jobId = id; } }, () => {})).ok).toBe(false);
    const retry = await uploadToLibrary(file, { aiConsent: false, language: 'en', previousJobId: jobId }, () => {});
    expect(retry).toMatchObject({ ok: true, resumeId: 'resume-1' });
    expect(state.created).toBe(1);

    state.jobs.get('job-1')!.status = 'failed';
    const fresh = await uploadToLibrary(file, { aiConsent: false, language: 'en', previousJobId: 'job-1' }, () => {});
    expect(fresh).toMatchObject({ ok: true, jobId: 'job-2' });
  });
});
