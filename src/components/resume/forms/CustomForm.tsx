'use client';

import { useFormText } from './useFormText';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import EntryList from '../builder/EntryList';
import { PlusIcon } from 'lucide-react';
import type { ResumeSection, ResumeEntry, CustomEntryContent } from '@/types/resume';

const EMPTY: CustomEntryContent = { heading: '', subheading: '', date_range: '', description: '' };

export default function CustomForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'custom', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as CustomEntryContent).heading || fm.custom.newItem}>
        {entry => <CustomEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.custom.add}
      </Button>
    </div>
  );
}

function CustomEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { fm } = useFormText();
  const content = entry.content as CustomEntryContent;
  const update = (field: keyof CustomEntryContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.custom.heading}</Label>
          <Input value={content.heading} onChange={e => update('heading', e.target.value)} placeholder={fm.custom.headingPh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.custom.subheading}</Label>
          <Input value={content.subheading} onChange={e => update('subheading', e.target.value)} placeholder={fm.custom.subheadingPh} className="mt-1.5" />
        </div>
      </div>
      <div>
        <Label>{fm.custom.dateRange}</Label>
        <Input value={content.date_range} onChange={e => update('date_range', e.target.value)} placeholder={fm.custom.dateRangePh} className="mt-1 max-w-56" />
      </div>
      <div>
        <Label>{fm.description}</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder={fm.custom.descriptionPh} rows={4} className="mt-1 resize-none" />
      </div>
    </div>
  );
}
