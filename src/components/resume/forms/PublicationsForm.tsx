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
import type { ResumeSection, ResumeEntry, PublicationContent } from '@/types/resume';

const EMPTY: PublicationContent = { title: '', publisher: '', date: '', description: '', url: '' };

export default function PublicationsForm({ section }: { section: ResumeSection }) {
  const { addEntry, reorderEntries } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'publications', EMPTY, nextEntryPosition(section.entries));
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
            <EntryCard key={entry.id} entry={entry} sectionId={section.id} label={(entry.content as PublicationContent).title || 'New Publication'}>
              <PublicationEntryForm entry={entry} sectionId={section.id} />
            </EntryCard>
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Publication
      </Button>
    </div>
  );
}

function PublicationEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as PublicationContent;
  const update = (field: keyof PublicationContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div>
        <Label>Title *</Label>
        <Input value={content.title} onChange={e => update('title', e.target.value)} placeholder="Publication title" className="mt-1" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Publisher / Journal</Label>
          <Input value={content.publisher} onChange={e => update('publisher', e.target.value)} placeholder="Nature, IEEE..." className="mt-1" />
        </div>
        <div>
          <Label>Date</Label>
          <Input value={content.date} onChange={e => update('date', e.target.value)} placeholder="March 2024" className="mt-1" />
        </div>
      </div>
      <div>
        <Label>Description (optional)</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder="Brief description of the publication..." rows={3} className="mt-1 resize-none" />
      </div>
      <div>
        <Label>URL (optional)</Label>
        <Input value={content.url} onChange={e => update('url', e.target.value)} placeholder="https://doi.org/..." className="mt-1" />
      </div>
    </div>
  );
}
