'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { saveResumeSection } from '@/lib/supabase/resumeApi';
import { moveItem, pinFirst } from '@/lib/listOps';
import AddSectionSheet from './AddSectionSheet';
import { DragHandle, SortableList, useSortableItem } from '../dnd/SortableList';
import { EyeIcon, EyeOffIcon, LockIcon } from 'lucide-react';
import type { Resume, ResumeSection } from '@/types/resume';
import { cn } from '@/lib/utils';

const isPinned = (s: ResumeSection) => s.section_type === 'personal_info';

/**
 * The list of sections: select, reorder, show/hide, add.
 * Desktop: the left column. Phone: the content of the "Sections" sheet (`onSelected` closes it).
 */
export default function SectionSidebar({
  resume,
  className = 'w-56 border-r border-border',
  showHeading = true,
  onSelected,
}: {
  resume: Resume;
  className?: string;
  /** False when the container already has a "Sections" title (the phone sheet). */
  showHeading?: boolean;
  onSelected?: () => void;
}) {
  const { activeSectionId, setActiveSectionId, reorderSections, updateSection, setSaveStatus } = useResumeStore();

  const move = async (from: number, to: number) => {
    // Personal Information always stays first, whatever is dropped above it.
    const next = pinFirst(moveItem(resume.sections, from, to), isPinned).map((s, i) => ({ ...s, position: i }));
    if (next.every((s, i) => s.id === resume.sections[i].id)) return;
    reorderSections(next);
    setSaveStatus('saving');
    const results = await Promise.all(next.map(s => saveResumeSection(s.id, { position: s.position })));
    setSaveStatus(results.every(Boolean) ? 'saved' : 'error');
  };

  const describe = (id: string) => `section ${resume.sections.find(s => s.id === id)?.title ?? ''}`;

  return (
    <div className={cn('shrink-0 flex flex-col bg-background overflow-y-auto', className)}>
      {showHeading && <div className="p-3 font-medium text-xs text-muted-foreground uppercase tracking-wide">Sections</div>}
      <SortableList ids={resume.sections.map(s => s.id)} onMove={move} describe={describe}>
        <nav aria-label="Resume sections" className="flex flex-col px-2 gap-0.5">
          {resume.sections.map(section => (
            <SortableSectionItem
              key={section.id}
              section={section}
              isActive={activeSectionId === section.id}
              onSelect={() => { setActiveSectionId(section.id); onSelected?.(); }}
              onToggleVisible={() => updateSection(section.id, { is_visible: !section.is_visible })}
            />
          ))}
        </nav>
      </SortableList>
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
  const locked = isPinned(section);
  const { setNodeRef, style, isDragging, handleProps } = useSortableItem(section.id, { disabled: locked });

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid="section-item"
      className={cn(
        'group flex items-center gap-1 rounded-md px-1.5 py-1 text-sm transition-colors pointer-coarse:py-1.5',
        isActive ? 'bg-accent text-accent-foreground' : 'hover:bg-muted text-foreground',
        isDragging && 'opacity-60 shadow',
      )}
    >
      {locked ? (
        <span className="shrink-0 p-0.5 pointer-coarse:p-2 text-muted-foreground" title="Always first" aria-hidden="true">
          <LockIcon className="size-3.5" />
        </span>
      ) : (
        <DragHandle handleProps={handleProps} label={`Reorder section ${section.title}`} />
      )}
      <button
        type="button"
        onClick={onSelect}
        aria-current={isActive ? 'true' : undefined}
        className="flex-1 truncate text-left text-xs py-0.5 pointer-coarse:py-2 pointer-coarse:text-sm rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {section.title}
      </button>
      {!locked && (
        <button
          type="button"
          onClick={onToggleVisible}
          className={cn(
            // Touch screens have no hover, so the button is always shown there.
            'shrink-0 rounded-sm pointer-coarse:p-2 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            !section.is_visible && 'pointer-fine:opacity-100',
          )}
          aria-label={section.is_visible ? `Hide ${section.title} from the resume` : `Show ${section.title} on the resume`}
          aria-pressed={!section.is_visible}
        >
          {section.is_visible
            ? <EyeIcon className="size-3.5 pointer-coarse:size-4 text-muted-foreground" />
            : <EyeOffIcon className="size-3.5 pointer-coarse:size-4 text-muted-foreground" />}
        </button>
      )}
    </div>
  );
}
