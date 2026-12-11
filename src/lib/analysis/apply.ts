import type { ExperienceContent, Resume, SummaryContent } from '@/types/resume';
import { normalizeForMatch } from './text';

/**
 * Applying a suggestion from a report in the Resume Builder (v1.4.1). Pure functions: the builder
 * finds where the original text is, asks the user to confirm, then writes the new content through
 * the store (autosave saves it) and offers Undo with the previous content. Nothing here writes on
 * its own, and nothing is applied when the original text is no longer in the resume.
 */

export type TextLocation =
  | { kind: 'summary'; sectionId: string; entryId: string; content: SummaryContent }
  | { kind: 'bullet'; sectionId: string; entryId: string; index: number; content: ExperienceContent };

const norm = (s: string) => normalizeForMatch(s.replace(/^\s*[•●▪◦‣∙·\-–—*]\s*/, '')).replace(/[.;]+$/, '');

/**
 * Where `original` is in the resume: an experience bullet or the summary. An exact bullet match wins
 * (the same sentence can appear in both), then the summary, then a bullet that contains the text.
 * null when it isn't there any more.
 */
export function locateText(resume: Pick<Resume, 'sections'>, original: string): TextLocation | null {
  const target = norm(original);
  if (target.length < 4) return null;
  const bullet = (match: (b: string) => boolean): TextLocation | null => {
    for (const section of resume.sections) {
      if (section.section_type !== 'experience') continue;
      for (const entry of section.entries) {
        const content = entry.content as ExperienceContent;
        const index = (content?.bullets ?? []).findIndex(b => match(norm(b)));
        if (index >= 0) return { kind: 'bullet', sectionId: section.id, entryId: entry.id, index, content };
      }
    }
    return null;
  };
  const exact = bullet(b => b === target);
  if (exact) return exact;
  for (const section of resume.sections) {
    if (section.section_type !== 'summary') continue;
    for (const entry of section.entries) {
      const content = entry.content as SummaryContent;
      if (content?.summary && norm(content.summary).includes(target)) return { kind: 'summary', sectionId: section.id, entryId: entry.id, content };
    }
  }
  return bullet(b => b.includes(target));
}

/** Replaces `original` inside `text` (whitespace-insensitive); the whole text when it is the whole text. */
export function replaceIn(text: string, original: string, suggestion: string): string {
  if (norm(text) === norm(original)) return suggestion;
  const plain = text.indexOf(original.trim());
  if (plain >= 0) return text.slice(0, plain) + suggestion + text.slice(plain + original.trim().length);
  // Same words, different spacing: match word by word with flexible whitespace.
  const pattern = original.trim().split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  const match = new RegExp(pattern, 'i').exec(text);
  return match ? text.slice(0, match.index) + suggestion + text.slice(match.index + match[0].length) : text;
}

/** The new entry content after applying the suggestion at `location`. */
export function appliedContent(location: TextLocation, original: string, suggestion: string): SummaryContent | ExperienceContent {
  if (location.kind === 'summary') {
    return { ...location.content, summary: replaceIn(location.content.summary, original, suggestion) };
  }
  const bullets = [...location.content.bullets];
  bullets[location.index] = replaceIn(bullets[location.index], original, suggestion);
  return { ...location.content, bullets };
}

/** A suggestion that still has [placeholders] the user must fill in. */
export const hasPlaceholder = (s: string) => /\[[^\]]+\]/.test(s);
