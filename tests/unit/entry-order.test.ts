// @vitest-environment jsdom
// F1 regression tests: entry order must be saved, and edits/adds must not corrupt it.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { arrayMove } from '@dnd-kit/sortable';
import type { Resume, ResumeEntry } from '@/types/resume';

// In-memory stand-in for the resume_entries table, reached through the Supabase client.
const db = vi.hoisted(() => ({ entries: new Map<string, Record<string, unknown>>() }));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      update: (payload: Record<string, unknown>) => ({
        eq: (_column: string, id: string) => {
          const row = db.entries.get(id);
          if (row) Object.assign(row, payload);
          const result = { error: null, data: row ? [{ id }] : [] };
          // Awaitable directly, or after .select('id') (saves check that one row changed).
          return Object.assign(Promise.resolve(result), { select: async () => result });
        },
      }),
    }),
  }),
}));

import { useResumeStore } from '@/lib/store/resumeStore';
import { useAutosave } from '@/hooks/useAutosave';
import { nextEntryPosition } from '@/lib/resumeHelpers';

const entry = (id: string, position: number): ResumeEntry => ({
  id, section_id: 'S', entry_type: 'experience', position,
  content: { job_title: id } as ResumeEntry['content'],
  created_at: '', updated_at: '',
});

function seed(entries: ResumeEntry[]): Resume {
  db.entries.clear();
  for (const e of entries) db.entries.set(e.id, { id: e.id, position: e.position, content: e.content });
  const resume = {
    id: 'R', user_id: 'U', title: 't', template_id: 'harvard', page_size: 'A4', font: 'arial',
    created_at: '', updated_at: '',
    sections: [{
      id: 'S', resume_id: 'R', section_type: 'experience', title: 'Work Experience', position: 0,
      is_visible: true, is_collapsed: false, created_at: '', updated_at: '', entries,
    }],
  } as unknown as Resume;
  useResumeStore.getState().setResume(resume);
  return resume;
}

// Same logic as every *Form.handleDragEnd.
function drag(activeId: string, overId: string) {
  const section = useResumeStore.getState().resume!.sections[0];
  const from = section.entries.findIndex(e => e.id === activeId);
  const to = section.entries.findIndex(e => e.id === overId);
  useResumeStore.getState().reorderEntries('S', arrayMove(section.entries, from, to).map((e, i) => ({ ...e, position: i })));
}

const savedOrder = () =>
  [...db.entries.values()].sort((a, b) => (a.position as number) - (b.position as number)).map(r => r.id).join(',');

describe('nextEntryPosition', () => {
  it('starts at 0 for an empty section', () => expect(nextEntryPosition([])).toBe(0));
  it('goes after the highest position, not the count', () => {
    // After deleting position 0 from [0,1,2], two entries remain; count-based would reuse 2.
    expect(nextEntryPosition([{ position: 1 }, { position: 2 }])).toBe(3);
  });
});

describe('autosave keeps entry order (F1)', () => {
  beforeEach(() => seed([entry('A', 0), entry('B', 1), entry('C', 2)]));

  it('saves the new order after a drag', async () => {
    const { rerender } = renderHook(() => useAutosave(useResumeStore.getState().resume, 0));
    drag('C', 'A');
    rerender();
    await waitFor(() => expect(savedOrder()).toBe('C,A,B'));
  });

  it('editing content does not change any position', async () => {
    const { rerender } = renderHook(() => useAutosave(useResumeStore.getState().resume, 0));
    const a = useResumeStore.getState().resume!.sections[0].entries[0];
    useResumeStore.getState().updateEntry('S', 'A', { ...a.content, job_title: 'A2' } as ResumeEntry['content']);
    rerender();
    await waitFor(() => expect((db.entries.get('A')!.content as { job_title: string }).job_title).toBe('A2'));
    expect(savedOrder()).toBe('A,B,C');
    expect([...db.entries.values()].map(r => r.position)).toEqual([0, 1, 2]);
  });
});
