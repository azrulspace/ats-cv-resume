'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertTriangleIcon, InfoIcon, SparklesIcon } from 'lucide-react';
import { warningText } from '@/lib/import/limits';
import type { PublicJob, ReviewEdits } from '@/lib/import/pipeline';
import type { ExtractedResume } from '@/lib/import/schema';

type Personal = ExtractedResume['personal'];
type ListKey = NonNullable<ReviewEdits['exclude']> extends Partial<Record<infer K, unknown>> ? K : never;

const PERSONAL_FIELDS: { key: keyof Personal; label: string; type?: string }[] = [
  { key: 'full_name', label: 'Full name' },
  { key: 'professional_title', label: 'Professional title' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'city', label: 'City' },
  { key: 'country', label: 'Country' },
  { key: 'linkedin_url', label: 'LinkedIn' },
  { key: 'portfolio_url', label: 'Portfolio' },
  { key: 'github_url', label: 'GitHub' },
];

const range = (e: { start_month?: string; start_year?: string; end_month?: string; end_year?: string; is_current?: boolean }) => {
  const start = [e.start_month, e.start_year].filter(Boolean).join(' ');
  const end = e.is_current ? 'Present' : [e.end_month, e.end_year].filter(Boolean).join(' ');
  return start || end ? `${start || '?'} – ${end || '?'}` : '';
};

