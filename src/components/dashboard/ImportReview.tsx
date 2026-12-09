'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AlertTriangleIcon, InfoIcon, SparklesIcon } from 'lucide-react';
import { localizedWarning } from '@/lib/import/limits';
import { useI18n } from '@/components/i18n/I18nProvider';
import { docWords } from '@/lib/i18n/document';
import type { PublicJob, ReviewEdits } from '@/lib/import/pipeline';
import type { ExtractedResume } from '@/lib/import/schema';

type Personal = ExtractedResume['personal'];
type ListKey = NonNullable<ReviewEdits['exclude']> extends Partial<Record<infer K, unknown>> ? K : never;

const PERSONAL_FIELDS: { key: keyof Personal; type?: string }[] = [
  { key: 'full_name' },
  { key: 'professional_title' },
  { key: 'email', type: 'email' },
  { key: 'phone', type: 'tel' },
  { key: 'city' },
  { key: 'country' },
  { key: 'linkedin_url' },
  { key: 'portfolio_url' },
  { key: 'github_url' },
];

// Dates exactly as found in the file (month names stay as stored); only "Present" is a UI word.
const range = (e: { start_month?: string; start_year?: string; end_month?: string; end_year?: string; is_current?: boolean }, present = docWords('en').present) => {
  const start = [e.start_month, e.start_year].filter(Boolean).join(' ');
  const end = e.is_current ? present : [e.end_month, e.end_year].filter(Boolean).join(' ');
  return start || end ? `${start || '?'} – ${end || '?'}` : '';
};

/** One line per entry, to recognise it; full editing happens in the builder. */
function listItems(d: ExtractedResume, titles: Record<ListKey, string>, present: string): { key: ListKey; title: string; items: string[] }[] {
  const r = (e: Parameters<typeof range>[0]) => range(e, present);
  const lists: { key: ListKey; title: string; items: string[] }[] = [
    { key: 'experience', title: titles.experience, items: d.experience.map(e => [e.job_title, e.company, r(e)].filter(Boolean).join(' · ')) },
    { key: 'education', title: titles.education, items: d.education.map(e => [e.degree, e.field, e.institution, [e.start_year, e.end_year].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')) },
    { key: 'projects', title: titles.projects, items: d.projects.map(p => [p.name, p.role].filter(Boolean).join(' · ')) },
    { key: 'certifications', title: titles.certifications, items: d.certifications.map(c => [c.name, c.issuer, c.issue_year].filter(Boolean).join(' · ')) },
    { key: 'awards', title: titles.awards, items: d.awards.map(a => [a.name, a.issuer, a.date].filter(Boolean).join(' · ')) },
    { key: 'volunteer', title: titles.volunteer, items: d.volunteer.map(v => [v.role, v.organization, r(v)].filter(Boolean).join(' · ')) },
    { key: 'leadership', title: titles.leadership, items: d.leadership.map(l => [l.position, l.organization, r(l)].filter(Boolean).join(' · ')) },
    { key: 'publications', title: titles.publications, items: d.publications.map(p => [p.title, p.publisher].filter(Boolean).join(' · ')) },
    { key: 'languages', title: titles.languages, items: d.languages.map(l => [l.language, l.proficiency].filter(Boolean).join(' · ')) },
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
  const { t, f, plural } = useI18n();
  const rv = t.importer.review;
  const review = job.review!;
  const d = review.data;
  const [personal, setPersonal] = useState<Personal>(d.personal);
  const [summary, setSummary] = useState(d.summary);
  const [excluded, setExcluded] = useState<Record<string, Set<number>>>({});
  const lists = listItems(d, rv.lists, t.common.present);
  const uncertain = new Map(review.meta.uncertain.map(u => [u.field, u.reason]));
  const skills = d.skills.reduce((n, c) => n + c.skills.length, 0);

  const toggle = (key: string, i: number) => setExcluded(prev => {
    const next = new Set(prev[key] ?? []);
    if (next.has(i)) next.delete(i); else next.add(i);
    return { ...prev, [key]: next };
  });

  const confirm = () => {
    const changed: ReviewEdits['personal'] = Object.fromEntries(PERSONAL_FIELDS.filter(fd => personal[fd.key] !== d.personal[fd.key]).map(fd => [fd.key, personal[fd.key]]));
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
          <span className="font-medium text-foreground">{review.meta.reader === 'ai' ? rv.readWithAi : rv.readBasic}</span>
          {' '}{rv.intro}
        </p>
      </div>

      <div className="max-h-[52vh] space-y-5 overflow-y-auto pr-1">
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold">{rv.personal}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {PERSONAL_FIELDS.map(fd => {
              const unsure = uncertain.get(`personal.${fd.key}`);
              return (
                <div key={fd.key} className="grid gap-1">
                  <Label htmlFor={`review-${fd.key}`} className="text-xs">{rv.fields[fd.key]}</Label>
                  <Input
                    id={`review-${fd.key}`}
                    type={fd.type ?? 'text'}
                    value={personal[fd.key]}
                    placeholder={rv.notFound}
                    onChange={e => setPersonal(p => ({ ...p, [fd.key]: e.target.value }))}
                    aria-describedby={unsure ? `review-${fd.key}-unsure` : undefined}
                  />
                  {unsure && <p id={`review-${fd.key}-unsure`} className="text-xs text-warning">{f(rv.pleaseCheck, { reason: unsure })}</p>}
                </div>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-1">
          <Label htmlFor="review-summary" className="text-sm font-semibold">{rv.summary}</Label>
          <Textarea id="review-summary" value={summary} rows={3} placeholder={rv.notFound} onChange={e => setSummary(e.target.value)} />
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
                    <span className="min-w-0 break-words">{item || <span className="text-muted-foreground">{rv.noTitle}</span>}</span>
                  </label>
                  {unsure.map(u => (
                    <p key={u.field} className="ml-6 mt-1 flex items-start gap-1 text-xs text-warning">
                      <AlertTriangleIcon className="mt-0.5 size-3 shrink-0" aria-hidden /> {f(rv.pleaseCheck, { reason: u.reason })}
                    </p>
                  ))}
                </div>
              );
            })}
          </fieldset>
        ))}
        {skills > 0 && <p className="text-sm"><span className="font-semibold">{rv.skills}</span> {plural(d.skills.length, rv.skillsFound, { skills })}</p>}

        {job.warnings.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground" aria-label={rv.notes}>
            {job.warnings.map((w, i) => <li key={i}>{localizedWarning(t.importer.warnings, plural, w)}</li>)}
          </ul>
        )}
      </div>

      <p className="text-xs text-muted-foreground">{rv.newResumeNote}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={busy}>{rv.cancelImport}</Button>
        <Button onClick={confirm} disabled={busy}>{busy ? rv.creating : rv.createResume}</Button>
      </div>
    </div>
  );
}
