'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { CodeIcon, GlobeIcon, LinkIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { ResumeSection, PersonalInfoContent } from '@/types/resume';
import { useFormText } from './useFormText';

const EMPTY: PersonalInfoContent = {
  full_name: '', professional_title: '', email: '', phone: '',
  city: '', country: '', linkedin_url: '', portfolio_url: '',
  github_url: '', other_links: [],
};

export default function PersonalInfoForm({ section }: { section: ResumeSection }) {
  const { updatePersonalInfo } = useResumeStore();
  const { f, fm } = useFormText();
  const p = fm.personal;
  const content: PersonalInfoContent = (section.entries[0]?.content as PersonalInfoContent) ?? EMPTY;

  const update = (field: keyof PersonalInfoContent, value: unknown) => {
    updatePersonalInfo(section.id, { ...content, [field]: value });
  };

  const addOtherLink = () => {
    update('other_links', [...content.other_links, { label: '', url: '' }]);
  };

  const updateOtherLink = (idx: number, field: 'label' | 'url', value: string) => {
    const links = content.other_links.map((l, i) => i === idx ? { ...l, [field]: value } : l);
    update('other_links', links);
  };

  const removeOtherLink = (idx: number) => {
    update('other_links', content.other_links.filter((_, i) => i !== idx));
  };

  const field = (id: keyof PersonalInfoContent, label: string, placeholder: string, opts: { type?: string } = {}) => (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={opts.type}
        value={content[id] as string}
        onChange={e => update(id, e.target.value)}
        placeholder={placeholder}
        className="mt-1.5"
      />
    </div>
  );

  return (
    <div className="space-y-8">
      <FieldGroup title={p.identity}>
        {field('full_name', p.fullName, p.fullNamePh)}
        {field('professional_title', p.title, p.titlePh)}
      </FieldGroup>

      <FieldGroup title={p.contact}>
        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          {field('email', p.email, p.emailPh, { type: 'email' })}
          {field('phone', p.phone, p.phonePh)}
        </div>
        <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
          {field('city', p.city, p.cityPh)}
          {field('country', p.country, p.countryPh)}
        </div>
      </FieldGroup>

      <FieldGroup title={p.links}>
        <UrlField id="linkedin_url" label={p.linkedin} hint={p.urlHint} icon={LinkIcon} value={content.linkedin_url} placeholder={p.linkedinPh} onChange={v => update('linkedin_url', v)} />
        <UrlField id="portfolio_url" label={p.portfolio} hint={p.urlHint} icon={GlobeIcon} value={content.portfolio_url} placeholder={p.portfolioPh} onChange={v => update('portfolio_url', v)} />
        <UrlField id="github_url" label={p.github} hint={p.urlHint} icon={CodeIcon} value={content.github_url} placeholder={p.githubPh} onChange={v => update('github_url', v)} />

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <Label>{p.otherLinks}</Label>
            {content.other_links.length > 0 && (
              <Button variant="ghost" size="xs" onClick={addOtherLink}>
                <PlusIcon className="size-3 mr-1" /> {p.addLink}
              </Button>
            )}
          </div>
          {content.other_links.length === 0 ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border px-3 py-2.5">
              <span className="text-sm text-text-tertiary">{p.noLinks}</span>
              <Button variant="ghost" size="xs" onClick={addOtherLink}>
                <PlusIcon className="size-3 mr-1" /> {p.addLink}
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {content.other_links.map((link, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    value={link.label}
                    onChange={e => updateOtherLink(idx, 'label', e.target.value)}
                    placeholder={p.linkLabelPh}
                    aria-label={f(p.linkLabel, { n: idx + 1 })}
                    className="w-32"
                  />
                  <Input
                    value={link.url}
                    onChange={e => updateOtherLink(idx, 'url', e.target.value)}
                    placeholder={fm.urlPh}
                    aria-label={f(p.linkAddress, { n: idx + 1 })}
                    className="flex-1"
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeOtherLink(idx)}
                    aria-label={f(p.removeLink, { name: link.label || idx + 1 })}
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </FieldGroup>
    </div>
  );
}

function FieldGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4" aria-label={title}>
      <h3 className="text-[13px] font-medium text-foreground">{title}</h3>
      {children}
    </section>
  );
}

/** A link field with a leading icon and a gentle format hint (no blocking validation). */
function UrlField({ id, label, hint, icon: Icon, value, placeholder, onChange }: {
  id: string; label: string; hint: string; icon: typeof GlobeIcon; value: string; placeholder: string; onChange: (v: string) => void;
}) {
  const invalid = !!value && !/^https?:\/\/\S+\.\S+/.test(value);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1.5">
        <Icon className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-tertiary" aria-hidden />
        <Input
          id={id}
          type="url"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-hint` : undefined}
          className="pl-8"
        />
      </div>
      {invalid && <p id={`${id}-hint`} className="mt-1 text-xs text-warning">{hint}</p>}
    </div>
  );
}
