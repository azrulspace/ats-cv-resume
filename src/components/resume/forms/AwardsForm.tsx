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
import type { ResumeSection, ResumeEntry, AwardContent } from '@/types/resume';

const EMPTY: AwardContent = { name: '', issuer: '', date: '', description: '' };

export default function AwardsForm({ section }: { section: ResumeSection }) {
  const { addEntry, reorderEntries } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'awards', EMPTY, nextEntryPosition(section.entries));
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
            <EntryCard key={entry.id} entry={entry} sectionId={section.id} label={(entry.content as AwardContent).name || 'New Award'}>
              <AwardEntryForm entry={entry} sectionId={section.id} />
            </EntryCard>
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Award
      </Button>
    </div>
  );
}

function AwardEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as AwardContent;
  const update = (field: keyof AwardContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Award Name *</Label>
          <Input value={content.name} onChange={e => update('name', e.target.value)} placeholder="Employee of the Year" className="mt-1" />
        </div>
        <div>
          <Label>Issuer / Organization</Label>
          <Input value={content.issuer} onChange={e => update('issuer', e.target.value)} placeholder="Acme Corp" className="mt-1" />
        </div>
      </div>
      <div>
        <Label>Date</Label>
        <Input value={content.date} onChange={e => update('date', e.target.value)} placeholder="May 2023" className="mt-1 max-w-48" />
      </div>
      <div>
        <Label>Description (optional)</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder="Brief description of the award..." rows={3} className="mt-1 resize-none" />
      </div>
    </div>
  );
}
