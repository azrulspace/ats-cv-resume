'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { saveResumeSection, saveEntry, savePageSize, saveFontPreference, saveResumeLanguage } from '@/lib/supabase/resumeApi';
import type { Resume } from '@/types/resume';

/**
 * Autosave v2.
 * - Saves only what changed since the last successful save (resume settings, sections, entries).
 * - One save at a time; changes made during a save are saved right after it.
 * - A failed save keeps its changes pending, retries automatically (2 s, 5 s, 15 s), and can be
 *   retried from the "Retry" button (store.requestRetry). "0 rows updated" counts as a failure.
 * - Saves immediately when the tab is hidden or closed, and warns before leaving with unsaved changes.
 */
type Snapshot = Map<string, string>;

export function snapshotOf(resume: Resume): Snapshot {
  const snap: Snapshot = new Map();
  snap.set('resume', JSON.stringify([resume.page_size, resume.font]));
  // Only on databases that have the column (v1.3.3); kept apart so it can't block other settings.
  if (resume.language) snap.set('lang', resume.language);
  for (const s of resume.sections) {
    snap.set(`s:${s.id}`, JSON.stringify([s.position, s.is_visible, s.is_collapsed, s.title]));
    for (const e of s.entries) snap.set(`e:${s.id}:${e.id}`, JSON.stringify([e.content, e.position]));
  }
  return snap;
}

const RETRY_DELAYS = [2000, 5000, 15000];

export function useAutosave(resume: Resume | null, delay = 800) {
  const setSaveStatus = useResumeStore(s => s.setSaveStatus);
  const retryNonce = useResumeStore(s => s.retryNonce);

  const saved = useRef<Snapshot>(new Map());
  const resumeId = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  const again = useRef(false);
  const attempts = useRef(0);
  const saveRef = useRef<() => Promise<void>>(async () => {});

  const isDirty = useCallback(() => {
    const current = useResumeStore.getState().resume;
    if (!current || current.id !== resumeId.current) return false;
    const snap = snapshotOf(current);
    for (const [k, v] of snap) if (saved.current.get(k) !== v) return true;
    return false;
  }, []);

  const save = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (saving.current) { again.current = true; return; }
    const current = useResumeStore.getState().resume;
    if (!current || current.id !== resumeId.current) return;

    const snap = snapshotOf(current);
    const jobs: { key: string; value: string; run: () => Promise<boolean> }[] = [];
    for (const [key, value] of snap) {
      if (saved.current.get(key) === value) continue;
      if (key === 'resume') {
        jobs.push({ key, value, run: async () => (await Promise.all([
          savePageSize(current.id, current.page_size), saveFontPreference(current.id, current.font),
        ])).every(Boolean) });
      } else if (key === 'lang') {
        jobs.push({ key, value, run: () => saveResumeLanguage(current.id, current.language!) });
      } else if (key.startsWith('s:')) {
        const section = current.sections.find(s => `s:${s.id}` === key)!;
        jobs.push({ key, value, run: () => saveResumeSection(section.id, {
          position: section.position, is_visible: section.is_visible, is_collapsed: section.is_collapsed, title: section.title,
        }) });
      } else {
        const [, sectionId, entryId] = key.split(':');
        const entry = current.sections.find(s => s.id === sectionId)!.entries.find(e => e.id === entryId)!;
        jobs.push({ key, value, run: () => saveEntry(sectionId, entry.id, entry.content, entry.position) });
      }
    }
    // Rows deleted elsewhere (delete buttons call the API directly) leave the snapshot.
    for (const key of [...saved.current.keys()]) if (!snap.has(key)) saved.current.delete(key);
    if (jobs.length === 0) return;

    saving.current = true;
    setSaveStatus('saving');
    let ok = true;
    try {
      const results = await Promise.all(jobs.map(j => j.run().catch(() => false)));
      results.forEach((success, i) => {
        if (success) saved.current.set(jobs[i].key, jobs[i].value);
        else ok = false;
      });
    } finally {
      saving.current = false;
    }

    if (ok) {
      attempts.current = 0;
      setSaveStatus('saved');
    } else {
      setSaveStatus('error');
      const wait = RETRY_DELAYS[attempts.current];
      attempts.current++;
      if (wait !== undefined) {
        if (retryTimer.current) clearTimeout(retryTimer.current);
        retryTimer.current = setTimeout(() => { void saveRef.current(); }, wait);
      }
    }
    if (again.current) { again.current = false; void saveRef.current(); }
  }, [setSaveStatus]);

  useEffect(() => { saveRef.current = save; }, [save]);

  // A new resume was loaded: it is the saved baseline.
  useEffect(() => {
    if (!resume || resume.id === resumeId.current) return;
    resumeId.current = resume.id;
    saved.current = snapshotOf(resume);
    attempts.current = 0;
  }, [resume]);

  // Debounced save after each change.
  useEffect(() => {
    if (!resume || resume.id !== resumeId.current || !isDirty()) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void save(); }, delay);
  }, [resume, delay, save, isDirty]);

  // "Retry" button.
  useEffect(() => {
    if (retryNonce === 0) return;
    attempts.current = 0;
    void save();
  }, [retryNonce, save]);

  // Save right away when the tab is hidden or closed; warn before leaving with unsaved changes.
  useEffect(() => {
    const flush = () => { if (isDirty()) void save(); };
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty() || saving.current) {
        flush();
        e.preventDefault();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (timer.current) clearTimeout(timer.current);
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [isDirty, save]);
}
