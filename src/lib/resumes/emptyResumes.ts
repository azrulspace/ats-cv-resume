import { isResumeEmpty } from '@/lib/resumeHelpers';
import type { Resume } from '@/types/resume';

/** An untouched blank resume is deleted once it is older than this (the editor may still be open in a tab). */
export const EMPTY_RESUME_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Splits the user's resumes for the dashboard: empty ones are hidden (nothing typed, default title),
 * and the ones that stayed empty for longer than the TTL are returned in `stale` so they can be deleted.
 */
export function splitEmptyResumes(resumes: Resume[], now = Date.now()): { shown: Resume[]; stale: Resume[] } {
  const shown: Resume[] = [];
  const stale: Resume[] = [];
  for (const resume of resumes) {
    if (!isResumeEmpty(resume)) shown.push(resume);
    else if (now - Date.parse(resume.created_at) > EMPTY_RESUME_TTL_MS) stale.push(resume);
  }
  return { shown, stale };
}
