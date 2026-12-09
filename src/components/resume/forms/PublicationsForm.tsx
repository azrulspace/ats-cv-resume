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
import type { ResumeSection, ResumeEntry, PublicationContent } from '@/types/resume';

const EMPTY: PublicationContent = { title: '', publisher: '', date: '', description: '', url: '' };

export default function PublicationsForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'publications', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as PublicationContent).title || fm.publications.newItem}>
        {entry => <PublicationEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.publications.add}
      </Button>
    </div>
  );
}

function PublicationEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { fm } = useFormText();
  const content = entry.content as PublicationContent;
  const update = (field: keyof PublicationContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div>
        <Label>{fm.publications.title}</Label>
        <Input value={content.title} onChange={e => update('title', e.target.value)} placeholder={fm.publications.titlePh} className="mt-1.5" />
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.publications.publisher}</Label>
          <Input value={content.publisher} onChange={e => update('publisher', e.target.value)} placeholder={fm.publications.publisherPh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.date}</Label>
          <Input value={content.date} onChange={e => update('date', e.target.value)} placeholder={fm.publications.datePh} className="mt-1.5" />
        </div>
      </div>
      <div>
        <Label>{fm.descriptionOptional}</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder={fm.publications.descriptionPh} rows={3} className="mt-1 resize-none" />
      </div>
      <div>
        <Label>{fm.urlOptional}</Label>
        <Input value={content.url} onChange={e => update('url', e.target.value)} placeholder={fm.publications.urlPh} className="mt-1.5" />
      </div>
    </div>
  );
}
