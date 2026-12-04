'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EntryCard from '../builder/EntryCard';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, EducationContent } from '@/types/resume';

const EMPTY: EducationContent = {
  institution: '', degree: '', field: '', location: '',
  start_year: '', end_year: '', gpa: '', achievements: [], details: '',
};

export default function EducationForm({ section }: { section: ResumeSection }) {
  const { addEntry, reorderEntries } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'education', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = section.entries.findIndex(e => e.id === active.id);
    const newIdx = section.entries.findIndex(e => e.id === over.id);
    reorderEntries(section.id, arrayMove(section.entries, oldIdx, newIdx).map((e, i) => ({ ...e, position: i })));
  };

  return (
    <div className="space-y-3">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={section.entries.map(e => e.id)} strategy={verticalListSortingStrategy}>
          {section.entries.map(entry => (
            <EntryCard
              key={entry.id}
              entry={entry}
              sectionId={section.id}
              label={(entry.content as EducationContent).institution || 'New Education'}
            >
              <EducationEntryForm entry={entry} sectionId={section.id} />
            </EntryCard>
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Education
      </Button>
    </div>
  );
}

function EducationEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as EducationContent;

  const update = (field: keyof EducationContent, value: unknown) => {
    updateEntry(sectionId, entry.id, { ...content, [field]: value });
  };

  const addAchievement = () => update('achievements', [...content.achievements, '']);
  const updateAchievement = (idx: number, val: string) => {
    const achievements = [...content.achievements];
    achievements[idx] = val;
    update('achievements', achievements);
  };
  const removeAchievement = (idx: number) => update('achievements', content.achievements.filter((_, i) => i !== idx));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Institution *</Label>
          <Input value={content.institution} onChange={e => update('institution', e.target.value)} placeholder="MIT" className="mt-1" />
        </div>
        <div>
          <Label>Degree</Label>
          <Input value={content.degree} onChange={e => update('degree', e.target.value)} placeholder="Bachelor of Science" className="mt-1" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Field of Study</Label>
          <Input value={content.field} onChange={e => update('field', e.target.value)} placeholder="Computer Science" className="mt-1" />
        </div>
        <div>
          <Label>Location</Label>
          <Input value={content.location} onChange={e => update('location', e.target.value)} placeholder="Cambridge, MA" className="mt-1" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Start Year</Label>
          <Select value={content.start_year} onValueChange={v => update('start_year', v)}>
            <SelectTrigger className="mt-1 w-full"><SelectValue placeholder="Year" /></SelectTrigger>
            <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>End Year</Label>
          <Select value={content.end_year} onValueChange={v => update('end_year', v)}>
            <SelectTrigger className="mt-1 w-full"><SelectValue placeholder="Year" /></SelectTrigger>
            <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label>GPA (optional)</Label>
        <Input value={content.gpa} onChange={e => update('gpa', e.target.value)} placeholder="3.8 / 4.0" className="mt-1 max-w-32" />
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Achievements / Activities</Label>
          <Button variant="ghost" size="xs" onClick={addAchievement}>
            <PlusIcon className="size-3 mr-1" /> Add
          </Button>
        </div>
        <div className="space-y-2">
          {content.achievements.map((item, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <Input
                value={item}
                onChange={e => updateAchievement(idx, e.target.value)}
                placeholder="Dean's List, Honor Society..."
              />
              <Button variant="ghost" size="icon-sm" onClick={() => removeAchievement(idx)} className="text-muted-foreground hover:text-destructive shrink-0">
                <Trash2Icon className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>
      <div>
        <Label>Additional Details</Label>
        <Textarea value={content.details} onChange={e => update('details', e.target.value)} placeholder="Relevant coursework, thesis, etc." rows={3} className="mt-1 resize-none" />
      </div>
    </div>
  );
}
