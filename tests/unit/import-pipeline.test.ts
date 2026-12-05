// Import pipeline end to end against an in-memory Supabase: status steps, AI/OCR adapters,
// failures, and verified deletion of the original file.
import { readFileSync } from 'node:fs';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createFakeDb, type FakeDb } from './fake-supabase';
import { emptyExtraction } from '@/lib/import/schema';

const providers = vi.hoisted(() => ({
  ai: null as null | { extract: (text: string) => Promise<unknown> },
  ocr: null as null | { readPdf: (bytes: Uint8Array) => Promise<string> },
}));
vi.mock('@/lib/import/providers', () => ({
  getAiExtractor: () => providers.ai && { name: 'fake-ai', ...providers.ai },
  getOcrProvider: () => providers.ocr && { name: 'fake-ocr', ...providers.ocr },
  safeErrorInfo: () => 'Error',
  aiConfigured: () => !!providers.ai,
}));

import { startImport, advanceImport, sweepOwnJobs, getJob } from '@/lib/import/pipeline';

const USER = 'user-1';
const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/import/${name}`));
let fake: FakeDb;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => fake.client as any;

async function run(fileName: string, bytes: Uint8Array | null, aiConsent = false) {
  const job = await startImport(db(), { id: USER, email: 'u@example.test' }, { fileName, fileSize: bytes?.length || 1000, aiConsent });
  if (bytes) fake.files.set(job.filePath!, bytes);
  const path = job.filePath!;
  const seen: string[] = [];
  let current = job;
  for (let i = 0; i < 10 && !['completed', 'failed'].includes(current.status); i++) {
    current = await advanceImport(db(), job.id);
    seen.push(current.status);
  }
  return { job: current, seen, path };
}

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
    const { job, seen, path } = await run('resume-en.pdf', fixture('resume-en.pdf'));
    expect(seen).toEqual(['analyzing', 'creating', 'completed']);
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
    expect(fake.rpcCalls).toHaveLength(1);
    const sections = fake.rpcCalls[0].args.p_sections as { section_type: string; entries: { full_name?: string }[] }[];
    expect(sections[0].section_type).toBe('personal_info');
    expect(sections[0].entries[0].full_name).toBe('Nadia Pratama');
    expect(fake.rpcCalls[0].args.p_title).toBe('Nadia Pratama – Resume');
    expect(job.warnings.join(' ')).toContain('basic reading');
  });

  it('imports a DOCX', async () => {
    const { job } = await run('resume-id.docx', fixture('resume-id.docx'));
    expect(job.status).toBe('completed');
    expect(fake.files.size).toBe(0);
  });

  it('uses the AI extractor when the user agreed, and drops invented values', async () => {
    providers.ai = {
      extract: async () => ({
        ...emptyExtraction(),
        personal: { ...emptyExtraction().personal, full_name: 'Nadia Pratama', email: 'nadia.pratama@example.com' },
        summary: 'Award-winning CTO with 20 years of experience.',
      }),
    };
    const { job } = await run('resume-en.pdf', fixture('resume-en.pdf'), true);
    expect(job.usedAi).toBe(true);
    expect(job.warnings.join(' ')).toMatch(/left out 1 value/);
    const sections = fake.rpcCalls[0].args.p_sections as { section_type: string; entries: { summary?: string }[] }[];
    expect(sections.find(s => s.section_type === 'summary')!.entries[0].summary).toBe('');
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
    expect(job.warnings.join(' ')).toContain('AI reading wasn’t available');
  });

  it('sends a scanned PDF to OCR only with consent', async () => {
    providers.ocr = { readPdf: async () => readFileSync('tests/fixtures/import/resume-en.pdf') && 'Nadia Pratama\nnadia.pratama@example.com\nEXPERIENCE\nFrontend Developer Intern\nPT Contoh Digital\n• Built 12 reusable React components.' };
    const refused = await run('resume-scanned.pdf', fixture('resume-scanned.pdf'), false);
    expect(refused.job.status).toBe('failed');
    expect(refused.job.error?.code).toBe('scanned_needs_ai');
    expect(fake.files.has(refused.path)).toBe(false);

    const { job, seen } = await run('resume-scanned.pdf', fixture('resume-scanned.pdf'), true);
    expect(seen).toEqual(['ocr', 'analyzing', 'creating', 'completed']);
    expect(job.usedOcr).toBe(true);
    expect(job.warnings.join(' ')).toContain('OCR');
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
    expect(fake.rpcCalls).toHaveLength(0);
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
  });
});
