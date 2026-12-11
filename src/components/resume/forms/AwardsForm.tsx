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
import type { ResumeSection, ResumeEntry, AwardContent } from '@/types/resume';

const EMPTY: AwardContent = { name: '', issuer: '', date: '', description: '' };

export default function AwardsForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'awards', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as AwardContent).name || fm.awards.newItem}>
        {entry => <AwardEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.awards.add}
      </Button>
    </div>
  );
}

function AwardEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { fm } = useFormText();
  const content = entry.content as AwardContent;
  const update = (field: keyof AwardContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.awards.name}</Label>
          <Input value={content.name} onChange={e => update('name', e.target.value)} placeholder={fm.awards.namePh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.awards.issuer}</Label>
          <Input value={content.issuer} onChange={e => update('issuer', e.target.value)} placeholder={fm.orgPh} className="mt-1.5" />
        </div>
      </div>
      <div>
        <Label>{fm.date}</Label>
        <Input value={content.date} onChange={e => update('date', e.target.value)} placeholder={fm.awards.datePh} className="mt-1 max-w-48" />
      </div>
      <div>
        <Label>{fm.descriptionOptional}</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder={fm.awards.descriptionPh} rows={3} className="mt-1 resize-none" />
      </div>
    </div>
  );
}
