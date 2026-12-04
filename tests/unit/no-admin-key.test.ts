// RLS7: user-facing code must never use the Supabase secret (service-role) key, which bypasses RLS.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('no service-role key in the app (RLS7)', () => {
  const files = sourceFiles('src');

  it('finds the app source files', () => expect(files.length).toBeGreaterThan(20));

  it.each(['SUPABASE_SERVICE_ROLE_KEY', 'supabase/admin', 'createAdminClient'])('no file references %s', needle => {
    const offenders = files.filter(f => readFileSync(f, 'utf8').includes(needle));
    expect(offenders).toEqual([]);
  });
});
