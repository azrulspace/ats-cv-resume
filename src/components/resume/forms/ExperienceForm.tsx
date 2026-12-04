'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EntryCard from '../builder/EntryCard';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { MONTHS, YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, ExperienceContent } from '@/types/resume';

const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship', 'Other'];

const EMPTY: ExperienceContent = {
  job_title: '', company: '', employment_type: '', location: '',
  start_month: '', start_year: '', end_month: '', end_year: '',
  is_current: false, bullets: [''],
};

export default function ExperienceForm({ section }: { section: ResumeSection }) {
  const { addEntry, reorderEntries } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'experience', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = section.entries.findIndex(e => e.id === active.id);
    const newIdx = section.entries.findIndex(e => e.id === over.id);
    const reordered = arrayMove(section.entries, oldIdx, newIdx).map((e, i) => ({ ...e, position: i }));
    reorderEntries(section.id, reordered);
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
              label={(entry.content as ExperienceContent).job_title || 'New Experience'}
            >
              <ExperienceEntryForm entry={entry} sectionId={section.id} />
            </EntryCard>
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Experience
      </Button>
    </div>
  );
}

function ExperienceEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as ExperienceContent;

  const update = (field: keyof ExperienceContent, value: unknown) => {
    updateEntry(sectionId, entry.id, { ...content, [field]: value });
  };

  const addBullet = () => update('bullets', [...content.bullets, '']);
  const updateBullet = (idx: number, val: string) => {
    const bullets = [...content.bullets];
    bullets[idx] = val;
    update('bullets', bullets);
  };
  const removeBullet = (idx: number) => update('bullets', content.bullets.filter((_, i) => i !== idx));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Job Title *</Label>
          <Input value={content.job_title} onChange={e => update('job_title', e.target.value)} placeholder="Software Engineer" className="mt-1" />
        </div>
        <div>
          <Label>Company *</Label>
          <Input value={content.company} onChange={e => update('company', e.target.value)} placeholder="Acme Corp" className="mt-1" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Employment Type</Label>
          <Select value={content.employment_type} onValueChange={v => update('employment_type', v)}>
            <SelectTrigger className="mt-1 w-full">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              {EMPLOYMENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Location</Label>
          <Input value={content.location} onChange={e => update('location', e.target.value)} placeholder="San Francisco, CA" className="mt-1" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Start Date</Label>
          <div className="flex gap-2 mt-1">
            <Select value={content.start_month} onValueChange={v => update('start_month', v)}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={content.start_year} onValueChange={v => update('start_year', v)}>
              <SelectTrigger className="w-20">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                {YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div>
          <Label>End Date</Label>
          <div className="flex gap-2 mt-1">
            <Select value={content.end_month} onValueChange={v => update('end_month', v)} disabled={content.is_current}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={content.end_year} onValueChange={v => update('end_year', v)} disabled={content.is_current}>
              <SelectTrigger className="w-20">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                {YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground cursor-pointer">
            <Checkbox
              checked={content.is_current}
              onCheckedChange={checked => update('is_current', checked)}
            />
            Currently working here
          </label>
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Responsibilities & Achievements</Label>
          <Button variant="ghost" size="xs" onClick={addBullet}>
            <PlusIcon className="size-3 mr-1" /> Add
          </Button>
        </div>
        <div className="space-y-2">
          {content.bullets.map((bullet, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <span className="text-muted-foreground text-sm shrink-0">•</span>
              <Input
                value={bullet}
                onChange={e => updateBullet(idx, e.target.value)}
                placeholder="Achieved X by doing Y, resulting in Z..."
                className="flex-1"
              />
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => removeBullet(idx)}
                className="text-muted-foreground hover:text-destructive shrink-0"
                disabled={content.bullets.length === 1}
              >
                <Trash2Icon className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
