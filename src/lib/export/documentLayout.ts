import type { PersonalInfoContent } from '@/types/resume';

/**
 * Spacing and type scale of the resume document, in points. Shared by the PDF export
 * (`pdfExport.tsx`) and the live preview (`DocumentRenderer.tsx`) so both look the same.
 *
 * Every text level sets its own line height: a line height inherited from the 10 pt body
 * becomes a fixed 14 pt box in React-PDF, which squeezed the 18 pt name onto the title
 * (the 1.2.2 layout fix).
 */
export const DOC = {
  margin: 54,
  name: { size: 18, lineHeight: 1.2, gapAfter: 6 },
  title: { size: 11, lineHeight: 1.3, gapAfter: 4 },
  contact: { size: 9, lineHeight: 1.4, gapAfter: 9 },
  rule: { width: 1.5, gapAfter: 12 },
  section: { gapAfter: 13 },
  heading: { size: 10, letterSpacing: 1, paddingBottom: 2, ruleWidth: 0.75, gapAfter: 6 },
  entry: { gapBefore: 8 },
  entryTitle: { size: 10, lineHeight: 1.35 },
  date: { size: 9 },
  subtitle: { size: 10, lineHeight: 1.35, gapBefore: 1, gapAfter: 3 },
  body: { size: 10, lineHeight: 1.35, gapAfter: 2 },
  bullet: { indent: 6, markerWidth: 10, gapAfter: 2.5 },
  link: { size: 9 },
} as const;

/** About one 9 pt line across the text width; longer contact lines are split in two. */
const CONTACT_LINE_CHARS = 105;

/**
 * The contact line(s) under the name, identical in preview and PDF. When everything fits it is
 * one line; otherwise personal details and links get a line each, so no line starts with "•".
 */
export function contactLines(pi: PersonalInfoContent | null | undefined): string[] {
  if (!pi) return [];
  const details = [
    pi.city && pi.country ? `${pi.city}, ${pi.country}` : (pi.city || pi.country || ''),
    pi.email || '',
    pi.phone || '',
  ].filter(Boolean);
  const links = [
    pi.linkedin_url || '',
    pi.portfolio_url || '',
    pi.github_url || '',
    ...(pi.other_links || []).map(l => l.label),
  ].filter(Boolean);
  const all = [...details, ...links].join(' • ');
  if (all.length <= CONTACT_LINE_CHARS || details.length === 0 || links.length === 0) return all ? [all] : [];
  return [details.join(' • '), links.join(' • ')];
}
