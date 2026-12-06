'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi, deleteEntry as deleteEntryApi, saveEntryPositions } from '@/lib/supabase/resumeApi';
import { moveItem } from '@/lib/listOps';
import type { ResumeEntry, ResumeSection } from '@/types/resume';
import { SortableList } from '../dnd/SortableList';
import EntryCard from './EntryCard';
import { entryMeta as defaultMeta } from '@/lib/entryMeta';

/**
 * The sortable list of entries for one section, as an accordion: one card open at a time
 * (the only card is open by default), a new entry opens with its first field focused.
 * Every reorder is saved immediately.
 */
export default function EntryList({
  section,
  entryLabel,
  entryMeta,
  children,
}: {
  section: ResumeSection;
  entryLabel: (entry: ResumeEntry) => string;
  /** Second line of a card header, e.g. "Acme · Jakarta · May 2025 – Present · 4 bullets". */
  entryMeta?: (entry: ResumeEntry) => string;
  children: (entry: ResumeEntry) => ReactNode;
}) {
  const { reorderEntries, addEntry, removeEntry, setSaveStatus } = useResumeStore();
  const ids = section.entries.map(e => e.id);
  const [openId, setOpenId] = useState<string | null>(() => (section.entries.length === 1 ? section.entries[0].id : null));
  const known = useRef(new Set(ids));
  const focusId = useRef<string | null>(null);

  // A card that wasn't here before was just added: open it and focus its first field.
  const added = ids.find(id => !known.current.has(id));
  if (added && openId !== added) {
    setOpenId(added);
    focusId.current = added;
  }
  useEffect(() => {
    known.current = new Set(ids);
    if (!focusId.current) return;
    const card = document.querySelector<HTMLElement>(`[data-entry-id="${focusId.current}"]`);
    card?.querySelector<HTMLElement>('input, textarea, [role="combobox"]')?.focus();
    focusId.current = null;
  });

  const persist = async (reordered: ResumeEntry[]) => {
    reorderEntries(section.id, reordered);
    setSaveStatus('saving');
    const ok = await saveEntryPositions(reordered.map(e => ({ id: e.id, position: e.position })));
    setSaveStatus(ok ? 'saved' : 'error');
  };

  const move = (from: number, to: number) =>
    persist(moveItem(section.entries, from, to).map((e, i) => ({ ...e, position: i })));

  const duplicate = async (index: number) => {
    const source = section.entries[index];
    const copy = await addEntryApi(section.id, source.entry_type, structuredClone(source.content), section.entries.length);
    if (!copy) return setSaveStatus('error');
    addEntry(section.id, copy);
    // Place the copy right below its source.
    const reordered = [...section.entries.slice(0, index + 1), copy, ...section.entries.slice(index + 1)]
      .map((e, i) => ({ ...e, position: i }));
    await persist(reordered);
  };

  const remove = async (entry: ResumeEntry) => {
    removeEntry(section.id, entry.id);
    const ok = await deleteEntryApi(entry.id);
    if (!ok) setSaveStatus('error');
  };

  const describe = (id: string) => {
    const entry = section.entries.find(e => e.id === id);
    return `${section.title}: ${(entry && entryLabel(entry)) || 'untitled entry'}`;
  };

  return (
    <SortableList ids={ids} onMove={move} describe={describe}>
      <div className="space-y-3">
        {section.entries.map((entry, index) => (
          <EntryCard
            key={entry.id}
            entry={entry}
            label={entryLabel(entry)}
            meta={entryMeta ? entryMeta(entry) : defaultMeta(section.section_type, entry)}
            canDrag={section.entries.length > 1}
            expanded={openId === entry.id}
            onToggle={() => setOpenId(openId === entry.id ? null : entry.id)}
            onDuplicate={() => duplicate(index)}
            onMoveUp={index > 0 ? () => move(index, index - 1) : undefined}
            onMoveDown={index < section.entries.length - 1 ? () => move(index, index + 1) : undefined}
            onDelete={() => remove(entry)}
          >
            {children(entry)}
          </EntryCard>
        ))}
      </div>
    </SortableList>
  );
}
