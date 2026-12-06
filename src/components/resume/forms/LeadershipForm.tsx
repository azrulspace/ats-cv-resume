'use client';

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
import { MONTHS, YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, LeadershipContent } from '@/types/resume';

const EMPTY: LeadershipContent = {
  organization: '', position: '',
  start_month: '', start_year: '', end_month: '', end_year: '', description: '',
};

export default function LeadershipForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'leadership', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as LeadershipContent).organization || 'New Leadership Role'}>
        {entry => <LeadershipEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Leadership Role
      </Button>
    </div>
  );
}

function LeadershipEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as LeadershipContent;
  const update = (field: keyof LeadershipContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>Organization *</Label>
          <Input value={content.organization} onChange={e => update('organization', e.target.value)} placeholder="e.g. Student Government" className="mt-1.5" />
        </div>
        <div>
          <Label>Position</Label>
          <Input value={content.position} onChange={e => update('position', e.target.value)} placeholder="e.g. President" className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>Start Date</Label>
          <div className="flex gap-2 mt-1.5">
            <Select value={content.start_month} onValueChange={v => update('start_month', v ?? '')}>
              <SelectTrigger className="flex-1"><SelectValue placeholder="Month" /></SelectTrigger>
              <SelectContent>{MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={content.start_year} onValueChange={v => update('start_year', v ?? '')}>
              <SelectTrigger className="w-20"><SelectValue placeholder="Year" /></SelectTrigger>
              <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>End Date</Label>
          <div className="flex gap-2 mt-1.5">
            <Select value={content.end_month} onValueChange={v => update('end_month', v ?? '')}>
              <SelectTrigger className="flex-1"><SelectValue placeholder="Month" /></SelectTrigger>
              <SelectContent>{MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={content.end_year} onValueChange={v => update('end_year', v ?? '')}>
              <SelectTrigger className="w-20"><SelectValue placeholder="Year" /></SelectTrigger>
              <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <div>
        <Label>Description</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder="Describe your responsibilities and achievements..." rows={3} className="mt-1 resize-none" />
      </div>
    </div>
  );
}