/** One line per entry, to recognise it; full editing happens in the builder. */
function listItems(d: ExtractedResume): { key: ListKey; title: string; items: string[] }[] {
  const lists: { key: ListKey; title: string; items: string[] }[] = [
    { key: 'experience', title: 'Work experience', items: d.experience.map(e => [e.job_title, e.company, range(e)].filter(Boolean).join(' · ')) },
    { key: 'education', title: 'Education', items: d.education.map(e => [e.degree, e.field, e.institution, [e.start_year, e.end_year].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')) },
    { key: 'projects', title: 'Projects', items: d.projects.map(p => [p.name, p.role].filter(Boolean).join(' · ')) },
    { key: 'certifications', title: 'Certifications', items: d.certifications.map(c => [c.name, c.issuer, c.issue_year].filter(Boolean).join(' · ')) },
    { key: 'awards', title: 'Awards', items: d.awards.map(a => [a.name, a.issuer, a.date].filter(Boolean).join(' · ')) },
    { key: 'volunteer', title: 'Volunteering', items: d.volunteer.map(v => [v.role, v.organization, range(v)].filter(Boolean).join(' · ')) },
    { key: 'leadership', title: 'Leadership', items: d.leadership.map(l => [l.position, l.organization, range(l)].filter(Boolean).join(' · ')) },
    { key: 'publications', title: 'Publications', items: d.publications.map(p => [p.title, p.publisher].filter(Boolean).join(' · ')) },
    { key: 'languages', title: 'Languages', items: d.languages.map(l => [l.language, l.proficiency].filter(Boolean).join(' · ')) },
  ];
  return lists.filter(l => l.items.length);
}

/**
 * Review step of an import: what was found, what wasn't, what the AI was unsure about.
 * The user can correct personal details and the summary and leave entries out before the resume
 * is created. Nothing here is guessed: empty means "not found in your file".
 */
export default function ImportReview({ job, busy, onConfirm, onCancel }: {
  job: PublicJob;
  busy: boolean;
  onConfirm: (edits: ReviewEdits) => void;
  onCancel: () => void;
}) {
  const review = job.review!;
  const d = review.data;
  const [personal, setPersonal] = useState<Personal>(d.personal);
  const [summary, setSummary] = useState(d.summary);
  const [excluded, setExcluded] = useState<Record<string, Set<number>>>({});
  const lists = listItems(d);
  const uncertain = new Map(review.meta.uncertain.map(u => [u.field, u.reason]));
  const skills = d.skills.reduce((n, c) => n + c.skills.length, 0);

  const toggle = (key: string, i: number) => setExcluded(prev => {
    const next = new Set(prev[key] ?? []);
    if (next.has(i)) next.delete(i); else next.add(i);
    return { ...prev, [key]: next };
  });

  const confirm = () => {
    const changed: ReviewEdits['personal'] = Object.fromEntries(PERSONAL_FIELDS.filter(f => personal[f.key] !== d.personal[f.key]).map(f => [f.key, personal[f.key]]));
    const exclude: NonNullable<ReviewEdits['exclude']> = Object.fromEntries(Object.entries(excluded).filter(([, s]) => s.size).map(([k, s]) => [k, [...s]]));
    onConfirm({
      personal: changed,
      ...(summary !== d.summary ? { summary } : {}),
      ...(Object.keys(exclude).length ? { exclude } : {}),
    });
  };

  return (
    <div className="space-y-4" data-testid="import-review-step">
      <div className="flex items-start gap-2 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs text-muted-foreground">
        {review.meta.reader === 'ai' ? <SparklesIcon className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden /> : <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />}
        <p>
          <span className="font-medium text-foreground">{review.meta.reader === 'ai' ? 'Read with AI (Google Gemini).' : 'Read with basic reading.'}</span>
          {' '}Every value below was found in your file. Empty fields weren’t found: nothing was guessed. Check them, then create your resume.
        </p>
      </div>

      <div className="max-h-[52vh] space-y-5 overflow-y-auto pr-1">
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold">Personal information</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {PERSONAL_FIELDS.map(f => {
              const unsure = uncertain.get(`personal.${f.key}`);
              return (
                <div key={f.key} className="grid gap-1">
                  <Label htmlFor={`review-${f.key}`} className="text-xs">{f.label}</Label>
                  <Input
                    id={`review-${f.key}`}
                    type={f.type ?? 'text'}
                    value={personal[f.key]}
                    placeholder="Not found in your file"
                    onChange={e => setPersonal(p => ({ ...p, [f.key]: e.target.value }))}
                    aria-describedby={unsure ? `review-${f.key}-unsure` : undefined}
                  />
                  {unsure && <p id={`review-${f.key}-unsure`} className="text-xs text-warning">Please check: {unsure}</p>}
                </div>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-1">
          <Label htmlFor="review-summary" className="text-sm font-semibold">Summary</Label>
          <Textarea id="review-summary" value={summary} rows={3} placeholder="Not found in your file" onChange={e => setSummary(e.target.value)} />
        </div>

        {lists.map(list => (
          <fieldset key={list.key} className="space-y-1.5">
            <legend className="mb-1 text-sm font-semibold">{list.title} <span className="font-normal text-muted-foreground">({list.items.length})</span></legend>
            {list.items.map((item, i) => {
              const unsure = review.meta.uncertain.filter(u => u.field.startsWith(`${list.key}[${i}]`));
              const id = `review-${list.key}-${i}`;
              return (
                <div key={i} className="rounded-md border border-border px-2.5 py-2">
                  <label htmlFor={id} className="flex cursor-pointer items-start gap-2 text-sm">
                    <Checkbox id={id} checked={!excluded[list.key]?.has(i)} onCheckedChange={() => toggle(list.key, i)} className="mt-0.5" />
                    <span className="min-w-0 break-words">{item || <span className="text-muted-foreground">(no title found)</span>}</span>
                  </label>
                  {unsure.map(u => (
                    <p key={u.field} className="ml-6 mt-1 flex items-start gap-1 text-xs text-warning">
                      <AlertTriangleIcon className="mt-0.5 size-3 shrink-0" aria-hidden /> Please check: {u.reason}
                    </p>
                  ))}
                </div>
              );
            })}
          </fieldset>
        ))}
        {skills > 0 && <p className="text-sm"><span className="font-semibold">Skills:</span> {skills} found in {d.skills.length} group{d.skills.length > 1 ? 's' : ''}.</p>}

        {job.warnings.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground" aria-label="Notes about this import">
            {job.warnings.map((w, i) => <li key={i}>{warningText(w)}</li>)}
          </ul>
        )}
      </div>

      <p className="text-xs text-muted-foreground">A new resume is created; your other resumes aren’t changed. You can edit everything in the editor afterwards.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={busy}>Cancel import</Button>
        <Button onClick={confirm} disabled={busy}>{busy ? 'Creating…' : 'Create resume'}</Button>
      </div>
    </div>
  );
}
