import { describe, it, expect } from 'vitest';
import { emptyContent, parseContent, SECTION_TYPES } from '@/lib/sections/registry';
import { defaultSections } from '@/lib/resumes/create';
import { safeNextPath } from '@/lib/safeRedirect';

describe('section registry', () => {
  it('has a schema and empty content for every section type', () => {
    expect(SECTION_TYPES).toHaveLength(14);
    for (const t of SECTION_TYPES) expect(() => parseContent(t, emptyContent(t))).not.toThrow();
  });
  it('new entries keep the editor-ready shape used before 1.2.0', () => {
    expect(emptyContent('experience')).toMatchObject({ job_title: '', bullets: [''], is_current: false });
    expect(emptyContent('projects')).toMatchObject({ contributions: [''], technologies: [] });
    expect(emptyContent('skills')).toEqual({ categories: [] });
  });
  it('fills missing fields of older rows without losing data', () => {
    const old = parseContent('experience', { job_title: 'Analyst', bullets: ['Did X'] });
    expect(old).toMatchObject({ job_title: 'Analyst', bullets: ['Did X'], company: '', is_current: false });
    expect(parseContent('summary', { summary: 'Hi', highlights: 'oops' })).toEqual({ summary: 'Hi', highlights: [] });
  });
  it('a resume from scratch has the six default sections, Personal Information first', () => {
    const s = defaultSections();
    expect(s.map(x => x.section_type)).toEqual(['personal_info', 'summary', 'experience', 'education', 'projects', 'skills']);
    expect(s.filter(x => x.entries.length).map(x => x.section_type)).toEqual(['personal_info', 'summary', 'skills']);
  });
});

describe('sign-in redirect (auth callback "next")', () => {
  it.each([
    ['/dashboard', '/dashboard'],
    ['/resume/123/edit', '/resume/123/edit'],
    ['@evil.com', '/dashboard'],
    ['//evil.com', '/dashboard'],
    ['/\\evil.com', '/dashboard'],
    ['https://evil.com', '/dashboard'],
    [null, '/dashboard'],
  ])('%s → %s', (input, expected) => expect(safeNextPath(input)).toBe(expected));
});
