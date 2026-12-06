'use client';

import { useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { deleteEntry as deleteEntryApi } from '@/lib/supabase/resumeApi';
import { Button } from '@/components/ui/button';
import { ChevronDownIcon, ChevronUpIcon, Trash2Icon } from 'lucide-react';
import type { ResumeEntry } from '@/types/resume';
import { cn } from '@/lib/utils';
import { DragHandle, useSortableItem } from '../dnd/SortableList';

interface EntryCardProps {
  entry: ResumeEntry;
  sectionId: string;
  label: string;
  canDrag: boolean;
  children: React.ReactNode;
}

export default function EntryCard({ entry, sectionId, label, canDrag, children }: EntryCardProps) {
  const [expanded, setExpanded] = useState(true);
  const { removeEntry } = useResumeStore();
  const { setNodeRef, style, isDragging, handleProps } = useSortableItem(entry.id, { disabled: !canDrag });
  const name = label || 'Untitled';

  const handleDelete = async () => {
    removeEntry(sectionId, entry.id);
    await deleteEntryApi(entry.id);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn('border border-border rounded-lg bg-background overflow-hidden', isDragging && 'opacity-60 shadow-lg')}
      data-testid="entry-card"
    >
      <div className="flex items-center gap-1 px-2 md:px-3 py-1.5 md:py-2 bg-muted/40">
        {canDrag && <DragHandle handleProps={handleProps} label={`Reorder ${name}`} />}
        <span className="flex-1 text-sm font-medium truncate cursor-pointer" onClick={() => setExpanded(v => !v)}>
          {name}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="pointer-coarse:size-9"
          onClick={() => setExpanded(v => !v)}
          aria-label={expanded ? `Collapse ${name}` : `Expand ${name}`}
          aria-expanded={expanded}
        >
          {expanded ? <ChevronUpIcon className="size-4" /> : <ChevronDownIcon className="size-4" />}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={handleDelete}
          className="text-muted-foreground hover:text-destructive pointer-coarse:size-9"
          aria-label={`Delete ${name}`}
        >
          <Trash2Icon className="size-4" />
        </Button>
      </div>
      <div className={cn('p-3 md:p-4', !expanded && 'hidden')}>{children}</div>
    </div>
  );
}
