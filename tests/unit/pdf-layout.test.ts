// PDF export layout (1.2.2 layout refinement): header spacing, no hyphenation, contact lines,
// headings never stranded at a page bottom, all text extractable. Fictional data only.
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { getDocumentProxy } from 'unpdf';
import { ResumePdfDocument } from '@/lib/export/pdfExport';
import { contactLines } from '@/lib/export/documentLayout';
import type { Resume } from '@/types/resume';

let n = 0;
const sec = (section_type: string, title: string, contents: unknown[]) => ({
  id: `s${++n}`, resume_id: 'R', section_type, title, position: n, is_visible: true, is_collapsed: false, created_at: '', updated_at: '',
  entries: contents.map((content, i) => ({ id: `e${++n}`, section_id: '', entry_type: section_type, content, position: i, created_at: '', updated_at: '' })),
});
const job = (i: number, bullets: number) => ({
  job_title: `Senior Product Designer ${i}`, company: `Example Company ${i}`, employment_type: '', location: 'Austin, TX',
  start_month: 'March', start_year: String(2010 + i), end_month: 'February', end_year: String(2011 + i), is_current: false,
  bullets: Array.from({ length: bullets }, (_, k) => `Led cross-functional discovery number ${k + 1} for product line ${i}, turning interview insights into a simpler onboarding flow used every day by internal customer support specialists.`),
});
const person = {
  full_name: 'Alex Morgan', professional_title: 'Senior Product Designer', email: 'alex.morgan@example.com', phone: '+1 555 0100',
  city: 'Austin', country: 'USA', linkedin_url: 'https://linkedin.com/in/alex-morgan-example', portfolio_url: 'https://alexmorgan.example',
  github_url: 'https://github.com/alex-morgan-example', other_links: [],
};
function resume(jobs: number, bullets: number): Resume {
  return {
    id: 'R', user_id: 'U', title: 'Test', template_id: 'harvard', page_size: 'A4', font: 'helvetica', created_at: '', updated_at: '',
    sections: [
      sec('personal_info', 'Personal Information', [person]),
      sec('summary', 'Professional Summary', [{ summary: 'Product designer with ten years of experience in B2B software, focused on research, design systems and clear interfaces for complex workflows.' }]),
      sec('experience', 'Work Experience', Array.from({ length: jobs }, (_, i) => job(i + 1, bullets))),
      sec('skills', 'Skills', [{ categories: [{ id: 'c', name: 'Design', skills: ['Figma', 'Prototyping', 'User research'], position: 0 }] }]),
      sec('languages', 'Languages', [{ language: 'English', proficiency: 'Native / Bilingual' }]),
    ],
  } as unknown as Resume;
}

type Item = { str: string; y: number };
async function render(r: Resume) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const buf = await renderToBuffer(React.createElement(ResumePdfDocument, { resume: r }) as any);
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const pages: Item[][] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    pages.push((tc.items as { str: string; transform: number[] }[]).filter(i => i.str.trim()).map(i => ({ str: i.str, y: i.transform[5] })));
  }
  return pages;
}

describe('PDF export layout', () => {
  it('separates name, title and contact into clear levels', async () => {
    const [page1] = await render(resume(1, 2));
    const y = (s: string) => page1.find(i => i.str.startsWith(s))!.y;
    // Baseline distances in points (they were 9.7 and 15.2 before the fix).
    expect(y('Alex Morgan') - y('Senior Product Designer')).toBeGreaterThanOrEqual(19);
    expect(y('Senior Product Designer') - y('Austin, USA')).toBeGreaterThanOrEqual(15);
  });

  it('keeps every word whole and every word extractable (long resume, several pages)', async () => {
    const pages = await render(resume(9, 6));
    expect(pages.length).toBeGreaterThan(1);
    const text = pages.flat().map(i => i.str).join(' ');
    expect(text).not.toMatch(/\w-\s*$/m);
    for (let i = 1; i <= 9; i++) expect(text).toContain(`Senior Product Designer ${i}`);
    expect((text.match(/Led cross-functional discovery/g) ?? []).length).toBe(9 * 6);
    expect(text).toContain('https://github.com/alex-morgan-example');
  });

  it('never leaves a section heading or an entry title as the last line of a page', async () => {
    const pages = await render(resume(9, 6));
    for (const page of pages.slice(0, -1)) {
      const last = page.reduce((a, b) => (b.y < a.y ? b : a));
      expect(last.str).not.toMatch(/^[A-Z &]+$/); // section headings are uppercase
      expect(last.str).not.toMatch(/^Senior Product Designer \d+$/);
      expect(last.str).not.toMatch(/^Example Company/);
    }
  });

  it('a short resume fits on one page', async () => {
    expect((await render(resume(1, 2))).length).toBe(1);
  });
});

describe('contact lines', () => {
  it('one line when it fits; details and links on separate lines when it does not', () => {
    expect(contactLines({ ...person, linkedin_url: '', portfolio_url: '', github_url: '' })).toEqual(['Austin, USA • alex.morgan@example.com • +1 555 0100']);
    const lines = contactLines(person);
    expect(lines).toHaveLength(2);
    expect(lines[1].startsWith('https://linkedin.com')).toBe(true);
    expect(lines.every(l => !l.startsWith('•'))).toBe(true);
    expect(contactLines(null)).toEqual([]);
  });
});
