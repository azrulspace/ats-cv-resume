import { describe, it, expect } from 'vitest';
import { splitEmptyResumes, EMPTY_RESUME_TTL_MS } from '@/lib/resumes/emptyResumes';
import type { Resume } from '@/types/resume';

const NOW = Date.parse('2026-12-06T12:00:00Z');
const make = (id: string, title: string, text: string, ageMs: number) => ({
  id, title, created_at: new Date(NOW - ageMs).toISOString(),
  sections: [{ section_type: 'summary', entries: [{ content: { summary: text } }] }],
}) as unknown as Resume;

describe('splitEmptyResumes', () => {
  it('hides fresh empty resumes, keeps filled ones, and marks old empty ones for deletion', () => {
    const filled = make('a', 'Untitled Resume', 'Hello', EMPTY_RESUME_TTL_MS * 10);
    const freshEmpty = make('b', 'Untitled Resume', '', 1000);
    const oldEmpty = make('c', 'Untitled Resume', '  ', EMPTY_RESUME_TTL_MS + 1000);
    const renamed = make('d', 'My CV', '', EMPTY_RESUME_TTL_MS * 5);
    const { shown, stale } = splitEmptyResumes([filled, freshEmpty, oldEmpty, renamed], NOW);
    expect(shown.map(r => r.id)).toEqual(['a', 'd']);
    expect(stale.map(r => r.id)).toEqual(['c']);
  });
});
