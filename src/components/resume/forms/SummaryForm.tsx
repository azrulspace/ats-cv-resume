'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import type { ResumeSection, SummaryContent } from '@/types/resume';

const EMPTY: SummaryContent = { summary: '', highlights: [] };

export default function SummaryForm({ section }: { section: ResumeSection }) {
  const { updateSummary } = useResumeStore();
  const content: SummaryContent = (section.entries[0]?.content as SummaryContent) ?? EMPTY;

  const update = (value: string) => {
    updateSummary(section.id, { ...content, summary: value });
  };

  return (
    <div className="space-y-2">
      {/* The section heading already says "Professional Summary": the label is for screen readers only. */}
      <Label htmlFor="summary" className="sr-only">Professional Summary</Label>
      <Textarea
        id="summary"
        value={content.summary}
        onChange={e => update(e.target.value)}
        placeholder="e.g. Product designer with five years in B2B software, focused on research and design systems…"
        rows={5}
        className="min-h-32 resize-none leading-relaxed"
        aria-describedby="summary-meter"
      />
      <SummaryMeter text={content.summary} />
    </div>
  );
}

/** Words and sentences against the ideal range (2-4 sentences, ~40-90 words). UI hint only: the ATS score is unchanged. */
function SummaryMeter({ text }: { text: string }) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const sentences = text.split(/[.!?]+(?:\s|$)/).filter(s => s.trim().length > 0).length;
  const empty = words === 0;
  const outOfRange = !empty && (words < 40 || words > 90 || sentences < 2 || sentences > 4);
  return (
    <p id="summary-meter" className={`flex flex-wrap justify-between gap-2 text-xs ${outOfRange ? 'text-warning' : 'text-text-tertiary'}`} aria-live="polite">
      <span>{words} {words === 1 ? 'word' : 'words'} · {sentences} {sentences === 1 ? 'sentence' : 'sentences'}</span>
      <span>{empty ? 'Aim for 2–4 sentences, about 40–90 words' : outOfRange ? 'Outside the ideal 2–4 sentences, 40–90 words' : 'Within the ideal range'}</span>
    </p>
  );
}
