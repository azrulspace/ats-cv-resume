'use client';

import { useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { moveItem } from '@/lib/listOps';
import { DragHandle, SortableList, useSortableItem } from '../dnd/SortableList';
import { PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import type { ResumeSection, SkillsContent, SkillCategory } from '@/types/resume';

const EMPTY_CONTENT: SkillsContent = { categories: [] };

export default function SkillsForm({ section }: { section: ResumeSection }) {
  const { updateEntry } = useResumeStore();
  const content: SkillsContent = (section.entries[0]?.content as SkillsContent) ?? EMPTY_CONTENT;

  const updateContent = (newContent: SkillsContent) => {
    const entry = section.entries[0];
    if (entry) updateEntry(section.id, entry.id, newContent);
  };

  const addCategory = () => {
    const newCat: SkillCategory = {
      id: crypto.randomUUID(),
      name: '',
      skills: [],
      position: content.categories.length,
    };
    updateContent({ categories: [...content.categories, newCat] });
  };

  const updateCategory = (id: string, field: 'name' | 'skills', value: string | string[]) => {
    updateContent({
      categories: content.categories.map(c => c.id === id ? { ...c, [field]: value } : c),
    });
  };

  const removeCategory = (id: string) => {
    updateContent({ categories: content.categories.filter(c => c.id !== id) });
  };

  const moveCategory = (from: number, to: number) => {
    updateContent({ categories: moveItem(content.categories, from, to).map((c, i) => ({ ...c, position: i })) });
  };

  return (
    <div className="space-y-3">
      <SortableList
        ids={content.categories.map(c => c.id)}
        onMove={moveCategory}
        describe={id => `skill category ${content.categories.find(c => c.id === id)?.name || 'untitled'}`}
      >
          {content.categories.map(cat => (
            <SortableCategory
              key={cat.id}
              category={cat}
              onUpdate={(field, value) => updateCategory(cat.id, field, value)}
              canDrag={content.categories.length > 1}
              onRemove={() => removeCategory(cat.id)}
            />
          ))}
      </SortableList>
      <Button variant="outline" size="sm" onClick={addCategory} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Category
      </Button>
    </div>
  );
}

function SortableCategory({
  category,
  onUpdate,
  canDrag,
  onRemove,
}: {
  category: SkillCategory;
  canDrag: boolean;
  onUpdate: (field: 'name' | 'skills', value: string | string[]) => void;
  onRemove: () => void;
}) {
  const [skillInput, setSkillInput] = useState('');
  const { setNodeRef, style, isDragging, handleProps } = useSortableItem(category.id, { disabled: !canDrag });

  const addSkill = (raw: string) => {
    const vals = raw.split(',').map(s => s.trim()).filter(Boolean);
    const updated = [...category.skills, ...vals.filter(v => !category.skills.includes(v))];
    onUpdate('skills', updated);
    setSkillInput('');
  };

  const removeSkill = (skill: string) => onUpdate('skills', category.skills.filter(s => s !== skill));

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid="skill-category"
      className={`border border-border rounded-lg p-4 space-y-3 bg-background ${isDragging ? 'opacity-60 shadow-lg' : ''}`}
    >
      <div className="flex items-center gap-2">
        {canDrag && <DragHandle handleProps={handleProps} label={`Reorder skill category ${category.name || 'untitled'}`} />}
        <div className="flex-1">
          <Label>Category Name</Label>
          <Input
            value={category.name}
            onChange={e => onUpdate('name', e.target.value)}
            placeholder="e.g. Programming Languages, Frameworks..."
            className="mt-1"
          />
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Delete skill category ${category.name || 'untitled'}`} className="text-muted-foreground hover:text-destructive self-end mb-0.5">
          <Trash2Icon className="size-4" />
        </Button>
      </div>
      <div>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {category.skills.map(skill => (
            <Badge key={skill} variant="secondary" className="flex items-center gap-1">
              {skill}
              <button onClick={() => removeSkill(skill)} className="hover:text-destructive ml-0.5">
                <XIcon className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
        <Input
          value={skillInput}
          onChange={e => setSkillInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              if (skillInput.trim()) addSkill(skillInput);
            }
          }}
          onBlur={() => { if (skillInput.trim()) addSkill(skillInput); }}
          placeholder="Type a skill and press Enter..."
        />
      </div>
    </div>
  );
}
