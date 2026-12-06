'use client';

import { useEffect, useRef, useState } from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { moveItem, removeAt, replaceAt } from '@/lib/listOps';
import { DragHandle, SortableList, useSortableItem } from './SortableList';

let idCounter = 0;
const newId = () => `item-${++idCounter}`;

/**
 * Editable, sortable list of text lines (bullets, contributions, achievements).
 * Storage stays a plain string[]; each line gets a stable in-memory id while editing,
 * so reordering or deleting never mixes up which text belongs to which input.
 */
export default function SortableTextList({
  label,
  values,
  onChange,
  itemName,
  placeholder,
  addLabel = 'Add',
  minItems = 0,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  /** Singular noun used in accessible names, e.g. "bullet". */
  itemName: string;
  placeholder: string;
  addLabel?: string;
  /** Lines that can't be deleted (1 keeps one empty line ready to type in). */
  minItems?: number;
}) {
  const [ids, setIds] = useState<string[]>(() => values.map(newId));
  const focusRequest = useRef<string | null>(null); // line to focus after the next render
  const inputs = useRef(new Map<string, HTMLTextAreaElement>());

  // The list was replaced from outside (another resume, an import): give the new lines new ids.
  // Our own add/remove/move keep ids and values in step, so this only runs for outside changes.
  const aligned = ids.length === values.length;
  if (!aligned) setIds(values.map(newId));

  useEffect(() => {
    if (!focusRequest.current) return;
    inputs.current.get(focusRequest.current)?.focus();
    focusRequest.current = null;
  });

  if (!aligned) return null; // re-renders immediately with aligned ids

  const add = () => {
    const id = newId();
    setIds([...ids, id]);
    onChange([...values, '']);
    focusRequest.current = id;
  };
  const remove = (index: number) => {
    if (values.length <= minItems) return;
    setIds(removeAt(ids, index));
    onChange(removeAt(values, index));
  };
  const move = (from: number, to: number) => {
    setIds(moveItem(ids, from, to));
    onChange(moveItem(values, from, to));
  };

  const noun = itemName.charAt(0).toUpperCase() + itemName.slice(1);
  const describe = (id: string) => {
    const text = values[ids.indexOf(id)]?.trim();
    return text ? `${itemName} "${text.slice(0, 60)}"` : `empty ${itemName}`;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <Label>{label}</Label>
        <Button variant="ghost" size="xs" onClick={add}>
          <PlusIcon className="size-3 mr-1" /> {addLabel}
        </Button>
      </div>
      <SortableList ids={ids} onMove={move} describe={describe}>
        <div className="space-y-2">
          {ids.map((id, index) => (
            <TextRow
              key={id}
              id={id}
              value={values[index]}
              position={index + 1}
              noun={noun}
              placeholder={placeholder}
              canDrag={values.length > 1}
              canDelete={values.length > minItems}
              inputRef={el => {
                if (el) inputs.current.set(id, el);
                else inputs.current.delete(id);
              }}
              onChange={text => onChange(replaceAt(values, index, text))}
              onEnter={() => (index === ids.length - 1 ? add() : inputs.current.get(ids[index + 1])?.focus())}
              onDelete={() => remove(index)}
            />
          ))}
        </div>
      </SortableList>
    </div>
  );
}

function TextRow({
  id, value, position, noun, placeholder, canDrag, canDelete, inputRef, onChange, onEnter, onDelete,
}: {
  id: string;
  value: string;
  position: number;
  noun: string;
  placeholder: string;
  canDrag: boolean;
  canDelete: boolean;
  inputRef: (el: HTMLTextAreaElement | null) => void;
  onChange: (text: string) => void;
  /** Enter: next line (a new one after the last). A line never contains a line break. */
  onEnter: () => void;
  onDelete: () => void;
}) {
  const { setNodeRef, style, isDragging, handleProps } = useSortableItem(id, { disabled: !canDrag });
  return (
    <div ref={setNodeRef} style={style} className={`flex gap-2 items-start ${isDragging ? 'opacity-60' : ''}`} data-testid="sortable-text-row">
      {canDrag ? (
        <DragHandle handleProps={handleProps} label={`Reorder ${noun.toLowerCase()} ${position}`} className="mt-1.5 pointer-coarse:mt-0.5" />
      ) : (
        <span className="w-5 pointer-coarse:w-8 shrink-0" aria-hidden="true" />
      )}
      <span className="text-muted-foreground text-sm shrink-0 mt-1.5 pointer-coarse:mt-2.5" aria-hidden="true">•</span>
      {/* Grows with its text, so a long bullet can be read and edited whole (also on phones). */}
      <Textarea
        ref={inputRef}
        rows={1}
        value={value}
        onChange={e => onChange(e.target.value.replace(/\s*[\r\n]+\s*/g, ' '))}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onEnter();
          }
        }}
        placeholder={placeholder}
        aria-label={`${noun} ${position}`}
        className="flex-1 min-h-8 pointer-coarse:min-h-10 py-1 pointer-coarse:py-2 resize-none"
      />
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onDelete}
        className="text-muted-foreground hover:text-destructive shrink-0 mt-0.5 pointer-coarse:mt-0 pointer-coarse:size-10"
        disabled={!canDelete}
        aria-label={`Delete ${noun.toLowerCase()} ${position}`}
      >
        <Trash2Icon className="size-4" />
      </Button>
    </div>
  );
}
