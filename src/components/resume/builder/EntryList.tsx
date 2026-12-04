'use client';

import type { ReactNode } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { saveEntryPositions } from '@/lib/supabase/resumeApi';
import { moveItem } from '@/lib/listOps';
import type { ResumeEntry, ResumeSection } from '@/types/resume';
import { SortableList } from '../dnd/SortableList';
import EntryCard from './EntryCard';

/** The sortable list of entries for one section. Every drop is saved immediately. */
export default function EntryList({
  section,
  entryLabel,
  children,
}: {
  section: ResumeSection;
  entryLabel: (entry: ResumeEntry) => string;
  children: (entry: ResumeEntry) => ReactNode;
}) {
  const { reorderEntries, setSaveStatus } = useResumeStore();
  const ids = section.entries.map(e => e.id);

  const move = async (from: number, to: number) => {
    const reordered = moveItem(section.entries, from, to).map((e, i) => ({ ...e, position: i }));
    reorderEntries(section.id, reordered);
    setSaveStatus('saving');
    const ok = await saveEntryPositions(reordered.map(e => ({ id: e.id, position: e.position })));
    setSaveStatus(ok ? 'saved' : 'error');
  };

  const describe = (id: string) => {
    const entry = section.entries.find(e => e.id === id);
    return `${section.title}: ${(entry && entryLabel(entry)) || 'untitled entry'}`;
  };

  return (
    <SortableList ids={ids} onMove={move} describe={describe}>
      {section.entries.map(entry => (
        <EntryCard
          key={entry.id}
          entry={entry}
          sectionId={section.id}
          label={entryLabel(entry)}
          canDrag={section.entries.length > 1}
        >
          {children(entry)}
        </EntryCard>
      ))}
    </SortableList>
  );
}
