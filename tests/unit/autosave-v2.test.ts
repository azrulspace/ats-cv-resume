// @vitest-environment jsdom
// Autosave v2: saves only what changed, treats failures (including "0 rows") as unsaved, retries.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act, cleanup } from '@testing-library/react';
import type { Resume, ResumeEntry } from '@/types/resume';

const backend = vi.hoisted(() => ({
  calls: [] as { table: string; id: string; payload: Record<string, unknown> }[],
  fail: false,
  zeroRows: false,
}));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: (table: string) => ({
      update: (payload: Record<string, unknown>) => ({
        eq: (_c: string, id: string) => {
          backend.calls.push({ table, id, payload });
          const result = backend.fail
            ? { error: { message: 'network' }, data: null }
            : { error: null, data: backend.zeroRows ? [] : [{ id }] };
          return Object.assign(Promise.resolve(result), { select: async () => result });
        },
      }),
    }),
  }),
}));

import { useResumeStore } from '@/lib/store/resumeStore';
import { useAutosave } from '@/hooks/useAutosave';

const entry = (id: string, position: number): ResumeEntry => ({
  id, section_id: 'S', entry_type: 'experience', position,
  content: { job_title: id, bullets: [] } as unknown as ResumeEntry['content'], created_at: '', updated_at: '',
});

function seed() {
  backend.calls = [];
  backend.fail = false;
  backend.zeroRows = false;
  useResumeStore.setState({ saveStatus: 'idle', retryNonce: 0 });
  useResumeStore.getState().setResume({
    id: 'R', user_id: 'U', title: 't', template_id: 'harvard', page_size: 'A4', font: 'arial', created_at: '', updated_at: '',
    sections: [
      { id: 'S', resume_id: 'R', section_type: 'experience', title: 'Work Experience', position: 0, is_visible: true, is_collapsed: false,
        created_at: '', updated_at: '', entries: [entry('A', 0), entry('B', 1), entry('C', 2)] },
      { id: 'T', resume_id: 'R', section_type: 'skills', title: 'Skills', position: 1, is_visible: true, is_collapsed: false,
        created_at: '', updated_at: '', entries: [] },
    ],
  } as unknown as Resume);
}

const editA = (title: string) => {
  const a = useResumeStore.getState().resume!.sections[0].entries[0];
  useResumeStore.getState().updateEntry('S', 'A', { ...a.content, job_title: title } as ResumeEntry['content']);
};

describe('autosave v2', () => {
  beforeEach(seed);
  afterEach(cleanup);

  it('saves nothing on load and only the changed entry after an edit', async () => {
    const { rerender } = renderHook(() => useAutosave(useResumeStore.getState().resume, 0));
    await new Promise(r => setTimeout(r, 20));
    expect(backend.calls).toHaveLength(0);
    editA('A2');
    rerender();
    await waitFor(() => expect(useResumeStore.getState().saveStatus).toBe('saved'));
    expect(backend.calls.map(c => `${c.table}:${c.id}`)).toEqual(['resume_entries:A']);
  });

  it('saves a section change without touching entries', async () => {
    const { rerender } = renderHook(() => useAutosave(useResumeStore.getState().resume, 0));
    useResumeStore.getState().updateSection('T', { is_visible: false });
    rerender();
    await waitFor(() => expect(useResumeStore.getState().saveStatus).toBe('saved'));
    expect(backend.calls.map(c => `${c.table}:${c.id}`)).toEqual(['resume_sections:T']);
  });

  it('shows an error when a save fails and saves again on Retry', async () => {
    const { rerender } = renderHook(() => useAutosave(useResumeStore.getState().resume, 0));
    backend.fail = true;
    editA('A3');
    rerender();
    await waitFor(() => expect(useResumeStore.getState().saveStatus).toBe('error'));
    backend.fail = false;
    backend.calls = [];
    act(() => useResumeStore.getState().requestRetry());
    rerender();
    await waitFor(() => expect(useResumeStore.getState().saveStatus).toBe('saved'));
    expect(backend.calls.map(c => c.id)).toEqual(['A']);
    expect(backend.calls[0].payload.content).toMatchObject({ job_title: 'A3' });
  });

  it('treats "0 rows updated" (not yours / deleted) as a failed save', async () => {
    const { rerender } = renderHook(() => useAutosave(useResumeStore.getState().resume, 0));
    backend.zeroRows = true;
    editA('A4');
    rerender();
    await waitFor(() => expect(useResumeStore.getState().saveStatus).toBe('error'));
  });

  it('saves pending changes immediately when the tab is hidden', async () => {
    const { rerender } = renderHook(() => useAutosave(useResumeStore.getState().resume, 60_000));
    editA('A5');
    rerender();
    expect(backend.calls).toHaveLength(0); // still waiting for the long debounce
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(backend.calls.map(c => c.id)).toEqual(['A']));
  });
});
