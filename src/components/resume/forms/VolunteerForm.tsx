'use client';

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
import { MONTHS, YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, VolunteerContent } from '@/types/resume';

const EMPTY: VolunteerContent = {
  organization: '', role: '', location: '',
  start_month: '', start_year: '', end_month: '', end_year: '',
  is_current: false, bullets: [''],
};

export default function VolunteerForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'volunteer', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as VolunteerContent).organization || 'New Volunteer Role'}>
        {entry => <VolunteerEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Volunteer Experience
      </Button>
    </div>
  );
}

function VolunteerEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as VolunteerContent;
  const update = (field: keyof VolunteerContent, value: unknown) => updateEntry(sectionId, entry.id, { ...content, [field]: value });


  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>Organization *</Label>
          <Input value={content.organization} onChange={e => update('organization', e.target.value)} placeholder="e.g. Red Cross" className="mt-1.5" />
        </div>
        <div>
          <Label>Role</Label>
          <Input value={content.role} onChange={e => update('role', e.target.value)} placeholder="e.g. Volunteer Coordinator" className="mt-1.5" />
        </div>
      </div>
      <div>
        <Label>Location</Label>
        <Input value={content.location} onChange={e => update('location', e.target.value)} placeholder="e.g. Jakarta, Indonesia" className="mt-1.5" />
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>Start Date</Label>
          <div className="flex gap-2 mt-1.5">
            <Select value={content.start_month} onValueChange={v => update('start_month', v)}>
              <SelectTrigger className="flex-1"><SelectValue placeholder="Month" /></SelectTrigger>
              <SelectContent>{MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={content.start_year} onValueChange={v => update('start_year', v)}>
              <SelectTrigger className="w-20"><SelectValue placeholder="Year" /></SelectTrigger>
              <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>End Date</Label>
          {content.is_current ? (
            <p className="mt-1.5 flex h-8 items-center text-sm text-muted-foreground pointer-coarse:h-10">Present</p>
          ) : (
            <div className="flex gap-2 mt-1.5">
              <Select value={content.end_month} onValueChange={v => update('end_month', v)}>
                <SelectTrigger className="flex-1"><SelectValue placeholder="Month" /></SelectTrigger>
                <SelectContent>{MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={content.end_year} onValueChange={v => update('end_year', v)}>
                <SelectTrigger className="w-20"><SelectValue placeholder="Year" /></SelectTrigger>
                <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <label className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground cursor-pointer">
            <Checkbox checked={content.is_current} onCheckedChange={checked => update('is_current', checked)} />
            Currently volunteering
          </label>
        </div>
      </div>
      <div className="border-t border-border pt-5">
        <SortableTextList
          label="Contributions"
          values={content.bullets}
          onChange={values => update('bullets', values)}
          itemName="contribution"
          placeholder="Organized events for 200+ participants..."
          minItems={1}
        />
      </div>
    </div>
  );
}
