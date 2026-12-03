'use client';

import { useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVerticalIcon, PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import type { ResumeSection, SkillsContent, SkillCategory } from '@/types/resume';

const EMPTY_CONTENT: SkillsContent = { categories: [] };

export default function SkillsForm({ section }: { section: ResumeSection }) {
  const { updateEntry } = useResumeStore();
  const content: SkillsContent = (section.entries[0]?.content as SkillsContent) ?? EMPTY_CONTENT;
  const sensors = useSensors(useSensor(PointerSensor));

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

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = content.categories.findIndex(c => c.id === active.id);
    const newIdx = content.categories.findIndex(c => c.id === over.id);
    const reordered = arrayMove(content.categories, oldIdx, newIdx).map((c, i) => ({ ...c, position: i }));
    updateContent({ categories: reordered });
  };

  return (
    <div className="space-y-3">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={content.categories.map(c => c.id)} strategy={verticalListSortingStrategy}>
          {content.categories.map(cat => (
            <SortableCategory
              key={cat.id}
              category={cat}
              onUpdate={(field, value) => updateCategory(cat.id, field, value)}
              onRemove={() => removeCategory(cat.id)}
            />
          ))}
        </SortableContext>
      </DndContext>
      <Button variant="outline" size="sm" onClick={addCategory} className="w-full">
        <PlusIcon className="size-4 mr-1" /> Add Category
      </Button>
    </div>
  );
}

function SortableCategory({
  category,
  onUpdate,
  onRemove,
}: {
  category: SkillCategory;
  onUpdate: (field: 'name' | 'skills', value: string | string[]) => void;
  onRemove: () => void;
}) {
  const [skillInput, setSkillInput] = useState('');
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: category.id });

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
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className="border border-border rounded-lg p-4 space-y-3 bg-background"
    >
      <div className="flex items-center gap-2">
        <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground shrink-0">
          <GripVerticalIcon className="size-4" />
        </button>
        <div className="flex-1">
          <Label>Category Name</Label>
          <Input
            value={category.name}
            onChange={e => onUpdate('name', e.target.value)}
            placeholder="e.g. Programming Languages, Frameworks..."
            className="mt-1"
          />
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onRemove} className="text-muted-foreground hover:text-destructive self-end mb-0.5">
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
