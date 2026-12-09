'use client';

import { useState, type ReactNode } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addEntry as addEntryApi, deleteEntry as deleteEntryApi, saveEntryPositions } from '@/lib/supabase/resumeApi';
import { moveItem } from '@/lib/listOps';
import type { ResumeEntry, ResumeSection } from '@/types/resume';
import { SortableList } from '../dnd/SortableList';
import EntryCard from './EntryCard';
import { entryMeta as defaultMeta, type MetaWords } from '@/lib/entryMeta';
import { useI18n } from '@/components/i18n/I18nProvider';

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
  const { t, f, plural, locale } = useI18n();
  const words: MetaWords = {
    lang: locale,
    bullets: n => plural(n, t.editor.entries.bullets),
    degreeIn: (degree, field) => f(t.editor.entries.degreeIn, { degree, field }),
  };
  const ids = section.entries.map(e => e.id);
  const [openId, setOpenId] = useState<string | null>(() => (section.entries.length === 1 ? section.entries[0].id : null));
  // Entry ids seen so far: an id that wasn't there before was just added, so open it and focus it.
  const [known, setKnown] = useState(ids);
  const [focusId, setFocusId] = useState<string | null>(null);
  if (ids.join() !== known.join()) {
    const added = ids.find(id => !known.includes(id));
    setKnown(ids);
    if (added) {
      setOpenId(added);
      setFocusId(added);
    }
  }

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
    return f(t.editor.entries.describe, { section: section.title, label: (entry && entryLabel(entry)) || t.editor.entries.untitledEntry });
  };

  return (
    <SortableList ids={ids} onMove={move} describe={describe}>
      <div className="space-y-3">
        {section.entries.map((entry, index) => (
          <EntryCard
            key={entry.id}
            entry={entry}
            label={entryLabel(entry)}
            meta={entryMeta ? entryMeta(entry) : defaultMeta(section.section_type, entry, words)}
            canDrag={section.entries.length > 1}
            expanded={openId === entry.id}
            autoFocus={focusId === entry.id}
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
