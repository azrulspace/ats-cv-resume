'use client';

import { useFormText } from './useFormText';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EntryList from '../builder/EntryList';
import { PlusIcon } from 'lucide-react';
import { YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, LeadershipContent } from '@/types/resume';

const EMPTY: LeadershipContent = {
  organization: '', position: '',
  start_month: '', start_year: '', end_month: '', end_year: '', description: '',
};

export default function LeadershipForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'leadership', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as LeadershipContent).organization || fm.leadership.newItem}>
        {entry => <LeadershipEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.leadership.add}
      </Button>
    </div>
  );
}

function LeadershipEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { fm, monthItems } = useFormText();
  const content = entry.content as LeadershipContent;
  const update = (field: keyof LeadershipContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.leadership.organization}</Label>
          <Input value={content.organization} onChange={e => update('organization', e.target.value)} placeholder={fm.leadership.organizationPh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.leadership.position}</Label>
          <Input value={content.position} onChange={e => update('position', e.target.value)} placeholder={fm.leadership.positionPh} className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.startDate}</Label>
          <div className="flex gap-2 mt-1.5">
            <Select items={monthItems} value={content.start_month} onValueChange={v => update('start_month', v ?? '')}>
              <SelectTrigger className="flex-1"><SelectValue placeholder={fm.month} /></SelectTrigger>
              <SelectContent>{monthItems.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={content.start_year} onValueChange={v => update('start_year', v ?? '')}>
              <SelectTrigger className="w-20"><SelectValue placeholder={fm.year} /></SelectTrigger>
              <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>{fm.endDate}</Label>
          <div className="flex gap-2 mt-1.5">
            <Select items={monthItems} value={content.end_month} onValueChange={v => update('end_month', v ?? '')}>
              <SelectTrigger className="flex-1"><SelectValue placeholder={fm.month} /></SelectTrigger>
              <SelectContent>{monthItems.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={content.end_year} onValueChange={v => update('end_year', v ?? '')}>
              <SelectTrigger className="w-20"><SelectValue placeholder={fm.year} /></SelectTrigger>
              <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <div>
        <Label>{fm.description}</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder={fm.leadership.descriptionPh} rows={3} className="mt-1 resize-none" />
      </div>
    </div>
  );
}
