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
        placeholder="Write a compelling professional summary that highlights your key skills, experience, and career goals..."
        rows={6}
        className="mt-1 resize-none"
      />
      <p className="text-xs text-muted-foreground text-right">{content.summary.length} characters</p>
    </div>
  );
}
