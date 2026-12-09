'use client';

import { useRef, useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { moveItem } from '@/lib/listOps';
import { DragHandle, SortableList, useSortableItem } from '../dnd/SortableList';
import { MoreHorizontalIcon, PlusIcon, Trash2Icon, XIcon } from 'lucide-react';
import type { ResumeSection, SkillsContent, SkillCategory } from '@/types/resume';
import { useFormText } from './useFormText';

const EMPTY_CONTENT: SkillsContent = { categories: [] };

export default function SkillsForm({ section }: { section: ResumeSection }) {
  const { updateEntry } = useResumeStore();
  const { f, fm } = useFormText();
  const sk = fm.skills;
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
      {content.categories.length === 0 && (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-tertiary">
          {sk.empty}
        </p>
      )}
      <SortableList
        ids={content.categories.map(c => c.id)}
        onMove={moveCategory}
        describe={id => f(sk.describe, { name: content.categories.find(c => c.id === id)?.name || sk.untitled })}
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
        <PlusIcon className="size-4 mr-1" /> {sk.addCategory}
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
  const [confirmOpen, setConfirmOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { setNodeRef, style, isDragging, handleProps } = useSortableItem(category.id, { disabled: !canDrag });
  const { t, f, fm, plural } = useFormText();
  const sk = fm.skills;
  const name = category.name || sk.untitled;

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
      className={cn('rounded-xl border border-border bg-card transition-colors hover:border-edge-strong', isDragging && 'opacity-60 shadow-lg')}
    >
      <div className="flex items-center gap-2 px-4 py-3">
        {canDrag && <DragHandle handleProps={handleProps} label={f(sk.reorder, { name })} />}
        {/* The category name is the card title, edited in place. */}
        <input
          value={category.name}
          onChange={e => onUpdate('name', e.target.value)}
          placeholder={sk.categoryName}
          aria-label={sk.categoryName}
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-[15px] font-medium outline-none placeholder:text-text-tertiary hover:border-border focus:border-edge-strong"
        />
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="pointer-coarse:size-9" aria-label={f(sk.moreActions, { name })} />}>
            <MoreHorizontalIcon className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem variant="destructive" onClick={() => setConfirmOpen(true)}>
              <Trash2Icon className="size-4" /> {sk.deleteCategory}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="border-t border-border p-4">
        {/* One tag field: chips inside, the cursor after the last chip. */}
        <div
          onClick={() => inputRef.current?.focus()}
          className="flex min-h-10 cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-input px-2 py-1.5 transition-colors hover:border-edge-strong focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
        >
          {category.skills.map(skill => (
            <span key={skill} className="group/chip inline-flex items-center gap-1 rounded-md border border-border bg-surface-subtle py-0.5 pl-2 pr-1 text-[13px]">
              {skill}
              <button
                type="button"
                onClick={e => { e.stopPropagation(); removeSkill(skill); }}
                aria-label={f(sk.removeSkill, { skill })}
                className="rounded-sm p-0.5 text-text-tertiary opacity-0 transition-opacity hover:text-foreground group-hover/chip:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 pointer-coarse:opacity-100"
              >
                <XIcon className="size-3" />
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            value={skillInput}
            onChange={e => setSkillInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                if (skillInput.trim()) addSkill(skillInput);
              } else if (e.key === 'Backspace' && skillInput === '' && category.skills.length > 0) {
                removeSkill(category.skills[category.skills.length - 1]);
              }
            }}
            onBlur={() => { if (skillInput.trim()) addSkill(skillInput); }}
            placeholder={category.skills.length ? sk.addSkillPh : sk.firstSkillPh}
            aria-label={f(sk.addSkill, { name })}
            className="min-w-32 flex-1 bg-transparent px-1 py-0.5 text-base outline-none placeholder:text-text-tertiary md:text-sm"
          />
        </div>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{f(sk.deleteTitle, { name: category.name || sk.untitledTitle })}</DialogTitle>
            <DialogDescription>{plural(category.skills.length, sk.deleteText)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>{t.common.cancel}</Button>
            <Button variant="destructive" onClick={() => { setConfirmOpen(false); onRemove(); }}>{t.common.delete}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
