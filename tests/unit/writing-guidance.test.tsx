// @vitest-environment jsdom
// Writing tips sheet: formula steps, do/don't, examples by persona; never changes the resume, and the form stays usable.
import { describe, it, expect, afterEach } from 'vitest';
import { screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { render } from './i18n-test-utils';
import WritingTipsSheet from '@/components/resume/guidance/WritingTipsSheet';
import SummaryForm from '@/components/resume/forms/SummaryForm';
import { SUMMARY_GUIDE, EXPERIENCE_GUIDE } from '@/lib/guidance';
import { useResumeStore } from '@/lib/store/resumeStore';
import type { Resume, ResumeSection } from '@/types/resume';

afterEach(cleanup);

describe('writing guidance', () => {
  it('shows the Summary formula as numbered steps, do/don\'t, and examples by persona', async () => {
    render(<WritingTipsSheet guide={SUMMARY_GUIDE} />);
    const button = screen.getByRole('button', { name: 'Writing tips' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(button);
    const sheet = await screen.findByRole('dialog', { name: 'Writing a strong summary' });
    const steps = sheet.querySelectorAll('ol > li');
    expect([...steps].map(li => li.textContent)).toEqual(SUMMARY_GUIDE.formula.map((p, i) => `${i + 1}${p.label}${p.hint}`));
    expect(sheet.textContent).toContain('Do');
    expect(sheet.textContent).toContain('Don’t');
    expect(sheet.textContent).toContain('Don’t copy them');
    // Annotated marks carry the step number, not only a color.
    expect(sheet.querySelector('mark sup')?.textContent).toBe('1');
    fireEvent.click(screen.getByRole('tab', { name: 'Career switcher' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Concise' }));
    expect(sheet.textContent).toContain(SUMMARY_GUIDE.examples.find(e => e.title === 'Career switcher')!.concise);
  });

  it('shows the PRAQ formula for Work Experience', async () => {
    render(<WritingTipsSheet guide={EXPERIENCE_GUIDE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Writing tips' }));
    const dialog = await screen.findByRole('dialog', { name: 'Writing strong experience bullets' });
    for (const part of ['P – Problem', 'R – Role / Responsibility', 'A – Action', 'Q – Quantitative / Qualitative Result']) {
      expect(dialog.textContent).toContain(part);
    }
  });

  it('closes with Escape', async () => {
    render(<WritingTipsSheet guide={EXPERIENCE_GUIDE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Writing tips' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('every example marks each formula part at least once', () => {
    for (const guide of [SUMMARY_GUIDE, EXPERIENCE_GUIDE]) {
      for (const ex of guide.examples) {
        const parts = new Set(ex.detailed.map(s => s.part).filter(Boolean));
        expect([...parts].sort()).toEqual(guide.formula.map(f => f.key).sort());
      }
    }
  });

  it('opening the tips never inserts text into the summary', async () => {
    const section = {
      id: 'S', resume_id: 'R', section_type: 'summary', title: 'Professional Summary', position: 1, is_visible: true, is_collapsed: false,
      created_at: '', updated_at: '',
      entries: [{ id: 'E', section_id: 'S', entry_type: 'summary', position: 0, content: { summary: 'My own words.', highlights: [] }, created_at: '', updated_at: '' }],
    } as unknown as ResumeSection;
    useResumeStore.getState().setResume({ id: 'R', sections: [section] } as unknown as Resume);
    const before = JSON.stringify(useResumeStore.getState().resume);
    render(<><WritingTipsSheet guide={SUMMARY_GUIDE} /><SummaryForm section={section} /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Writing tips' }));
    await screen.findByRole('dialog');
    expect(JSON.stringify(useResumeStore.getState().resume)).toBe(before);
    const field = screen.getByLabelText('Professional Summary') as HTMLTextAreaElement;
    expect(field.value).toBe('My own words.');
    // Non-modal: the summary can still be edited while the tips are open.
    fireEvent.change(field, { target: { value: 'My own words, edited.' } });
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
