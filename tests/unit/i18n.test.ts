import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { clientMessages, getDictionary } from '@/lib/i18n/dictionaries';
import { interpolate, plural, formatCurrency, formatDate, formatNumber } from '@/lib/i18n/format';
import { isLocale, landingPath, toLocale, LOCALE_INIT_SCRIPT } from '@/lib/i18n/config';
import {
  degreeLine, displayMonth, docWords, isDefaultSectionTitle, monthNames, sectionTitle,
  toResumeLanguage, valueLabel, EMPLOYMENT_TYPES, PROFICIENCY_LEVELS, SECTION_TITLES,
} from '@/lib/i18n/document';
import { useResumeStore } from '@/lib/store/resumeStore';
import type { Resume, SectionType } from '@/types/resume';

const en = getDictionary('en');
const id = getDictionary('id');

type Leaf = { path: string; en: unknown; id: unknown };

/** Every leaf of the English dictionary, paired with the Indonesian value at the same path. */
function leaves(a: unknown, b: unknown, path: string[] = []): Leaf[] {
  if (typeof a !== 'object' || a === null) return [{ path: path.join('.'), en: a, id: b }];
  return Object.keys(a).flatMap(k => leaves((a as Record<string, unknown>)[k], (b as Record<string, unknown> | undefined)?.[k], [...path, k]));
}

