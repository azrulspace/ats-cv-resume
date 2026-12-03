'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { saveResumeSection } from '@/lib/supabase/resumeApi';
import { Button } from '@/components/ui/button';
import AddSectionSheet from './AddSectionSheet';
import {
  DndContext,
  closestCenter,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVerticalIcon, EyeIcon, EyeOffIcon } from 'lucide-react';
import type { Resume, ResumeSection } from '@/types/resume';
import { cn } from '@/lib/utils';

interface SectionSidebarProps {
  resume: Resume;
}

export default function SectionSidebar({ resume }: SectionSidebarProps) {
  const { activeSectionId, setActiveSectionId, reorderSections, updateSection } = useResumeStore();
  const sensors = useSensors(useSensor(PointerSensor));

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = resume.sections.findIndex(s => s.id === active.id);
    const newIdx = resume.sections.findIndex(s => s.id === over.id);
    const reordered = arrayMove(resume.sections, oldIdx, newIdx).map((s, i) => ({ ...s, position: i }));
    reorderSections(reordered);
    await Promise.all(reordered.map(s => saveResumeSection(s.id, { position: s.position })));
  };

  return (
    <div className="w-56 shrink-0 flex flex-col border-r border-border bg-background overflow-y-auto">
      <div className="p-3 font-medium text-xs text-muted-foreground uppercase tracking-wide">
        Sections
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext
          items={resume.sections.map(s => s.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="flex flex-col px-2 gap-0.5">
            {resume.sections.map(section => (
              <SortableSectionItem
                key={section.id}
                section={section}
                isActive={activeSectionId === section.id}
                onSelect={() => setActiveSectionId(section.id)}
                onToggleVisible={() =>
                  updateSection(section.id, { is_visible: !section.is_visible })
                }
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <div className="p-2 mt-auto border-t border-border">
        <AddSectionSheet resume={resume} />
      </div>
    </div>
  );
}

function SortableSectionItem({
  section,
  isActive,
  onSelect,
  onToggleVisible,
}: {
  section: ResumeSection;
  isActive: boolean;
  onSelect: () => void;
  onToggleVisible: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      }}
      className={cn(
        'group flex items-center gap-1 rounded-md px-1.5 py-1.5 text-sm cursor-pointer transition-colors',
        isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-muted text-foreground'
      )}
      onClick={onSelect}
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab shrink-0 text-muted-foreground hover:text-foreground"
        onClick={e => e.stopPropagation()}
        aria-label="Drag to reorder"
      >
        <GripVerticalIcon className="size-3.5" />
      </button>
      <span className="flex-1 truncate text-xs">{section.title}</span>
      <button
        onClick={e => { e.stopPropagation(); onToggleVisible(); }}
        className={cn(
          'shrink-0 opacity-0 group-hover:opacity-100 transition-opacity',
          !section.is_visible && 'opacity-100 text-muted-foreground'
        )}
        aria-label={section.is_visible ? 'Hide section' : 'Show section'}
      >
        {section.is_visible ? (
          <EyeIcon className="size-3.5 text-muted-foreground" />
        ) : (
          <EyeOffIcon className="size-3.5 text-muted-foreground" />
        )}
      </button>
    </div>
  );
}
