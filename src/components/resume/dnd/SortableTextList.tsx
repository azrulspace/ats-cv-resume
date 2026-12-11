'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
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
  addLabel,
  minItems = 0,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  /** What one line is called in accessible names and buttons ("bullet" → "Bullet 1", "Add bullet"). */
  itemName: 'bullet' | 'achievement' | 'contribution';
  placeholder: string;
  addLabel?: string;
  /** Lines that can't be deleted (1 keeps one empty line ready to type in). */
  minItems?: number;
}) {
  const [ids, setIds] = useState<string[]>(() => values.map(newId));
  const focusRequest = useRef<string | null>(null); // line to focus after the next render
  const inputs = useRef(new Map<string, HTMLTextAreaElement>());
  const { t, f } = useI18n();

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

  /** Adds an empty line after `index` (default: at the end) and focuses it. */
  const add = (index = ids.length - 1) => {
    const id = newId();
    setIds([...ids.slice(0, index + 1), id, ...ids.slice(index + 1)]);
    onChange([...values.slice(0, index + 1), '', ...values.slice(index + 1)]);
    focusRequest.current = id;
  };
  const remove = (index: number, { focusPrevious = false } = {}) => {
    if (values.length <= minItems) return;
    if (focusPrevious && index > 0) focusRequest.current = ids[index - 1];
    setIds(removeAt(ids, index));
    onChange(removeAt(values, index));
  };
  const move = (from: number, to: number) => {
    setIds(moveItem(ids, from, to));
    onChange(moveItem(values, from, to));
  };

  const d = t.editor.dnd;
  const item = d.items[itemName];
  const words = { item: item.one, items: item.other, Item: item.label };
  const describe = (id: string) => {
    const text = values[ids.indexOf(id)]?.trim();
    return text ? f(d.describeItem, { ...words, text: text.slice(0, 60) }) : f(d.describeEmpty, words);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <Label>{label}</Label>
        <Button variant="ghost" size="xs" onClick={() => add()}>
          <PlusIcon className="size-3 mr-1" /> {addLabel ?? d.add}
        </Button>
      </div>
      {ids.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-3 text-sm text-text-tertiary">
          {f(d.noItems, words)}
        </p>
      ) : (
        <SortableList ids={ids} onMove={move} describe={describe}>
          <div className="space-y-1">
            {ids.map((id, index) => (
              <TextRow
                key={id}
                id={id}
                value={values[index]}
                position={index + 1}
                words={words}
                placeholder={placeholder}
                canDrag={values.length > 1}
                canDelete={values.length > minItems}
                inputRef={el => {
                  if (el) inputs.current.set(id, el);
                  else inputs.current.delete(id);
                }}
                onChange={text => onChange(replaceAt(values, index, text))}
                onEnter={() => add(index)}
                onBackspaceEmpty={() => remove(index, { focusPrevious: true })}
                onDelete={() => remove(index)}
              />
            ))}
          </div>
        </SortableList>
      )}
      <Button variant="ghost" size="xs" onClick={() => add()} className="mt-2 text-muted-foreground">
        <PlusIcon className="size-3 mr-1" /> {f(d.addItem, words)}
      </Button>
    </div>
  );
}

function TextRow({
  id, value, position, words, placeholder, canDrag, canDelete, inputRef, onChange, onEnter, onBackspaceEmpty, onDelete,
}: {
  id: string;
  value: string;
  position: number;
  words: { item: string; items: string; Item: string };
  placeholder: string;
  canDrag: boolean;
  canDelete: boolean;
  inputRef: (el: HTMLTextAreaElement | null) => void;
  onChange: (text: string) => void;
  /** Enter: a new line right below. A line never contains a line break (PDF/DOCX stay one paragraph per bullet). */
  onEnter: () => void;
  /** Backspace in an empty line: remove it and go back to the previous one. */
  onBackspaceEmpty: () => void;
  onDelete: () => void;
}) {
  const { setNodeRef, style, isDragging, handleProps } = useSortableItem(id, { disabled: !canDrag });
  const { t, f } = useI18n();
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group/row flex items-start gap-1 ${isDragging ? 'opacity-60' : ''}`}
      data-testid="sortable-text-row"
    >
      {/* Bullet dot when idle; the drag handle takes its place on hover or focus (always on touch). */}
      <span className="relative mt-1 flex size-6 shrink-0 items-center justify-center pointer-coarse:mt-1.5 pointer-coarse:size-8">
        <span aria-hidden className="text-sm text-text-tertiary transition-opacity group-hover/row:opacity-0 group-focus-within/row:opacity-0 pointer-coarse:opacity-0">•</span>
        {canDrag && (
          <DragHandle
            handleProps={handleProps}
            label={f(t.editor.dnd.reorderItem, { ...words, n: position })}
            className="absolute inset-0 flex items-center justify-center p-0 opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:p-0 pointer-coarse:opacity-100"
          />
        )}
      </span>
      {/* Grows with its text; borderless until hovered or focused, so a long list reads like text. */}
      <Textarea
        ref={inputRef}
        rows={1}
        value={value}
        onChange={e => onChange(e.target.value.replace(/\s*[\r\n]+\s*/g, ' '))}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onEnter();
          } else if (e.key === 'Backspace' && value === '' && canDelete) {
            e.preventDefault();
            onBackspaceEmpty();
          }
        }}
        placeholder={placeholder}
        aria-label={f(t.editor.dnd.field, { ...words, n: position })}
        className="min-h-8 flex-1 resize-none border-transparent px-2 py-1 shadow-none hover:border-border focus-visible:border-edge-strong pointer-coarse:min-h-10 pointer-coarse:py-2 dark:bg-transparent"
      />
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={onDelete}
        className="mt-0.5 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:mt-0 pointer-coarse:size-10 pointer-coarse:opacity-100"
        disabled={!canDelete}
        aria-label={f(t.editor.dnd.deleteItem, { ...words, n: position })}
      >
        <Trash2Icon className="size-4" />
      </Button>
    </div>
  );
}
