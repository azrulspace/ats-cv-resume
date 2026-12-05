// @vitest-environment jsdom
// Writing guidance: opens from Summary and Work Experience, is accessible, never changes the resume.
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import WritingGuide from '@/components/resume/guidance/WritingGuide';
import SummaryForm from '@/components/resume/forms/SummaryForm';
import { SUMMARY_GUIDE, EXPERIENCE_GUIDE } from '@/lib/guidance';
import { useResumeStore } from '@/lib/store/resumeStore';
import type { Resume, ResumeSection } from '@/types/resume';

afterEach(cleanup);

describe('writing guidance', () => {
  it('shows the Summary formula and examples in a dialog', async () => {
    render(<WritingGuide guide={SUMMARY_GUIDE} />);
    const button = screen.getByRole('button', { name: 'Writing tips' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(button);
    const dialog = await screen.findByRole('dialog', { name: 'How to write a Professional Summary' });
    for (const part of ['Professional Identity', 'Years / Scope of Experience', 'Core Expertise', 'Business / User Impact', 'Leadership']) {
      expect(dialog.textContent).toContain(part);
    }
    expect(dialog.textContent).toContain('Detailed (each part marked)');
    expect(dialog.textContent).toContain('Concise');
    expect(dialog.textContent).toContain('Don’t copy them');
  });

  it('shows the PRAQ formula for Work Experience', async () => {
    render(<WritingGuide guide={EXPERIENCE_GUIDE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Writing tips' }));
    const dialog = await screen.findByRole('dialog', { name: 'How to write Work Experience bullets' });
    for (const part of ['P – Problem', 'R – Role / Responsibility', 'A – Action', 'Q – Qualitative Result']) {
      expect(dialog.textContent).toContain(part);
    }
  });

  it('closes with Escape', async () => {
    render(<WritingGuide guide={EXPERIENCE_GUIDE} />);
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
    render(<SummaryForm section={section} />);
    fireEvent.click(screen.getByRole('button', { name: 'Writing tips' }));
    await screen.findByRole('dialog');
    expect(JSON.stringify(useResumeStore.getState().resume)).toBe(before);
    expect((screen.getByLabelText('Professional Summary') as HTMLTextAreaElement).value).toBe('My own words.');
  });
});
