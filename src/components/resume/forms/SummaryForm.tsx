'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import type { ResumeSection, SummaryContent } from '@/types/resume';
import { useFormText } from './useFormText';
import { isLengthWarning, summaryStats } from '@/lib/writing/standards';

const EMPTY: SummaryContent = { summary: '', highlights: [] };

export default function SummaryForm({ section }: { section: ResumeSection }) {
  const { updateSummary } = useResumeStore();
  const { fm } = useFormText();
  const content: SummaryContent = (section.entries[0]?.content as SummaryContent) ?? EMPTY;

  const update = (value: string) => {
    updateSummary(section.id, { ...content, summary: value });
  };

  return (
    <div className="space-y-2">
      {/* The section heading already says "Professional Summary": the label is for screen readers only. */}
      <Label htmlFor="summary" className="sr-only">{fm.summary.label}</Label>
      <Textarea
        id="summary"
        value={content.summary}
        onChange={e => update(e.target.value)}
        placeholder={fm.summary.placeholder}
        rows={5}
        className="min-h-32 resize-none leading-relaxed"
        aria-describedby="summary-meter"
      />
      <SummaryMeter text={content.summary} />
    </div>
  );
}

/** Characters against the recommended range (shared rule: src/lib/writing/standards.ts). UI hint only: the ATS score is unchanged. */
function SummaryMeter({ text }: { text: string }) {
  const { fm, f, plural } = useFormText();
  const s = fm.summary;
  const { characters, words, sentences, status } = summaryStats(text);
  return (
    <p id="summary-meter" className={`flex flex-wrap justify-between gap-2 text-xs ${isLengthWarning(status) ? 'text-warning' : 'text-text-tertiary'}`} aria-live="polite" data-testid="summary-meter">
      <span>{f(s.characters, { count: characters })} · {plural(words, s.words)} · {plural(sentences, s.sentences)}</span>
      <span>{s.lengthStatus[status as keyof typeof s.lengthStatus] ?? s.aim}</span>
    </p>
  );
}
