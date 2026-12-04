'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EntryCard from '../builder/EntryCard';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { PlusIcon } from 'lucide-react';
import { MONTHS, YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, CertificationContent } from '@/types/resume';

const EMPTY: CertificationContent = {
  name: '', issuer: '', issue_month: '', issue_year: '',
  expiry_month: '', expiry_year: '', credential_id: '', url: '',
};

export default function CertificationsForm({ section }: { section: ResumeSection }) {
  const { addEntry, reorderEntries } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'certifications', EMPTY, nextEntryPosition(section.entries));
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
            <EntryCard key={entry.id} entry={entry} sectionId={section.id} label={(entry.content as CertificationContent).name || 'New Certification'}>
              <CertEntryForm entry={entry} sectionId={section.id} />
            </EntryCard>
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Certification
      </Button>
    </div>
  );
}

function DatePicker({ label, content, update, monthField, yearField }: {
  label: string;
  content: CertificationContent;
  update: (field: keyof CertificationContent, value: string) => void;
  monthField: keyof CertificationContent;
  yearField: keyof CertificationContent;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex gap-2 mt-1">
        <Select value={content[monthField] as string} onValueChange={v => update(monthField, v ?? '')}>
          <SelectTrigger className="flex-1"><SelectValue placeholder="Month" /></SelectTrigger>
          <SelectContent>{MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={content[yearField] as string} onValueChange={v => update(yearField, v ?? '')}>
          <SelectTrigger className="w-20"><SelectValue placeholder="Year" /></SelectTrigger>
          <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>
  );
}

function CertEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as CertificationContent;
  const update = (field: keyof CertificationContent, value: string) => updateEntry(sectionId, entry.id, { ...content, [field]: value });

  return (
    <div className="space-y-3">
      <div>
        <Label>Certification Name *</Label>
        <Input value={content.name} onChange={e => update('name', e.target.value)} placeholder="AWS Solutions Architect" className="mt-1" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Issuing Organization</Label>
          <Input value={content.issuer} onChange={e => update('issuer', e.target.value)} placeholder="Amazon Web Services" className="mt-1" />
        </div>
        <div>
          <Label>Credential ID</Label>
          <Input value={content.credential_id} onChange={e => update('credential_id', e.target.value)} placeholder="ABC-123" className="mt-1" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <DatePicker label="Issue Date" content={content} update={update} monthField="issue_month" yearField="issue_year" />
        <DatePicker label="Expiry Date (optional)" content={content} update={update} monthField="expiry_month" yearField="expiry_year" />
      </div>
      <div>
        <Label>Certificate URL (optional)</Label>
        <Input value={content.url} onChange={e => update('url', e.target.value)} placeholder="https://..." className="mt-1" />
      </div>
    </div>
  );
}
