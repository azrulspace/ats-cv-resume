'use client';

import { useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi } from '@/lib/supabase/resumeApi';
import { nextEntryPosition } from '@/lib/resumeHelpers';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import EntryCard from '../builder/EntryCard';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import { MONTHS, YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, ProjectContent } from '@/types/resume';

const EMPTY: ProjectContent = {
  name: '', client: '', role: '', start_month: '', start_year: '',
  end_month: '', end_year: '', is_current: false, description: '',
  contributions: [''], technologies: [], url: '',
};

export default function ProjectsForm({ section }: { section: ResumeSection }) {
  const { addEntry, reorderEntries } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'projects', EMPTY, nextEntryPosition(section.entries));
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
              label={(entry.content as ProjectContent).name || 'New Project'}
            >
              <ProjectEntryForm entry={entry} sectionId={section.id} />
            </EntryCard>
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Project
      </Button>
    </div>
  );
}

function ProjectEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const content = entry.content as ProjectContent;
  const [techInput, setTechInput] = useState('');

  const update = (field: keyof ProjectContent, value: unknown) => {
    updateEntry(sectionId, entry.id, { ...content, [field]: value });
  };

  const addContribution = () => update('contributions', [...content.contributions, '']);
  const updateContribution = (idx: number, val: string) => {
    const contributions = [...content.contributions];
    contributions[idx] = val;
    update('contributions', contributions);
  };
  const removeContribution = (idx: number) => update('contributions', content.contributions.filter((_, i) => i !== idx));

  const addTech = (raw: string) => {
    const vals = raw.split(',').map(t => t.trim()).filter(Boolean);
    const updated = [...content.technologies, ...vals.filter(v => !content.technologies.includes(v))];
    update('technologies', updated);
    setTechInput('');
  };

  const removeTech = (tech: string) => update('technologies', content.technologies.filter(t => t !== tech));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Project Name *</Label>
          <Input value={content.name} onChange={e => update('name', e.target.value)} placeholder="My Awesome App" className="mt-1" />
        </div>
        <div>
          <Label>Your Role</Label>
          <Input value={content.role} onChange={e => update('role', e.target.value)} placeholder="Lead Developer" className="mt-1" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Client (optional)</Label>
          <Input value={content.client} onChange={e => update('client', e.target.value)} placeholder="Client name" className="mt-1" />
        </div>
        <div>
          <Label>URL (optional)</Label>
          <Input value={content.url} onChange={e => update('url', e.target.value)} placeholder="https://..." className="mt-1" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Start Date</Label>
          <div className="flex gap-2 mt-1">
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
          <div className="flex gap-2 mt-1">
            <Select value={content.end_month} onValueChange={v => update('end_month', v)} disabled={content.is_current}>
              <SelectTrigger className="flex-1"><SelectValue placeholder="Month" /></SelectTrigger>
              <SelectContent>{MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={content.end_year} onValueChange={v => update('end_year', v)} disabled={content.is_current}>
              <SelectTrigger className="w-20"><SelectValue placeholder="Year" /></SelectTrigger>
              <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <label className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground cursor-pointer">
            <Checkbox checked={content.is_current} onCheckedChange={checked => update('is_current', checked)} />
            Current project
          </label>
        </div>
      </div>
      <div>
        <Label>Description</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder="Briefly describe the project..." rows={3} className="mt-1 resize-none" />
      </div>
      <div>
        <div className="flex items-center justify-between mb-2">
          <Label>Key Contributions</Label>
          <Button variant="ghost" size="xs" onClick={addContribution}>
            <PlusIcon className="size-3 mr-1" /> Add
          </Button>
        </div>
        <div className="space-y-2">
          {content.contributions.map((item, idx) => (
            <div key={idx} className="flex gap-2 items-center">
              <span className="text-muted-foreground text-sm shrink-0">•</span>
              <Input value={item} onChange={e => updateContribution(idx, e.target.value)} placeholder="Implemented feature X..." className="flex-1" />
              <Button variant="ghost" size="icon-sm" onClick={() => removeContribution(idx)} className="text-muted-foreground hover:text-destructive shrink-0" disabled={content.contributions.length === 1}>
                <Trash2Icon className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>
      <div>
        <Label>Technologies</Label>
        <div className="flex flex-wrap gap-1.5 mt-2 mb-2">
          {content.technologies.map(tech => (
            <Badge key={tech} variant="secondary" className="flex items-center gap-1">
              {tech}
              <button onClick={() => removeTech(tech)} className="hover:text-destructive ml-0.5">
                <XIcon className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
        <Input
          value={techInput}
          onChange={e => setTechInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              if (techInput.trim()) addTech(techInput);
            }
          }}
          onBlur={() => { if (techInput.trim()) addTech(techInput); }}
          placeholder="Type a technology and press Enter..."
        />
      </div>
    </div>
  );
}
