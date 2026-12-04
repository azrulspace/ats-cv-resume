// @vitest-environment jsdom
// The live preview must follow the editor's order at every level: sections, entries and bullets.
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import DocumentRenderer from '@/components/resume/preview/DocumentRenderer';
import type { Resume } from '@/types/resume';

afterEach(cleanup);

const exp = (id: string, position: number, title: string, bullets: string[]) => ({
  id, section_id: 'EXP', entry_type: 'experience', position, created_at: '', updated_at: '',
  content: { job_title: title, company: `${title} Co`, employment_type: '', location: '', start_month: '', start_year: '2024', end_month: '', end_year: '', is_current: true, bullets },
});
const resume = {
  id: 'R', title: 't', page_size: 'A4', font: 'arial', template_id: 'harvard', user_id: 'U', created_at: '', updated_at: '',
  sections: [
    { id: 'PI', resume_id: 'R', section_type: 'personal_info', title: 'Personal Information', position: 0, is_visible: true, is_collapsed: false, created_at: '', updated_at: '',
      entries: [{ id: 'P', section_id: 'PI', entry_type: 'personal_info', position: 0, created_at: '', updated_at: '', content: { full_name: 'Alex Tester', professional_title: '', email: 'alex@example.com', phone: '', city: '', country: '', linkedin_url: '', portfolio_url: '', github_url: '', other_links: [] } }] },
    { id: 'SK', resume_id: 'R', section_type: 'skills', title: 'Skills', position: 1, is_visible: true, is_collapsed: false, created_at: '', updated_at: '',
      entries: [{ id: 'S', section_id: 'SK', entry_type: 'skills', position: 0, created_at: '', updated_at: '', content: { categories: [{ id: 'c', name: 'Tools', skills: ['Figma'], position: 0 }] } }] },
    { id: 'EXP', resume_id: 'R', section_type: 'experience', title: 'Work Experience', position: 2, is_visible: true, is_collapsed: false, created_at: '', updated_at: '',
      entries: [exp('E2', 0, 'Second Job', ['third bullet', 'first bullet', 'second bullet']), exp('E1', 1, 'First Job', ['only bullet'])] },
  ],
} as unknown as Resume;

const order = (text: string, needles: string[]) => needles.map(n => text.indexOf(n));
const increasing = (xs: number[]) => xs.every((x, i) => x >= 0 && (i === 0 || x > xs[i - 1]));

describe('live preview follows editor order', () => {
  it('sections, entries and bullets appear in the stored order', () => {
    const { container } = render(<DocumentRenderer resume={resume} />);
    const text = container.textContent ?? '';
    expect(increasing(order(text, ['Skills', 'Work Experience']))).toBe(true); // shown in capitals via CSS
    expect(increasing(order(text, ['Second Job', 'First Job']))).toBe(true);
    expect(increasing(order(text, ['third bullet', 'first bullet', 'second bullet', 'only bullet']))).toBe(true);
  });
});