function keyPaths(o: unknown, path: string[] = []): string[] {
  if (typeof o !== 'object' || o === null) return [path.join('.')];
  return Object.keys(o).flatMap(k => keyPaths((o as Record<string, unknown>)[k], [...path, k]));
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

describe('dictionaries', () => {
  it('Indonesian has exactly the English keys (no missing, no extra)', () => {
    expect(keyPaths(id).sort()).toEqual(keyPaths(en).sort());
  });

  it('every message is a non-empty string', () => {
    for (const l of leaves(en, id)) {
      expect(typeof l.en, l.path).toBe('string');
      expect(typeof l.id, l.path).toBe('string');
      expect((l.en as string).trim(), `en ${l.path}`).not.toBe('');
      expect((l.id as string).trim(), `id ${l.path}`).not.toBe('');
    }
  });

  it('both languages use the same {placeholders}', () => {
    for (const l of leaves(en, id)) {
      expect(placeholders(l.id as string), l.path).toEqual(placeholders(l.en as string));
    }
  });

  it('plural messages have one and other forms that both carry {count}', () => {
    // editor.dnd.items holds noun forms ("bullet" / "bullets"), not counted messages.
    const plurals = leaves(en, id).filter(l => /\.(one|other)$/.test(l.path) && !l.path.startsWith('editor.dnd.items'));
    expect(plurals.length).toBeGreaterThan(5);
    for (const l of plurals) {
      expect(l.en as string, l.path).toContain('{count}');
      expect(l.id as string, l.path).toContain('{count}');
    }
  });

  it('brand and product names stay untranslated', () => {
    for (const l of leaves(en, id)) {
      for (const name of ['Ordalincv', 'Google', 'Gemini', 'LinkedIn', 'GitHub', 'PDF', 'DOCX']) {
        if ((l.en as string).includes(name)) expect(l.id as string, `${l.path} keeps ${name}`).toContain(name);
      }
    }
  });

  it('client messages leave out the server-only namespaces', () => {
    const client = clientMessages(en) as Record<string, unknown>;
    expect(client.landing).toBeUndefined();
    expect(client.login).toBeUndefined();
    expect(client.editor).toBeDefined();
  });

  it('every message key is used somewhere in the app', () => {
    const src = files('src').filter(f => !f.includes(join('lib', 'i18n', 'messages'))).map(f => readFileSync(f, 'utf8')).join('\n');
    // Parents whose children are picked by a runtime value (step name, error code, section type…).
    const dynamic = ['importer.steps', 'importer.errors', 'importer.warnings', 'editor.ats.checks', 'editor.ats.severity',
      'editor.sectionDescriptions', 'editor.dnd.items', 'guidance', 'landing', 'common.months',
      'salary.families', 'salary.industries', 'salary.groups', 'salary.bases', 'salary.mascoGroups'];
    const unused: string[] = [];
    const walk = (o: unknown, path: string[]) => {
      if (typeof o !== 'object' || o === null || Array.isArray(o)) return;
      const obj = o as Record<string, unknown>;
      if ('one' in obj && 'other' in obj) return;
      for (const [k, v] of Object.entries(obj)) {
        const full = [...path, k].join('.');
        if (dynamic.some(d => full.startsWith(d))) continue;
        // Read as `.key`, `['key']`, a `key:` lookup table or a destructured `{ key }`.
        const used = new RegExp(`(\\.${k}\\b|\\['${k}'\\]|['"]${k}['"]|\\b${k}:|[{,]\\s*${k}\\s*[,}])`).test(src);
        if (!used) unused.push(full);
        walk(v, [...path, k]);
      }
    };
    walk(en, []);
    expect(unused).toEqual([]);
  });
});

describe('message bundles stay out of client code', () => {
  it('no client component imports the message files or the full dictionary at runtime', () => {
    const offenders = files('src').filter(f => {
      const s = readFileSync(f, 'utf8');
      if (!/^['"]use client['"]/m.test(s)) return false;
      return /from '@\/lib\/i18n\/messages/.test(s) || /^import (?!type)[^;]*from '@\/lib\/i18n\/(dictionaries|server)'/m.test(s);
    });
    expect(offenders).toEqual([]);
  });

  it('the dictionary module is server-only', () => {
    expect(readFileSync('src/lib/i18n/dictionaries.ts', 'utf8')).toMatch(/^import 'server-only';/);
  });
});

describe('formatting', () => {
  it('fills placeholders and keeps unknown ones', () => {
    expect(interpolate('Hi {name}, {n} left', { name: 'Ana', n: 3 })).toBe('Hi Ana, 3 left');
    expect(interpolate('Keep {this}')).toBe('Keep {this}');
  });

  it('picks the plural form for the language', () => {
    const forms = { one: '{count} file', other: '{count} files' };
    expect(plural('en', 1, forms)).toBe('1 file');
    expect(plural('en', 2, forms)).toBe('2 files');
    // Indonesian has no grammatical plural: Intl gives "other" for every count.
    expect(plural('id', 1, { one: '{count} berkas', other: '{count} berkas' })).toBe('1 berkas');
  });

  it('formats numbers, money and dates per locale', () => {
    expect(formatNumber('en', 1234567.5)).toBe('1,234,567.5');
    expect(formatNumber('id', 1234567.5)).toBe('1.234.567,5');
    expect(formatCurrency('id', 15000000, 'IDR')).toMatch(/^Rp\s?15\.000\.000$/);
    expect(formatCurrency('en', 1500, 'USD')).toMatch(/1,500/);
    const d = new Date(Date.UTC(2026, 11, 9, 12));
    expect(formatDate('en', d, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })).toBe('9 December 2026');
    expect(formatDate('id', d, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })).toBe('9 Desember 2026');
  });
});

describe('locale config', () => {
  it('falls back to English for anything unknown', () => {
    expect(toLocale('id')).toBe('id');
    expect(toLocale('fr')).toBe('en');
    expect(toLocale(undefined)).toBe('en');
    expect(isLocale('en')).toBe(true);
    expect(isLocale('EN')).toBe(false);
  });

  it('maps each language to its landing page', () => {
    expect(landingPath('en')).toBe('/');
    expect(landingPath('id')).toBe('/id');
  });

  it('the pre-paint script sets <html lang> from the URL, then the cookie', () => {
    const run = (pathname: string, cookie: string) => {
      const documentElement = { lang: '' };
      new Function('location', 'document', LOCALE_INIT_SCRIPT)({ pathname }, { cookie, documentElement });
      return documentElement.lang;
    };
    expect(run('/', 'ordalincv-locale=id')).toBe('en');
    expect(run('/id', '')).toBe('id');
    expect(run('/dashboard', 'a=1; ordalincv-locale=id')).toBe('id');
    expect(run('/dashboard', '')).toBe('en');
  });
});

describe('resume document language', () => {
  it('has a title for every section type in both languages', () => {
    for (const type of Object.keys(SECTION_TITLES.en) as SectionType[]) {
      expect(SECTION_TITLES.en[type]).toBeTruthy();
      expect(SECTION_TITLES.id[type]).toBeTruthy();
    }
    expect(sectionTitle('experience', 'id')).toBe('Pengalaman Kerja');
  });

  it('recognizes default titles in any language, ignoring outer spaces', () => {
    expect(isDefaultSectionTitle('experience', 'Work Experience')).toBe(true);
    expect(isDefaultSectionTitle('experience', ' Pengalaman Kerja ')).toBe(true);
    expect(isDefaultSectionTitle('experience', 'Career History')).toBe(false);
  });

  it('shows stored English values in the resume language without changing them', () => {
    expect(displayMonth('March', 'id')).toBe('Maret');
    expect(displayMonth('March', 'en')).toBe('March');
    expect(displayMonth('Marzo', 'id')).toBe('Marzo');
    expect(monthNames('id')).toHaveLength(12);
    for (const v of [...EMPLOYMENT_TYPES, ...PROFICIENCY_LEVELS]) {
      expect(valueLabel(v, 'en')).toBe(v);
      expect(valueLabel(v, 'id')).not.toBe('');
    }
    expect(valueLabel('Magang paruh waktu', 'id')).toBe('Magang paruh waktu');
  });

  it('builds document words per language', () => {
    expect(docWords('id').present).toBe('Sekarang');
    expect(degreeLine('Sarjana Sains', 'Biologi', 'id')).toBe('Sarjana Sains di bidang Biologi');
    expect(degreeLine('BSc', '', 'en')).toBe('BSc');
    expect(toResumeLanguage('xx')).toBe('en');
  });

  it('changing the resume language renames only sections that still have a default title', () => {
    const section = (type: SectionType, title: string) => ({
      id: type, resume_id: 'r', section_type: type, title, position: 0, is_visible: true, entries: [],
      created_at: '', updated_at: '',
    });
    useResumeStore.setState({
      resume: {
        id: 'r', user_id: 'u', title: 'Mine', template_id: 'classic', page_size: 'A4', font: 'Inter', language: 'en',
        created_at: '', updated_at: '',
        sections: [section('experience', 'Work Experience'), section('skills', 'Toolbox')],
      } as unknown as Resume,
    });
    useResumeStore.getState().updateResumeLanguage('id');
    const r = useResumeStore.getState().resume!;
    expect(r.language).toBe('id');
    expect(r.sections.map(s => s.title)).toEqual(['Pengalaman Kerja', 'Toolbox']);
  });
});
