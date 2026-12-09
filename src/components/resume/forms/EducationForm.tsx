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
import SortableTextList from '../dnd/SortableTextList';
import { PlusIcon } from 'lucide-react';
import { YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, EducationContent } from '@/types/resume';

const EMPTY: EducationContent = {
  institution: '', degree: '', field: '', location: '',
  start_year: '', end_year: '', gpa: '', achievements: [], details: '',
};

export default function EducationForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'education', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as EducationContent).institution || fm.education.newItem}>
        {entry => <EducationEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.education.add}
      </Button>
    </div>
  );
}

function EducationEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { fm } = useFormText();
  const content = entry.content as EducationContent;

  const update = (field: keyof EducationContent, value: unknown) => {
    updateEntry(sectionId, entry.id, { ...content, [field]: value });
  };


  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.education.institution}</Label>
          <Input value={content.institution} onChange={e => update('institution', e.target.value)} placeholder={fm.education.institutionPh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.education.degree}</Label>
          <Input value={content.degree} onChange={e => update('degree', e.target.value)} placeholder={fm.education.degreePh} className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.education.field}</Label>
          <Input value={content.field} onChange={e => update('field', e.target.value)} placeholder={fm.education.fieldPh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.location}</Label>
          <Input value={content.location} onChange={e => update('location', e.target.value)} placeholder={fm.locationPh} className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.startYear}</Label>
          <Select value={content.start_year} onValueChange={v => update('start_year', v)}>
            <SelectTrigger className="mt-1.5 w-full"><SelectValue placeholder={fm.year} /></SelectTrigger>
            <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>{fm.endYear}</Label>
          <Select value={content.end_year} onValueChange={v => update('end_year', v)}>
            <SelectTrigger className="mt-1.5 w-full"><SelectValue placeholder={fm.year} /></SelectTrigger>
            <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label>{fm.education.gpa}</Label>
        <Input value={content.gpa} onChange={e => update('gpa', e.target.value)} placeholder={fm.education.gpaPh} className="mt-1 max-w-32" />
      </div>
      <div className="border-t border-border pt-5">
        <SortableTextList
          label={fm.education.achievements}
          values={content.achievements}
          onChange={values => update('achievements', values)}
          itemName="achievement"
          placeholder={fm.education.achievementsPh}
        />
      </div>
      <div>
        <Label>{fm.education.details}</Label>
        <Textarea value={content.details} onChange={e => update('details', e.target.value)} placeholder={fm.education.detailsPh} rows={3} className="mt-1 resize-none" />
      </div>
    </div>
  );
}
