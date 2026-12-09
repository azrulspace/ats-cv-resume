// @vitest-environment jsdom
// Level 1 (sections) and level 2 (entries): keyboard reordering, Personal Information pinned first,
// and every drop saved straight away.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, screen } from '@testing-library/react';
import { render } from './i18n-test-utils';
import type { Resume, ResumeEntry, ResumeSection } from '@/types/resume';
import { keyboardMove, stubLayout } from './dnd-test-utils';

const saved = vi.hoisted(() => ({ sections: [] as Array<{ id: string; position?: number }>, entries: [] as Array<{ id: string; position: number }[]> }));
vi.mock('@/lib/supabase/resumeApi', () => ({
  saveResumeSection: async (id: string, updates: { position?: number }) => { saved.sections.push({ id, ...updates }); return true; },
  saveEntryPositions: async (entries: { id: string; position: number }[]) => { saved.entries.push(entries); return true; },
  deleteEntry: async () => true,
}));
vi.mock('@/components/resume/builder/AddSectionSheet', () => ({ default: () => null }));

import { useResumeStore } from '@/lib/store/resumeStore';
import SectionSidebar from '@/components/resume/builder/SectionSidebar';
import EntryList from '@/components/resume/builder/EntryList';

const section = (id: string, type: string, title: string, position: number, entries: ResumeEntry[] = []) =>
  ({ id, resume_id: 'R', section_type: type, title, position, is_visible: true, is_collapsed: false, created_at: '', updated_at: '', entries }) as unknown as ResumeSection;
const entry = (id: string, position: number) =>
  ({ id, section_id: 'EXP', entry_type: 'experience', position, content: { job_title: id }, created_at: '', updated_at: '' }) as unknown as ResumeEntry;

function load(sections: ResumeSection[]) {
  useResumeStore.getState().setResume({ id: 'R', title: 't', page_size: 'A4', font: 'arial', sections } as unknown as Resume);
}
const resume = () => useResumeStore.getState().resume!;
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });

let restore: () => void;
beforeEach(() => { restore = stubLayout(); saved.sections = []; saved.entries = []; });
afterEach(() => { cleanup(); restore(); });

describe('sections (level 1)', () => {
  beforeEach(() => load([
    section('PI', 'personal_info', 'Personal Information', 0),
    section('SUM', 'summary', 'Professional Summary', 1),
    section('EXP', 'experience', 'Work Experience', 2),
    section('SK', 'skills', 'Skills', 3),
  ]));

  it('Personal Information has no drag handle and no hide button', () => {
    render(<SectionSidebar resume={resume()} />);
    expect(screen.queryByRole('button', { name: /Reorder section Personal Information/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Hide Personal Information/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Reorder section Skills' })).toBeTruthy();
  });

  it('moves a section with the keyboard and saves every position', async () => {
    const { rerender } = render(<SectionSidebar resume={resume()} />);
    await keyboardMove(screen.getByRole('button', { name: 'Reorder section Skills' }), -1, settle);
    rerender(<SectionSidebar resume={resume()} />);
    expect(resume().sections.map(s => s.id)).toEqual(['PI', 'SUM', 'SK', 'EXP']);
    expect(saved.sections).toEqual([
      { id: 'PI', position: 0 }, { id: 'SUM', position: 1 }, { id: 'SK', position: 2 }, { id: 'EXP', position: 3 },
    ]);
  });

  it('a section dropped above Personal Information lands second; Personal Information stays first', async () => {
    render(<SectionSidebar resume={resume()} />);
    await keyboardMove(screen.getByRole('button', { name: 'Reorder section Skills' }), -3, settle);
    expect(resume().sections.map(s => s.id)).toEqual(['PI', 'SK', 'SUM', 'EXP']);
  });

  it('section names are keyboard-selectable buttons', () => {
    render(<SectionSidebar resume={resume()} />);
    act(() => screen.getByRole('button', { name: 'Work Experience' }).click());
    expect(useResumeStore.getState().activeSectionId).toBe('EXP');
  });
});

describe('entries (level 2)', () => {
  const exp = () => resume().sections[0];
  beforeEach(() => load([section('EXP', 'experience', 'Work Experience', 0, [entry('A', 0), entry('B', 1), entry('C', 2)])]));
  const view = () => (
    <EntryList section={exp()} entryLabel={e => (e.content as { job_title: string }).job_title}>{() => null}</EntryList>
  );

  it('moves an entry with the keyboard and saves the new positions immediately', async () => {
    const { rerender } = render(view());
    await keyboardMove(screen.getByRole('button', { name: 'Reorder C' }), -2, settle);
    rerender(view());
    expect(exp().entries.map(e => e.id)).toEqual(['C', 'A', 'B']);
    expect(saved.entries).toEqual([[{ id: 'C', position: 0 }, { id: 'A', position: 1 }, { id: 'B', position: 2 }]]);
    expect(useResumeStore.getState().saveStatus).toBe('saved');
  });

  it('one entry has nothing to reorder, so no handle', () => {
    load([section('EXP', 'experience', 'Work Experience', 0, [entry('A', 0)])]);
    render(view());
    expect(screen.queryByRole('button', { name: /Reorder/ })).toBeNull();
  });
});
