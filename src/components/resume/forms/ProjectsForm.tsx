'use client';

import { useFormText } from './useFormText';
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
import EntryList from '../builder/EntryList';
import SortableTextList from '../dnd/SortableTextList';
import { PlusIcon, XIcon } from 'lucide-react';
import { YEARS } from '@/types/resume';
import type { ResumeSection, ResumeEntry, ProjectContent } from '@/types/resume';

const EMPTY: ProjectContent = {
  name: '', client: '', role: '', start_month: '', start_year: '',
  end_month: '', end_year: '', is_current: false, description: '',
  contributions: [''], technologies: [], url: '',
};

export default function ProjectsForm({ section }: { section: ResumeSection }) {
  const { addEntry } = useResumeStore();
  const { fm } = useFormText();

  const handleAdd = async () => {
    const newEntry = await addEntryApi(section.id, 'projects', EMPTY, nextEntryPosition(section.entries));
    if (newEntry) addEntry(section.id, newEntry);
  };

  return (
    <div className="space-y-3">
      <EntryList section={section} entryLabel={entry => (entry.content as ProjectContent).name || fm.projects.newItem}>
        {entry => <ProjectEntryForm entry={entry} sectionId={section.id} />}
      </EntryList>
      <Button variant="outline" size="sm" onClick={handleAdd} className="w-full">
        <PlusIcon className="size-4 mr-1" /> {fm.projects.add}
      </Button>
    </div>
  );
}

function ProjectEntryForm({ entry, sectionId }: { entry: ResumeEntry; sectionId: string }) {
  const { updateEntry } = useResumeStore();
  const { t, f, fm, monthItems } = useFormText();
  const content = entry.content as ProjectContent;
  const [techInput, setTechInput] = useState('');

  const update = (field: keyof ProjectContent, value: unknown) => {
    updateEntry(sectionId, entry.id, { ...content, [field]: value });
  };


  const addTech = (raw: string) => {
    const vals = raw.split(',').map(t => t.trim()).filter(Boolean);
    const updated = [...content.technologies, ...vals.filter(v => !content.technologies.includes(v))];
    update('technologies', updated);
    setTechInput('');
  };

  const removeTech = (tech: string) => update('technologies', content.technologies.filter(t => t !== tech));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.projects.name}</Label>
          <Input value={content.name} onChange={e => update('name', e.target.value)} placeholder={fm.projects.namePh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.projects.role}</Label>
          <Input value={content.role} onChange={e => update('role', e.target.value)} placeholder={fm.projects.rolePh} className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.projects.client}</Label>
          <Input value={content.client} onChange={e => update('client', e.target.value)} placeholder={fm.projects.clientPh} className="mt-1.5" />
        </div>
        <div>
          <Label>{fm.urlOptional}</Label>
          <Input value={content.url} onChange={e => update('url', e.target.value)} placeholder={fm.urlPh} className="mt-1.5" />
        </div>
      </div>
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
        <div>
          <Label>{fm.startDate}</Label>
          <div className="flex gap-2 mt-1.5">
            <Select items={monthItems} value={content.start_month} onValueChange={v => update('start_month', v)}>
              <SelectTrigger className="flex-1"><SelectValue placeholder={fm.month} /></SelectTrigger>
              <SelectContent>{monthItems.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={content.start_year} onValueChange={v => update('start_year', v)}>
              <SelectTrigger className="w-20"><SelectValue placeholder={fm.year} /></SelectTrigger>
              <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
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
                <SelectTrigger className="flex-1"><SelectValue placeholder={fm.month} /></SelectTrigger>
                <SelectContent>{monthItems.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={content.end_year} onValueChange={v => update('end_year', v)}>
                <SelectTrigger className="w-20"><SelectValue placeholder={fm.year} /></SelectTrigger>
                <SelectContent>{YEARS.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <label className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground cursor-pointer">
            <Checkbox checked={content.is_current} onCheckedChange={checked => update('is_current', checked)} />
            {fm.projects.current}
          </label>
        </div>
      </div>
      <div>
        <Label>{fm.description}</Label>
        <Textarea value={content.description} onChange={e => update('description', e.target.value)} placeholder={fm.projects.descriptionPh} rows={3} className="mt-1 resize-none" />
      </div>
      <div className="border-t border-border pt-5">
        <SortableTextList
          label={fm.projects.contributions}
          values={content.contributions}
          onChange={values => update('contributions', values)}
          itemName="contribution"
          placeholder={fm.projects.contributionsPh}
          minItems={1}
        />
      </div>
      <div>
        <Label>{fm.projects.technologies}</Label>
        <div className="flex flex-wrap gap-1.5 mt-2 mb-2">
          {content.technologies.map(tech => (
            <Badge key={tech} variant="secondary" className="flex items-center gap-1">
              {tech}
              <button type="button" onClick={() => removeTech(tech)} aria-label={f(fm.projects.removeTech, { name: tech })} className="hover:text-destructive ml-0.5">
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
          placeholder={fm.projects.technologiesPh}
        />
      </div>
    </div>
  );
}
