'use client';

import { useFormText } from './useFormText';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EntryList from '../builder/EntryList';
import { PlusIcon } from 'lucide-react';
import type { ResumeSection, ResumeEntry, LanguageContent } from '@/types/resume';


const EMPTY: LanguageContent = { language: '', proficiency: '' };

export default function LanguagesForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'languages', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as LanguageContent).language || fm.languages.newItem}>
        {entry => <LanguageEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.languages.add}
      </Button>
    </div>
  );
}

function LanguageEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { fm, levelItems } = useFormText();
  const content = entry.content as LanguageContent;
  const update = (field: keyof LanguageContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
      <div>
        <Label>{fm.languages.language}</Label>
        <Input value={content.language} onChange={e => update('language', e.target.value)} placeholder={fm.languages.languagePh} className="mt-1.5" />
      </div>
      <div>
        <Label>{fm.languages.proficiency}</Label>
        <Select items={levelItems} value={content.proficiency} onValueChange={v => update('proficiency', v ?? '')}>
          <SelectTrigger className="mt-1.5 w-full"><SelectValue placeholder={fm.languages.selectLevel} /></SelectTrigger>
          <SelectContent>
            {levelItems.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
