'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import type { ResumeSection, PersonalInfoContent } from '@/types/resume';

const EMPTY: PersonalInfoContent = {
  full_name: '', professional_title: '', email: '', phone: '',
  city: '', country: '', linkedin_url: '', portfolio_url: '',
  github_url: '', other_links: [],
};

export default function PersonalInfoForm({ section }: { section: ResumeSection }) {
  const { updatePersonalInfo } = useResumeStore();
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

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="full_name">Full Name *</Label>
        <Input
          id="full_name"
          value={content.full_name}
          onChange={e => update('full_name', e.target.value)}
          placeholder="John Doe"
          className="mt-1"
        />
      </div>
      <div>
        <Label htmlFor="professional_title">Professional Title</Label>
        <Input
          id="professional_title"
          value={content.professional_title}
          onChange={e => update('professional_title', e.target.value)}
          placeholder="Software Engineer"
          className="mt-1"
        />
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="email">Email *</Label>
          <Input
            id="email"
            type="email"
            value={content.email}
            onChange={e => update('email', e.target.value)}
            placeholder="john@example.com"
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            value={content.phone}
            onChange={e => update('phone', e.target.value)}
            placeholder="+1 234 567 890"
            className="mt-1"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="city">City</Label>
          <Input
            id="city"
            value={content.city}
            onChange={e => update('city', e.target.value)}
            placeholder="San Francisco"
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="country">Country</Label>
          <Input
            id="country"
            value={content.country}
            onChange={e => update('country', e.target.value)}
            placeholder="United States"
            className="mt-1"
          />
        </div>
      </div>
      <div>
        <Label htmlFor="linkedin_url">LinkedIn URL</Label>
        <Input
          id="linkedin_url"
          value={content.linkedin_url}
          onChange={e => update('linkedin_url', e.target.value)}
          placeholder="https://linkedin.com/in/johndoe"
          className="mt-1"
        />
      </div>
      <div>
        <Label htmlFor="portfolio_url">Portfolio URL</Label>
        <Input
          id="portfolio_url"
          value={content.portfolio_url}
          onChange={e => update('portfolio_url', e.target.value)}
          placeholder="https://johndoe.dev"
          className="mt-1"
        />
      </div>
      <div>
        <Label htmlFor="github_url">GitHub URL</Label>
        <Input
          id="github_url"
          value={content.github_url}
          onChange={e => update('github_url', e.target.value)}
          placeholder="https://github.com/johndoe"
          className="mt-1"
        />
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Other Links</Label>
          <Button variant="ghost" size="xs" onClick={addOtherLink}>
            <PlusIcon className="size-3 mr-1" /> Add Link
          </Button>
        </div>
        <div className="space-y-2">
          {content.other_links.map((link, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <Input
                value={link.label}
                onChange={e => updateOtherLink(idx, 'label', e.target.value)}
                placeholder="Label"
                className="w-28"
              />
              <Input
                value={link.url}
                onChange={e => updateOtherLink(idx, 'url', e.target.value)}
                placeholder="https://..."
                className="flex-1"
              />
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => removeOtherLink(idx)}
                className="text-muted-foreground hover:text-destructive shrink-0"
              >
                <Trash2Icon className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
