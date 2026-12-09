'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, CopyIcon, MoreHorizontalIcon, Trash2Icon } from 'lucide-react';
import type { ResumeEntry } from '@/types/resume';
import { cn } from '@/lib/utils';
import { DragHandle, useSortableItem } from '../dnd/SortableList';

interface EntryCardProps {
  entry: ResumeEntry;
  label: string;
  meta?: string;
  canDrag: boolean;
  expanded: boolean;
  /** Just added: focus the first field once it is shown. */
  autoFocus?: boolean;
  onToggle: () => void;
  onDuplicate: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete: () => void;
  children: React.ReactNode;
}

/** One entry: a single surface with a border. Header = title + meta; body separated by a hairline. */
export default function EntryCard({
  entry, label, meta, canDrag, expanded, autoFocus = false, onToggle, onDuplicate, onMoveUp, onMoveDown, onDelete, children,
}: EntryCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { t, f } = useI18n();
  const en = t.editor.entries;
  const { setNodeRef, style, isDragging, handleProps } = useSortableItem(entry.id, { disabled: !canDrag });
  const name = label || en.untitled;
  const bodyId = `entry-body-${entry.id}`;
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFocus && expanded) bodyRef.current?.querySelector<HTMLElement>('input, textarea, [role="combobox"]')?.focus();
  }, [autoFocus, expanded]);

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-entry-id={entry.id}
      data-testid="entry-card"
      className={cn('group/card rounded-xl border border-border bg-card transition-colors hover:border-edge-strong', isDragging && 'opacity-60 shadow-lg')}
    >
      <div className="flex items-center gap-2 px-4 py-3">
        {canDrag && <DragHandle handleProps={handleProps} label={f(en.reorder, { name })} />}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={bodyId}
          className="min-w-0 flex-1 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span className="block truncate text-[15px] font-medium">{name}</span>
          {meta && <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{meta}</span>}
        </button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="pointer-coarse:size-9"
          onClick={onToggle}
          aria-label={f(expanded ? en.collapse : en.expand, { name })}
          aria-expanded={expanded}
        >
          <ChevronDownIcon className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="pointer-coarse:size-9" aria-label={f(en.moreActions, { name })} />}>
            <MoreHorizontalIcon className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={onDuplicate}><CopyIcon className="size-4" /> {en.duplicate}</DropdownMenuItem>
            <DropdownMenuItem onClick={onMoveUp} disabled={!onMoveUp}><ArrowUpIcon className="size-4" /> {en.moveUp}</DropdownMenuItem>
            <DropdownMenuItem onClick={onMoveDown} disabled={!onMoveDown}><ArrowDownIcon className="size-4" /> {en.moveDown}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setConfirmOpen(true)}>
              <Trash2Icon className="size-4" /> {en.delete}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div id={bodyId} ref={bodyRef} className={cn('border-t border-border p-5', !expanded && 'hidden')}>{children}</div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{f(en.deleteTitle, { name })}</DialogTitle>
            <DialogDescription>{en.deleteText}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>{t.common.cancel}</Button>
            <Button variant="destructive" onClick={() => { setConfirmOpen(false); onDelete(); }}>{en.delete}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
