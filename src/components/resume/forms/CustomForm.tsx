'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import EntryCard from '../builder/EntryCard';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { PlusIcon } from 'lucide-react';
import type { ResumeSection, ResumeEntry, CustomEntryContent } from '@/types/resume';

const EMPTY: CustomEntryContent = { heading: '', subheading: '', date_range: '', description: '' };

export default function CustomForm({ section }: { section: ResumeSection }) {
  const { addEntry, reorderEntries } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'custom', EMPTY, nextEntryPosition(section.entries));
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
            <EntryCard key={entry.id} entry={entry} sectionId={section.id} label={(entry.content as CustomEntryContent).heading || 'New Entry'}>
              <CustomEntryForm entry={entry} sectionId={section.id} />
            </EntryCard>
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Entry
      </Button>
    </div>
  );
}

function CustomEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as CustomEntryContent;
  const update = (field: keyof CustomEntryContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Heading</Label>
          <Input value={content.heading} onChange={e => update('heading', e.target.value)} placeholder="Main heading" className="mt-1" />
        </div>
        <div>
          <Label>Subheading</Label>
          <Input value={content.subheading} onChange={e => update('subheading', e.target.value)} placeholder="Subtitle or organization" className="mt-1" />
        </div>
      </div>
      <div>
        <Label>Date Range</Label>
        <Input value={content.date_range} onChange={e => update('date_range', e.target.value)} placeholder="Jan 2023 – Present" className="mt-1 max-w-56" />
      </div>
      <div>
        <Label>Description</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder="Description of this entry..." rows={4} className="mt-1 resize-none" />
      </div>
    </div>
  );
}
