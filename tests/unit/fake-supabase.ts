/**
 * Small in-memory stand-in for the parts of the Supabase client the import pipeline uses:
 * table queries (filters, insert/update/select, single/maybeSingle, count), rpc and storage.
 * Every query is scoped to one user, like Row Level Security.
 */
type Row = Record<string, unknown>;

export interface FakeDb {
  tables: Record<string, Row[]>;
  files: Map<string, Uint8Array>;
  rpcCalls: { name: string; args: Row }[];
  client: unknown;
  /** Make storage.remove() silently keep files (to test verified deletion). */
  breakDelete: boolean;
  /** Simulate a database without the v1.3.2 migration ('review' status rejected, no AI functions). */
  preV132: boolean;
  /** Simulate a database without the v1.3.4 resume_analyses table. */
  missingAnalyses: boolean;
  /** Make inserts into resume_analyses fail. */
  failAnalysisInsert: boolean;
  /** Simulate a database without the v1.4.1 columns (content_hash, resume_updated_at). */
  preV141: boolean;
  /** Monthly import limit used by the fake reserve_ai_usage (the server passes its own). */
  calls: { create: number };
}

export function createFakeDb(userId: string): FakeDb {
  const db: FakeDb = {
    tables: { import_jobs: [], profiles: [], resumes: [], ai_usage: [], resume_analyses: [], resume_sections: [] }, files: new Map(), rpcCalls: [], client: null,
    breakDelete: false, preV132: false, missingAnalyses: false, failAnalysisInsert: false, preV141: false, calls: { create: 0 },
  };

  function query(table: string) {
    // Row Level Security: own rows only (resume_sections through their resume).
    const owns = (r: Row) => table === 'resume_sections'
      ? (db.tables.resumes ?? []).some(x => x.id === r.resume_id && x.user_id === userId)
      : !['import_jobs', 'ai_usage', 'resume_analyses', 'resumes'].includes(table) || r.user_id === userId;
    const filters: ((r: Row) => boolean)[] = [owns];
    let op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    let orderBy: string | null = null;
    let payload: Row | null = null;
    let returning = false;
    let head = false;
    let limit = Infinity;

    const rows = () => db.tables[table] ??= [];
    const run = () => {
      if (op === 'insert' || op === 'upsert') {
        const row = { ...payload };
        if (table === 'import_jobs') {
          Object.assign(row, {
            status: 'awaiting_upload', file_deleted_at: null, page_count: null, used_ocr: false, used_ai: false,
            extracted_text: null, result: null, warnings: [], error_code: null, error_message: null, resume_id: null,
            locked_until: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...payload,
          });
          if (row.user_id !== userId) return { data: null, error: { message: 'RLS' } };
        }
        if (table === 'resume_analyses') {
          if (db.missingAnalyses) return { data: null, error: { code: 'PGRST205', message: 'table not found' } };
          if (row.user_id !== userId) return { data: null, error: { code: '42501', message: 'RLS' } };
          if (rows().some(r => r.user_id === row.user_id && r.request_id === row.request_id)) return { data: null, error: { code: '23505', message: 'duplicate' } };
          row.id ??= `analysis-${rows().length + 1}`;
          row.created_at ??= new Date().toISOString();
          if (db.failAnalysisInsert) return { data: null, error: { code: '23514', message: 'check' } };
          if (db.preV141 && ('content_hash' in row || 'resume_updated_at' in row)) return { data: null, error: { code: 'PGRST204', message: 'column not found' } };
        }
        rows().push(row);
        return { data: returning ? [row] : null, error: null };
      }
      if (table === 'resume_analyses' && db.missingAnalyses) return { data: null, count: null, error: { code: 'PGRST205', message: 'table not found' } };
      let matched = rows().filter(r => filters.every(f => f(r)));
      if (orderBy) matched = [...matched].sort((a, b) => Number(a[orderBy!]) - Number(b[orderBy!]));
      matched = matched.slice(0, limit);
      if (op === 'delete') {
        db.tables[table] = rows().filter(r => !matched.includes(r));
        return { data: returning ? matched.map(r => ({ ...r })) : null, error: null };
      }
      if (op === 'update') {
        if (table === 'import_jobs' && db.preV132 && payload?.status === 'review') {
          return { data: null, error: { code: '23514', message: 'check constraint' } };
        }
        for (const r of matched) Object.assign(r, payload);
        return { data: returning ? matched.map(r => ({ ...r })) : null, error: null };
      }
      return { data: head ? null : matched.map(r => ({ ...r })), count: matched.length, error: null };
    };

    const builder = {
      select(_cols?: string, opts?: { count?: string; head?: boolean }) { if (op !== 'select') returning = true; head = !!opts?.head; return builder; },
      insert(v: Row) { op = 'insert'; payload = v; return builder; },
      upsert(v: Row) { op = 'upsert'; payload = v; return builder; },
      update(v: Row) { op = 'update'; payload = v; return builder; },
      delete() { op = 'delete'; return builder; },
      order(col: string) { if (col === 'position') orderBy = col; return builder; },
      eq(col: string, val: unknown) { filters.push(r => r[col] === val); return builder; },
      gte(col: string, val: string) { filters.push(r => String(r[col]) >= val); return builder; },
      is(col: string, val: null) { filters.push(r => (r[col] ?? null) === val); return builder; },
      not(col: string, op: 'in' | 'is', list: string | null) {
        if (op === 'is') { filters.push(r => (r[col] ?? null) !== list); return builder; }
        const values = (list ?? '').replace(/[()]/g, '').split(',');
        filters.push(r => !values.includes(String(r[col])));
        return builder;
      },
      or(expr: string) {
        // Supports "locked_until.is.null,locked_until.lt.<iso>"
        const parts = expr.split(/,(?=[a-z_]+\.)/);
        filters.push(r => parts.some(p => {
          const [col, operator, ...rest] = p.split('.');
          const value = rest.join('.');
          if (operator === 'is') return (r[col] ?? null) === null;
          if (operator === 'eq') return String(r[col]) === value;
          if (operator === 'lt') return r[col] != null && Date.parse(String(r[col])) < Date.parse(value);
          return false;
        }));
        return builder;
      },
      limit(n: number) { limit = n; return builder; },
      single: async () => {
        const res = run();
        if (res.error) return { data: null, error: res.error };
        const list = (res.data ?? []) as Row[];
        return list.length === 1 ? { data: list[0], error: null } : { data: null, error: { message: 'not one row' } };
      },
      maybeSingle: async () => {
        const res = run();
        const list = (res.data ?? []) as Row[];
        return { data: list[0] ?? null, error: null };
      },
      then(resolve: (v: unknown) => void, reject: (e: unknown) => void) {
        try { resolve(run()); } catch (e) { reject(e); }
      },
    };
    return builder;
  }

  const ownPath = (path: string) => path.startsWith(`${userId}/`);
  db.client = {
    from: (table: string) => query(table),
    rpc: async (name: string, args: Row) => {
      db.rpcCalls.push({ name, args });
      if (name === 'create_resume_with_sections') {
        const id = `resume-${++db.calls.create}`;
        db.tables.resumes.push({ id, user_id: userId, title: args.p_title, sections: args.p_sections });
        return { data: id, error: null };
      }
      if (db.preV132) return { data: null, error: { code: 'PGRST202', message: 'function not found' } };
      const usage = db.tables.ai_usage;
      if (name === 'reserve_ai_usage') {
        // Same rules as the SQL function (idempotency, one running task, monthly successes).
        const used = usage.filter(r => r.feature === args.p_feature && r.status === 'succeeded').length;
        const existing = usage.find(r => r.feature === args.p_feature && r.request_key === args.p_request_key);
        if (existing) return { data: { status: 'duplicate', id: existing.id, state: existing.status, used, limit: args.p_monthly_limit }, error: null };
        if (usage.some(r => r.status === 'reserved')) return { data: { status: 'busy', used, limit: args.p_monthly_limit }, error: null };
        if (used >= (args.p_monthly_limit as number)) return { data: { status: 'quota_exceeded', used, limit: args.p_monthly_limit }, error: null };
        const id = `usage-${usage.length + 1}`;
        usage.push({ id, user_id: userId, feature: args.p_feature, request_key: args.p_request_key, status: 'reserved', created_at: new Date().toISOString() });
        return { data: { status: 'reserved', id, state: 'reserved', used, limit: args.p_monthly_limit }, error: null };
      }
      if (name === 'finish_ai_usage') {
        const row = usage.find(r => r.id === args.p_id && r.status === 'reserved');
        if (!row) return { data: false, error: null };
        Object.assign(row, { status: args.p_outcome, model: args.p_model, input_tokens: args.p_input_tokens, output_tokens: args.p_output_tokens, cost_usd: args.p_cost_usd, error_code: args.p_error_code });
        return { data: true, error: null };
      }
      return { data: null, error: { code: 'PGRST202', message: 'unknown function' } };
    },
    storage: {
      from: () => ({
        download: async (path: string) => {
          const bytes = ownPath(path) ? db.files.get(path) : undefined;
          return bytes ? { data: new Blob([bytes as BlobPart]), error: null } : { data: null, error: { message: 'Object not found' } };
        },
        remove: async (paths: string[]) => {
          const removed = [];
          for (const p of paths) if (ownPath(p) && !db.breakDelete && db.files.delete(p)) removed.push({ name: p });
          return { data: removed, error: null };
        },
        list: async (folder: string, opts?: { search?: string }) => {
          const names = [...db.files.keys()]
            .filter(k => k.startsWith(`${folder}/`) && ownPath(k))
            .map(k => k.slice(folder.length + 1))
            .filter(n => !opts?.search || n.includes(opts.search));
          return { data: names.map(name => ({ name })), error: null };
        },
      }),
    },
  };
  return db;
}
