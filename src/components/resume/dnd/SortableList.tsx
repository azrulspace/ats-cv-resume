'use client';

import { useId, type CSSProperties, type ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { GripVerticalIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * One sortable list (sections, entries, bullets or skill categories).
 * Each list has its own drag context, so items can never move between lists.
 * Mouse: drag after 5px. Touch: hold 200ms (normal swipes still scroll).
 * Keyboard: Space/Enter on the handle, arrow keys to move, Space/Enter to drop, Escape to cancel.
 */
export function SortableList({
  ids,
  onMove,
  describe,
  children,
}: {
  ids: string[];
  onMove: (from: number, to: number) => void;
  /** What a screen reader calls an item, e.g. "Experience: Software Engineer". */
  describe: (id: string) => string;
  children: ReactNode;
}) {
  const contextId = useId();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const name = (id: UniqueIdentifier) => describe(String(id));
  const position = (id: UniqueIdentifier) => `position ${ids.indexOf(String(id)) + 1} of ${ids.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}, ${position(active.id)}.`,
    onDragOver: ({ active, over }) => (over ? `${name(active.id)} is now at ${position(over.id)}.` : `${name(active.id)} is outside the list.`),
    onDragEnd: ({ active, over }) => (over ? `Dropped ${name(active.id)} at ${position(over.id)}.` : `Dropped ${name(active.id)}.`),
    onDragCancel: ({ active }) => `Cancelled. ${name(active.id)} is back at ${position(active.id)}.`,
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return; // never accept an item from another list
    onMove(from, to);
  };

  return (
    <DndContext
      id={contextId}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: 'To reorder, press Space or Enter, move with the arrow keys, then press Space or Enter to drop. Press Escape to cancel.',
        },
      }}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** Wires one list item. Spread `handleProps` on a <DragHandle>, `setNodeRef`/`style` on the item. */
export function useSortableItem(id: string, { disabled = false }: { disabled?: boolean } = {}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const style: CSSProperties = {
    // Translate (not Transform) so items of different heights are never stretched.
    transform: CSS.Translate.toString(transform),
    transition,
    position: 'relative',
    zIndex: isDragging ? 10 : undefined,
  };
  return { setNodeRef, style, isDragging, handleProps: { ref: setActivatorNodeRef, ...attributes, ...listeners } };
}

export type DragHandleProps = ReturnType<typeof useSortableItem>['handleProps'];

export function DragHandle({ handleProps, label, className }: { handleProps: DragHandleProps; label: string; className?: string }) {
  return (
    <button
      type="button"
      {...handleProps}
      aria-label={label}
      className={cn(
        // Touch: a 32px target instead of 20px.
        'shrink-0 cursor-grab touch-none rounded-sm p-0.5 pointer-coarse:p-2 text-muted-foreground hover:text-foreground active:cursor-grabbing',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <GripVerticalIcon className="size-4" aria-hidden="true" />
    </button>
  );
}
