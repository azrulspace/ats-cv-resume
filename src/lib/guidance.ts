/**
 * Writing guidance types. The content lives in `src/lib/i18n/messages/guidance.ts` (English and
 * Indonesian); components read it from the app language (`t.guidance`).
 * Read-only: nothing here is ever inserted into a resume.
 */
import { en } from '@/lib/i18n/messages/guidance';

export interface FormulaPart { key: string; label: string; hint: string }
export interface ExampleSegment { text: string; part?: string }
export interface GuideExample { title: string; detailed: readonly ExampleSegment[]; concise: string }
export interface Guide {
  id: string;
  /** Sheet title and one-line subtitle. */
  title: string;
  intro: string;
  /** The formula, shown as numbered steps; each step's color and number also mark it in the examples. */
  formula: readonly FormulaPart[];
  dos: readonly string[];
  donts: readonly string[];
  /** Shown under the examples. */
  exampleNote?: string;
  examples: readonly GuideExample[];
}

/** English guides (tests and server code). */
export const SUMMARY_GUIDE: Guide = en.summary;
export const EXPERIENCE_GUIDE: Guide = en.experience;
