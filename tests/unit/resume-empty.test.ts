import { describe, it, expect } from 'vitest';
import { isResumeEmpty } from '@/lib/resumeHelpers';
import type { Resume } from '@/types/resume';

const section = (section_type: string, entries: unknown[]) => ({
  id: section_type, resume_id: 'r', section_type, title: section_type, position: 0, is_visible: true, is_collapsed: false, created_at: '',
  entries: entries.map((content, i) => ({ id: `${section_type}${i}`, section_id: section_type, entry_type: section_type, content, position: i, created_at: '' })),
});
const resume = (title: string, sections: ReturnType<typeof section>[]) => ({ id: 'r', title, sections }) as unknown as Resume;

const blank = () => [
  section('personal_info', [{ full_name: '', email: '', other_links: [] }]),
  section('summary', [{ summary: '' }]),
  section('skills', [{ categories: [{ name: '', skills: [] }] }]),
  section('experience', []),
];

describe('isResumeEmpty', () => {
  it('is true for a new, untouched resume', () => {
    expect(isResumeEmpty(resume('Untitled Resume', blank()))).toBe(true);
  });
  it('is false once any text is typed, however deep', () => {
    const s = blank();
    s[2] = section('skills', [{ categories: [{ name: '', skills: ['React'] }] }]);
    expect(isResumeEmpty(resume('Untitled Resume', s))).toBe(false);
    expect(isResumeEmpty(resume('Untitled Resume', [...blank(), section('education', [{ school: 'MIT' }])]))).toBe(false);
  });
  it('treats whitespace as empty, and a renamed resume as worth keeping', () => {
    const s = blank();
    s[1] = section('summary', [{ summary: '   ' }]);
    expect(isResumeEmpty(resume('Untitled Resume', s))).toBe(true);
    expect(isResumeEmpty(resume('My CV', blank()))).toBe(false);
  });
});
