// Import pipeline end to end against an in-memory Supabase: status steps, review step, AI/OCR adapters,
// fair-use quota, failures, and verified deletion of the original file.
import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createFakeDb, type FakeDb } from './fake-supabase';
import { emptyExtraction } from '@/lib/import/schema';

const providers = vi.hoisted(() => ({
  ai: null as null | { extract: (text: string) => Promise<unknown> },
  ocr: null as null | { readPdf: (bytes: Uint8Array) => Promise<{ text: string; usage: unknown }> },
}));
const USAGE = { model: 'gemini-test', inputTokens: 1000, outputTokens: 500, latencyMs: 900, costUsd: 0.00155 };
vi.mock('@/lib/import/providers', () => ({
  getAiExtractor: () => providers.ai && { name: 'fake-ai', ...providers.ai },
  getOcrProvider: () => providers.ocr && { name: 'fake-ocr', ...providers.ocr },
  safeErrorInfo: () => 'Error',
  aiConfigured: () => !!providers.ai,
}));

import { startImport, advanceImport, sweepOwnJobs, getJob, confirmImport, cancelImport, type ReviewEdits } from '@/lib/import/pipeline';
import { warningText } from '@/lib/import/limits';

const USER = 'user-1';
const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/import/${name}`));
let fake: FakeDb;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => fake.client as any;

/** Runs a job to the end. At the review step it confirms with `edits` (none by default). */
async function run(fileName: string, bytes: Uint8Array | null, aiConsent = false, edits: ReviewEdits | null = { personal: {} }) {
  const job = await startImport(db(), { id: USER, email: 'u@example.test' }, { fileName, fileSize: bytes?.length || 1000, aiConsent });
  if (bytes) fake.files.set(job.filePath!, bytes);
  const path = job.filePath!;
  const seen: string[] = [];
  let current = job;
  let reviewed: typeof job | null = null;
  for (let i = 0; i < 10 && !['completed', 'failed'].includes(current.status); i++) {
    current = await advanceImport(db(), job.id);
    seen.push(current.status);
    if (current.status === 'review') {
      reviewed = current;
      if (!edits) break;
      current = await confirmImport(db(), job.id, edits);
      seen.push(current.status);
    }
  }
  return { job: current, seen, path, reviewed };
}
const notes = (job: { warnings: unknown[] }) => job.warnings.map(w => warningText(w as string)).join(' ');
const created = () => fake.rpcCalls.filter(c => c.name === 'create_resume_with_sections');
const sectionsOf = (i = 0) => created()[i].args.p_sections as { section_type: string; entries: Record<string, unknown>[] }[];

beforeEach(() => {
  fake = createFakeDb(USER);
  providers.ai = null;
  providers.ocr = null;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('import pipeline', () => {
  it('says clearly when the database update for imports has not been applied', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const client = fake.client as any;
    const from = client.from;
    client.from = (table: string) => {
      if (table !== 'import_jobs') return from(table);
      const missing = { data: null, count: null, error: { code: 'PGRST205', message: 'table not found' } };
      const b: Record<string, unknown> = {};
      for (const m of ['select', 'insert', 'update', 'eq', 'gte', 'is', 'not', 'or', 'limit']) b[m] = () => b;
      b.single = async () => missing;
      b.maybeSingle = async () => missing;
      b.then = (resolve: (v: unknown) => void) => resolve(missing);
      return b;
    };
    await expect(startImport(db(), { id: USER }, { fileName: 'cv.pdf', fileSize: 1000, aiConsent: false }))
      .rejects.toMatchObject({ code: 'not_set_up' });
    expect(console.error).toHaveBeenCalledWith(expect.any(String), 'PGRST205');
  });

  it('imports a text PDF step by step, creates the resume and deletes the original', async () => {
    const { job, seen, path, reviewed } = await run('resume-en.pdf', fixture('resume-en.pdf'));
    expect(seen).toEqual(['analyzing', 'review', 'creating', 'completed']);
    // Review step: structured result, read by rules, original already deleted, text not kept.
    expect(reviewed!.review!.meta.reader).toBe('rules');
    expect(reviewed!.review!.data.personal.full_name).toBe('Nadia Pratama');
    expect(reviewed!.fileDeleted).toBe(true);
    expect(job.status).toBe('completed');
    expect(job.resumeId).toBe('resume-1');
    expect(job.usedAi).toBe(false);
    expect(job.fileDeleted).toBe(true);
    expect(fake.files.has(path)).toBe(false);
    // Temporary data is cleared; only the resume remains.
    const row = fake.tables.import_jobs[0];
    expect(row.extracted_text).toBeNull();
    expect(row.result).toBeNull();
    // One transactional create with Personal Information first.
    expect(created()).toHaveLength(1);
    const sections = sectionsOf();
    expect(sections[0].section_type).toBe('personal_info');
    expect(sections[0].entries[0].full_name).toBe('Nadia Pratama');
    expect(created()[0].args.p_title).toBe('Nadia Pratama – Resume');
    expect(notes(job)).toContain('basic reading');
    // No AI: no quota used.
    expect(fake.tables.ai_usage).toHaveLength(0);
  });

  it('imports a DOCX', async () => {
    const { job } = await run('resume-id.docx', fixture('resume-id.docx'));
    expect(job.status).toBe('completed');
    expect(fake.files.size).toBe(0);
  });

  it('uses the AI extractor when the user agreed, and drops invented values', async () => {
    providers.ai = {
      extract: async () => ({
        data: {
          ...emptyExtraction(),
          personal: { ...emptyExtraction().personal, full_name: 'Nadia Pratama', email: 'nadia.pratama@example.com' },
          summary: 'Award-winning CTO with 20 years of experience.',
        },
        uncertain: [{ field: 'personal.full_name', reason: 'Name split over two lines' }],
        usage: USAGE,
      }),
    };
    const { job, reviewed } = await run('resume-en.pdf', fixture('resume-en.pdf'), true);
    expect(job.usedAi).toBe(true);
    expect(notes(job)).toMatch(/left out 1 value/);
    expect(reviewed!.review!.meta).toMatchObject({ reader: 'ai', removed: 1, uncertain: [{ field: 'personal.full_name' }] });
    expect(sectionsOf().find(s => s.section_type === 'summary')!.entries[0].summary).toBe('');
    // One successful AI use, with token counts and cost recorded.
    expect(fake.tables.ai_usage).toEqual([expect.objectContaining({ feature: 'import', status: 'succeeded', input_tokens: 1000, output_tokens: 500 })]);
  });

  it('never calls the AI without consent', async () => {
    const extract = vi.fn();
    providers.ai = { extract };
    const { job } = await run('resume-en.pdf', fixture('resume-en.pdf'), false);
    expect(extract).not.toHaveBeenCalled();
    expect(job.usedAi).toBe(false);
  });

  it('falls back to basic reading when the AI fails', async () => {
    providers.ai = { extract: async () => { throw new Error('boom'); } };
    const { job } = await run('resume-en.pdf', fixture('resume-en.pdf'), true);
    expect(job.status).toBe('completed');
    expect(job.usedAi).toBe(false);
    expect(notes(job)).toContain('AI reading wasn’t available');
    // A failed provider call is tracked but not charged.
    expect(fake.tables.ai_usage).toEqual([expect.objectContaining({ status: 'failed' })]);
  });

  it('sends a scanned PDF to OCR only with consent', async () => {
    providers.ocr = { readPdf: async () => ({ text: 'Nadia Pratama\nnadia.pratama@example.com\nEXPERIENCE\nFrontend Developer Intern\nPT Contoh Digital\n• Built 12 reusable React components.', usage: USAGE }) };
    const refused = await run('resume-scanned.pdf', fixture('resume-scanned.pdf'), false);
    expect(refused.job.status).toBe('failed');
    expect(refused.job.error?.code).toBe('scanned_needs_ai');
    expect(fake.files.has(refused.path)).toBe(false);

    const { job, seen } = await run('resume-scanned.pdf', fixture('resume-scanned.pdf'), true);
    expect(seen).toEqual(['ocr', 'analyzing', 'review', 'creating', 'completed']);
    expect(job.usedOcr).toBe(true);
    expect(notes(job)).toContain('OCR');
  });

  it('fails clearly when OCR is not available', async () => {
    const { job } = await run('resume-scanned.pdf', fixture('resume-scanned.pdf'), true);
    expect(job.error?.code).toBe('ocr_unavailable');
  });

  it.each([
    ['malformed.pdf', 'malformed'],
    ['eleven-pages.pdf', 'too_many_pages'],
    ['fake.docx', 'malformed'],
  ])('fails %s with %s and deletes the file', async (name, code) => {
    const { job, path } = await run(name, fixture(name));
    expect(job.status).toBe('failed');
    expect(job.error?.code).toBe(code);
    expect(job.fileDeleted).toBe(true);
    expect(fake.files.has(path)).toBe(false);
    expect(created()).toHaveLength(0);
  });

  it('rejects a file whose content does not match its name', async () => {
    const { job } = await run('cv.docx', fixture('resume-en.pdf'));
    expect(job.error?.code).toBe('unsupported_type');
  });

  it('fails when the upload never arrived', async () => {
    const { job } = await run('resume-en.pdf', null);
    expect(job.error?.code).toBe('upload_missing');
  });

  it('checks type and size before creating a job', async () => {
    await expect(startImport(db(), { id: USER }, { fileName: 'cv.doc', fileSize: 10, aiConsent: false })).rejects.toMatchObject({ code: 'unsupported_type' });
    await expect(startImport(db(), { id: USER }, { fileName: 'cv.pdf', fileSize: 11 * 1024 * 1024, aiConsent: false })).rejects.toMatchObject({ code: 'too_large' });
    expect(fake.tables.import_jobs).toHaveLength(0);
  });

  it('limits imports per hour', async () => {
    for (let i = 0; i < 10; i++) await startImport(db(), { id: USER }, { fileName: 'cv.pdf', fileSize: 100, aiConsent: false });
    await expect(startImport(db(), { id: USER }, { fileName: 'cv.pdf', fileSize: 100, aiConsent: false })).rejects.toMatchObject({ code: 'rate_limited' });
  });

  it('does not report a file as deleted when deletion did not happen', async () => {
    fake.breakDelete = true;
    const { job, path } = await run('resume-en.pdf', fixture('resume-en.pdf'));
    expect(job.status).toBe('completed');
    expect(job.fileDeleted).toBe(false);
    expect(fake.files.has(path)).toBe(true);
    // The next sweep deletes it once storage works again.
    fake.breakDelete = false;
    await sweepOwnJobs(db(), USER);
    expect(fake.files.has(path)).toBe(false);
    expect((await getJob(db(), job.id))!.fileDeleted).toBe(true);
  });

  it('times out abandoned jobs and deletes their files', async () => {
    const job = await startImport(db(), { id: USER }, { fileName: 'cv.pdf', fileSize: 100, aiConsent: false });
    fake.files.set(job.filePath!, fixture('resume-en.pdf'));
    fake.tables.import_jobs[0].updated_at = new Date(Date.now() - 20 * 60_000).toISOString();
    await sweepOwnJobs(db(), USER);
    const after = (await getJob(db(), job.id))!;
    expect(after.status).toBe('failed');
    expect(after.error?.code).toBe('timed_out');
    expect(fake.files.size).toBe(0);
  });

  it('runs one step at a time per job', async () => {
    const job = await startImport(db(), { id: USER }, { fileName: 'resume-en.pdf', fileSize: 100, aiConsent: false });
    fake.files.set(job.filePath!, fixture('resume-en.pdf'));
    fake.tables.import_jobs[0].locked_until = new Date(Date.now() + 60_000).toISOString();
    const res = await advanceImport(db(), job.id);
    expect(res.status).toBe('awaiting_upload'); // locked: nothing ran
  });

  it("can't see or advance another user's job", async () => {
    const job = await startImport(db(), { id: USER }, { fileName: 'resume-en.pdf', fileSize: 100, aiConsent: false });
    const other = createFakeDb('user-2');
    other.tables = fake.tables;
    other.files = fake.files;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await expect(advanceImport(other.client as any, job.id)).rejects.toMatchObject({ code: 'internal' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(await getJob(other.client as any, job.id)).toBeNull();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await expect(confirmImport(other.client as any, job.id, { personal: {} })).rejects.toBeTruthy();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await expect(cancelImport(other.client as any, job.id)).rejects.toBeTruthy();
    expect((await getJob(db(), job.id))!.status).toBe('awaiting_upload');
  });

  it('applies the user\'s review edits and leaves out unticked entries', async () => {
    const { job } = await run('resume-en.pdf', fixture('resume-en.pdf'), false, {
      personal: { full_name: 'Nadia P.', city: 'Bandung' },
      summary: 'Edited summary.',
      exclude: { experience: [0] },
    });
    expect(job.status).toBe('completed');
    const sections = sectionsOf();
    expect(sections[0].entries[0]).toMatchObject({ full_name: 'Nadia P.', city: 'Bandung' });
    expect(sections.find(s => s.section_type === 'summary')!.entries[0].summary).toBe('Edited summary.');
    const reviewedJobs = await run('resume-en.pdf', fixture('resume-en.pdf'), false, null);
    const allJobs = reviewedJobs.reviewed!.review!.data.experience.length;
    expect(sections.find(s => s.section_type === 'experience')!.entries).toHaveLength(allJobs - 1);
  });

  it('cancelling in the review step creates nothing', async () => {
    const { job, reviewed } = await run('resume-en.pdf', fixture('resume-en.pdf'), false, null);
    expect(job.status).toBe('review');
    const cancelled = await cancelImport(db(), reviewed!.id);
    expect(cancelled.status).toBe('failed');
    expect(cancelled.error?.code).toBe('cancelled');
    expect(created()).toHaveLength(0);
    expect(fake.tables.import_jobs[0].result).toBeNull();
  });

  it('waits in review: advancing does nothing until the user confirms', async () => {
    const { reviewed } = await run('resume-en.pdf', fixture('resume-en.pdf'), false, null);
    const again = await advanceImport(db(), reviewed!.id);
    expect(again.status).toBe('review');
    expect(created()).toHaveLength(0);
  });

  it('times out a review after an hour and clears the result', async () => {
    const { reviewed } = await run('resume-en.pdf', fixture('resume-en.pdf'), false, null);
    fake.tables.import_jobs[0].updated_at = new Date(Date.now() - 30 * 60_000).toISOString();
    await sweepOwnJobs(db(), USER);
    expect((await getJob(db(), reviewed!.id))!.status).toBe('review');
    fake.tables.import_jobs[0].updated_at = new Date(Date.now() - 61 * 60_000).toISOString();
    await sweepOwnJobs(db(), USER);
    const after = (await getJob(db(), reviewed!.id))!;
    expect(after.status).toBe('failed');
    expect(after.error?.code).toBe('timed_out');
    expect(fake.tables.import_jobs[0].result).toBeNull();
  });

  it('uses basic reading when the monthly AI limit is reached, without calling the AI', async () => {
    const extract = vi.fn();
    providers.ai = { extract };
    process.env.AI_IMPORT_MONTHLY_LIMIT = '0';
    try {
      const { job } = await run('resume-en.pdf', fixture('resume-en.pdf'), true);
      expect(extract).not.toHaveBeenCalled();
      expect(job.status).toBe('completed');
      expect(notes(job)).toContain('used all AI readings for this month');
    } finally {
      delete process.env.AI_IMPORT_MONTHLY_LIMIT;
    }
  });

  it('refuses a scanned PDF when the monthly AI limit is reached', async () => {
    providers.ocr = { readPdf: vi.fn() };
    process.env.AI_IMPORT_MONTHLY_LIMIT = '0';
    try {
      const { job } = await run('resume-scanned.pdf', fixture('resume-scanned.pdf'), true);
      expect(job.error?.code).toBe('ai_quota_exceeded');
      expect(providers.ocr.readPdf).not.toHaveBeenCalled();
    } finally {
      delete process.env.AI_IMPORT_MONTHLY_LIMIT;
    }
  });

  it('counts OCR and extraction as one AI use', async () => {
    providers.ocr = { readPdf: async () => ({ text: 'Nadia Pratama\nnadia.pratama@example.com\nEXPERIENCE\nFrontend Developer Intern\nPT Contoh Digital', usage: USAGE }) };
    providers.ai = { extract: async (text: string) => ({ data: { ...emptyExtraction(), personal: { ...emptyExtraction().personal, full_name: text.split('\n')[0] } }, uncertain: [], usage: USAGE }) };
    await run('resume-scanned.pdf', fixture('resume-scanned.pdf'), true);
    expect(fake.tables.ai_usage).toEqual([expect.objectContaining({ status: 'succeeded', input_tokens: 2000, output_tokens: 1000 })]);
  });

  it('does not return AI output when its use could not be committed', async () => {
    providers.ai = {
      extract: async () => {
        // Something else closed the reservation while the AI was running.
        for (const r of fake.tables.ai_usage) r.status = 'failed';
        return { data: { ...emptyExtraction(), personal: { ...emptyExtraction().personal, full_name: 'Nadia Pratama' } }, uncertain: [], usage: USAGE };
      },
    };
    const { job } = await run('resume-en.pdf', fixture('resume-en.pdf'), true);
    expect(job.usedAi).toBe(false);
    expect(notes(job)).toContain('AI reading wasn’t available');
  });

  it('still imports on a database without the v1.3.2 migration (no review step, no AI quota)', async () => {
    fake.preV132 = true;
    providers.ai = { extract: vi.fn() };
    const { job, seen } = await run('resume-en.pdf', fixture('resume-en.pdf'), true);
    expect(seen).toEqual(['analyzing', 'creating', 'completed']);
    expect(job.status).toBe('completed');
    expect(providers.ai.extract).not.toHaveBeenCalled();
  });
});
