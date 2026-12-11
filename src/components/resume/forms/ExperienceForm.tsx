'use client';

import { useFormText } from './useFormText';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EntryList from '../builder/EntryList';
import SortableTextList from '../dnd/SortableTextList';
import { PlusIcon } from 'lucide-react';
import { YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, ExperienceContent } from '@/types/resume';


const EMPTY: ExperienceContent = {
  job_title: '', company: '', employment_type: '', location: '',
  start_month: '', start_year: '', end_month: '', end_year: '',
  is_current: false, bullets: [''],
};

export default function ExperienceForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'experience', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as ExperienceContent).job_title || fm.experience.newItem}>
        {entry => <ExperienceEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.experience.add}
      </Button>
    </div>
  );
}

function ExperienceEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { t, fm, monthItems, employmentItems } = useFormText();
  const content = entry.content as ExperienceContent;

  const update = (field: keyof ExperienceContent, value: unknown) => {
    updateEntry(sectionId, entry.id, { ...content, [field]: value });
  };


  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.experience.jobTitle}</Label>
          <Input value={content.job_title} onChange={e => update('job_title', e.target.value)} placeholder={fm.experience.jobTitlePh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.experience.company}</Label>
          <Input value={content.company} onChange={e => update('company', e.target.value)} placeholder={fm.orgPh} className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.experience.employmentType}</Label>
          <Select items={employmentItems} value={content.employment_type} onValueChange={v => update('employment_type', v)}>
            <SelectTrigger className="mt-1.5 w-full">
              <SelectValue placeholder={fm.experience.selectType} />
            </SelectTrigger>
            <SelectContent>
              {employmentItems.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>{fm.location}</Label>
          <Input value={content.location} onChange={e => update('location', e.target.value)} placeholder={fm.locationPh} className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.startDate}</Label>
          <div className="flex gap-2 mt-1.5">
            <Select items={monthItems} value={content.start_month} onValueChange={v => update('start_month', v)}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder={fm.month} />
              </SelectTrigger>
              <SelectContent>
                {monthItems.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={content.start_year} onValueChange={v => update('start_year', v)}>
              <SelectTrigger className="w-20">
                <SelectValue placeholder={fm.year} />
              </SelectTrigger>
              <SelectContent>
                {YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>{fm.endDate}</Label>
          {content.is_current ? (
            <p className="mt-1.5 flex h-8 items-center text-sm text-muted-foreground pointer-coarse:h-10">{t.common.present}</p>
          ) : (
            <div className="flex gap-2 mt-1.5">
              <Select items={monthItems} value={content.end_month} onValueChange={v => update('end_month', v)}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder={fm.month} />
                </SelectTrigger>
                <SelectContent>
                  {monthItems.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={content.end_year} onValueChange={v => update('end_year', v)}>
                <SelectTrigger className="w-20">
                  <SelectValue placeholder={fm.year} />
                </SelectTrigger>
                <SelectContent>
                  {YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <label className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground cursor-pointer">
            <Checkbox
              checked={content.is_current}
              onCheckedChange={checked => update('is_current', checked)}
            />
            {fm.experience.current}
          </label>
        </div>
      </div>
      <div className="border-t border-border pt-5">
        <SortableTextList
          label={fm.experience.bullets}
          values={content.bullets}
          onChange={values => update('bullets', values)}
          itemName="bullet"
          placeholder={fm.experience.bulletsPh}
          minItems={1}
        />
      </div>
    </div>
  );
}
