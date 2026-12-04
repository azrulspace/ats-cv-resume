'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { saveResumeSection, saveEntry, savePageSize, saveFontPreference } from '@/lib/supabase/resumeApi';
import type { Resume } from '@/types/resume';

export function useAutosave(resume: Resume | null, delay = 800) {
  const { setSaveStatus } = useResumeStore();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousResumeRef = useRef<string>('');

  const save = useCallback(async (currentResume: Resume) => {
    setSaveStatus('saving');
    try {
      const promises: Promise<boolean>[] = [];

      promises.push(savePageSize(currentResume.id, currentResume.page_size));
      promises.push(saveFontPreference(currentResume.id, currentResume.font));

      for (const section of currentResume.sections) {
        promises.push(
          saveResumeSection(section.id, {
            position: section.position,
            is_visible: section.is_visible,
            is_collapsed: section.is_collapsed,
            title: section.title,
          })
        );

        for (const entry of section.entries) {
          promises.push(saveEntry(section.id, entry.id, entry.content, entry.position));
        }
      }

      const results = await Promise.all(promises);
      const allSucceeded = results.every(Boolean);

      setSaveStatus(allSucceeded ? 'saved' : 'error');
    } catch {
      setSaveStatus('error');
    }
  }, [setSaveStatus]);

  useEffect(() => {
    if (!resume) return;

    const serialized = JSON.stringify(resume);
    if (serialized === previousResumeRef.current) return;
    previousResumeRef.current = serialized;

    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      save(resume);
    }, delay);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [resume, delay, save]);
}
