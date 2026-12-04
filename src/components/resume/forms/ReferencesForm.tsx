'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import EntryCard from '../builder/EntryCard';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { PlusIcon } from 'lucide-react';
import type { ResumeSection, ResumeEntry, ReferenceContent } from '@/types/resume';

const EMPTY: ReferenceContent = { full_name: '', position: '', organization: '', email: '', phone: '', relationship: '' };

export default function ReferencesForm({ section }: { section: ResumeSection }) {
  const { addEntry, reorderEntries } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'references', EMPTY, nextEntryPosition(section.entries));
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
            <EntryCard key={entry.id} entry={entry} sectionId={section.id} label={(entry.content as ReferenceContent).full_name || 'New Reference'}>
              <ReferenceEntryForm entry={entry} sectionId={section.id} />
            </EntryCard>
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Reference
      </Button>
    </div>
  );
}

function ReferenceEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as ReferenceContent;
  const update = (field: keyof ReferenceContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Full Name *</Label>
          <Input value={content.full_name} onChange={e => update('full_name', e.target.value)} placeholder="Jane Smith" className="mt-1" />
        </div>
        <div>
          <Label>Position / Title</Label>
          <Input value={content.position} onChange={e => update('position', e.target.value)} placeholder="Engineering Manager" className="mt-1" />
        </div>
      </div>
      <div>
        <Label>Organization</Label>
        <Input value={content.organization} onChange={e => update('organization', e.target.value)} placeholder="Acme Corp" className="mt-1" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Email</Label>
          <Input type="email" value={content.email} onChange={e => update('email', e.target.value)} placeholder="jane@example.com" className="mt-1" />
        </div>
        <div>
          <Label>Phone</Label>
          <Input value={content.phone} onChange={e => update('phone', e.target.value)} placeholder="+1 234 567 890" className="mt-1" />
        </div>
      </div>
      <div>
        <Label>Relationship</Label>
        <Input value={content.relationship} onChange={e => update('relationship', e.target.value)} placeholder="Former Manager" className="mt-1" />
      </div>
    </div>
  );
}
