'use client';

import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useResumeStore } from '@/lib/store/resumeStore';
import { deleteEntry as deleteEntryApi } from '@/lib/supabase/resumeApi';
import { Button } from '@/components/ui/button';
import { GripVerticalIcon, ChevronDownIcon, ChevronUpIcon, Trash2Icon } from 'lucide-react';
import type { ResumeEntry } from '@/types/resume';
import { cn } from '@/lib/utils';

interface EntryCardProps {
  entry: ResumeEntry;
  sectionId: string;
  label: string;
  children: React.ReactNode;
}

export default function EntryCard({ entry, sectionId, label, children }: EntryCardProps) {
  const [expanded, setExpanded] = useState(true);
  const { removeEntry } = useResumeStore();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.id,
  });

  const handleDelete = async () => {
    removeEntry(sectionId, entry.id);
    await deleteEntryApi(entry.id);
  };

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      className="border border-border rounded-lg bg-background overflow-hidden"
    >
      <div className="flex items-center gap-1 px-3 py-2 bg-muted/40">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab text-muted-foreground hover:text-foreground shrink-0"
          aria-label="Drag to reorder"
        >
          <GripVerticalIcon className="size-4" />
        </button>
        <span
          className="flex-1 text-sm font-medium truncate cursor-pointer"
          onClick={() => setExpanded(v => !v)}
        >
          {label || 'Untitled'}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setExpanded(v => !v)}
          aria-label={expanded ? 'Collapse' : 'Expand'}
        >
          {expanded ? <ChevronUpIcon className="size-4" /> : <ChevronDownIcon className="size-4" />}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleDelete}
          className="text-muted-foreground hover:text-destructive"
          aria-label="Delete entry"
        >
          <Trash2Icon className="size-4" />
        </Button>
      </div>
      <div className={cn('px-4 py-4', !expanded && 'hidden')}>
        {children}
      </div>
    </div>
  );
}
