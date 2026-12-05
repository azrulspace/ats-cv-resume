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
}

export function createFakeDb(userId: string): FakeDb {
  const db: FakeDb = { tables: { import_jobs: [], profiles: [], resumes: [] }, files: new Map(), rpcCalls: [], client: null, breakDelete: false };

  function query(table: string) {
    const filters: ((r: Row) => boolean)[] = [(r) => table !== 'import_jobs' || r.user_id === userId];
    let op: 'select' | 'insert' | 'update' | 'upsert' = 'select';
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
        rows().push(row);
        return { data: returning ? [row] : null, error: null };
      }
      const matched = rows().filter(r => filters.every(f => f(r))).slice(0, limit);
      if (op === 'update') {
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
      eq(col: string, val: unknown) { filters.push(r => r[col] === val); return builder; },
      gte(col: string, val: string) { filters.push(r => String(r[col]) >= val); return builder; },
      is(col: string, val: null) { filters.push(r => (r[col] ?? null) === val); return builder; },
      not(col: string, _op: 'in', list: string) {
        const values = list.replace(/[()]/g, '').split(',');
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
          if (operator === 'lt') return r[col] != null && Date.parse(String(r[col])) < Date.parse(value);
          return false;
        }));
        return builder;
      },
      limit(n: number) { limit = n; return builder; },
      single: async () => {
        const res = run();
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
      const id = `resume-${db.rpcCalls.length}`;
      db.tables.resumes.push({ id, user_id: userId, title: args.p_title, sections: args.p_sections });
      return { data: id, error: null };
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
