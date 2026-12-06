'use client';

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

const PROFICIENCY_LEVELS = [
  'Native / Bilingual',
  'Full Professional Proficiency',
  'Professional Working Proficiency',
  'Limited Working Proficiency',
  'Elementary Proficiency',
];

const EMPTY: LanguageContent = { language: '', proficiency: '' };

export default function LanguagesForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'languages', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as LanguageContent).language || 'New Language'}>
        {entry => <LanguageEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Language
      </Button>
    </div>
  );
}

function LanguageEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as LanguageContent;
  const update = (field: keyof LanguageContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
      <div>
        <Label>Language *</Label>
        <Input value={content.language} onChange={e => update('language', e.target.value)} placeholder="e.g. English" className="mt-1.5" />
      </div>
      <div>
        <Label>Proficiency</Label>
        <Select value={content.proficiency} onValueChange={v => update('proficiency', v ?? '')}>
          <SelectTrigger className="mt-1.5 w-full"><SelectValue placeholder="Select level" /></SelectTrigger>
          <SelectContent>
            {PROFICIENCY_LEVELS.map(level => <SelectItem key={level} value={level}>{level}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
