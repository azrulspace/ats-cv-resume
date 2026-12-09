'use client';

import { useResumeStore } from '@/lib/store/resumeStore';
import { saveResumeSection } from '@/lib/supabase/resumeApi';
import { moveItem, pinFirst } from '@/lib/listOps';
import { isSectionFilled, sectionItemCount } from '@/lib/resumeHelpers';
import AddSectionSheet from './AddSectionSheet';
import { DragHandle, SortableList, useSortableItem } from '../dnd/SortableList';
import { CheckCircle2Icon, CircleIcon, EyeIcon, EyeOffIcon, LockIcon } from 'lucide-react';
import type { Resume, ResumeSection } from '@/types/resume';
import { cn } from '@/lib/utils';
import { useI18n } from '@/components/i18n/I18nProvider';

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
  const { t, f } = useI18n();

  const move = async (from: number, to: number) => {
    // Personal Information always stays first, whatever is dropped above it.
    const next = pinFirst(moveItem(resume.sections, from, to), isPinned).map((s, i) => ({ ...s, position: i }));
    if (next.every((s, i) => s.id === resume.sections[i].id)) return;
    reorderSections(next);
    setSaveStatus('saving');
    const results = await Promise.all(next.map(s => saveResumeSection(s.id, { position: s.position })));
    setSaveStatus(results.every(Boolean) ? 'saved' : 'error');
  };

  const describe = (id: string) => f(t.editor.sidebar.describe, { title: resume.sections.find(s => s.id === id)?.title ?? '' });

  return (
    <div className={cn('flex shrink-0 flex-col bg-background', className)}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {showHeading && (
          <div className="px-4 pb-2 pt-4 text-[11px] font-medium uppercase tracking-[0.08em] text-text-tertiary">{t.editor.sidebar.heading}</div>
        )}
        <SortableList ids={resume.sections.map(s => s.id)} onMove={move} describe={describe}>
          <nav aria-label={t.editor.sidebar.nav} className="flex flex-col gap-0.5 px-2 pb-2">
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
      </div>
      <div className="shrink-0 border-t border-border p-2 pb-3">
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
  const { t, f, plural } = useI18n();
  const sb = t.editor.sidebar;
  const locked = isPinned(section);
  const { setNodeRef, style, isDragging, handleProps } = useSortableItem(section.id, { disabled: locked });
  const filled = isSectionFilled(section);
  const count = sectionItemCount(section);

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid="section-item"
      className={cn(
        'group relative flex items-center gap-2 rounded-md py-1.5 pl-2 pr-1.5 text-[13px] transition-colors pointer-coarse:py-2',
        isActive ? 'bg-surface-subtle font-medium text-foreground' : 'text-muted-foreground hover:bg-surface-subtle/60 hover:text-foreground',
        isDragging && 'opacity-60 shadow',
      )}
    >
      {isActive && <span aria-hidden className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-foreground" />}

      {/* One 16 px slot for every row, so all names line up. */}
      <span className="relative flex size-4 shrink-0 items-center justify-center pointer-coarse:size-8">
        {locked ? (
          <LockIcon className="size-3.5 text-text-tertiary" aria-label={sb.locked} />
        ) : (
          <>
            {/* Idle: whether the section has content. Hover or focus: the drag handle. Touch: always the handle. */}
            <span
              aria-hidden
              className="transition-opacity group-hover:opacity-0 group-focus-within:opacity-0 pointer-coarse:opacity-0"
            >
              {filled
                ? <CheckCircle2Icon className="size-3.5 text-success" />
                : <CircleIcon className="size-3.5 text-text-tertiary" />}
            </span>
            <DragHandle
              handleProps={handleProps}
              label={f(sb.reorder, { title: section.title })}
              className="absolute inset-0 flex items-center justify-center p-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:p-0 pointer-coarse:opacity-100"
            />
          </>
        )}
      </span>
      <span className="sr-only">{filled ? sb.completed : sb.notFilled}</span>

      <button
        type="button"
        onClick={onSelect}
        aria-current={isActive ? 'true' : undefined}
        className="min-w-0 flex-1 truncate rounded-sm py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 pointer-coarse:py-1.5 pointer-coarse:text-sm"
      >
        {section.title}
      </button>

      {count !== null && count > 0 && (
        <span className="shrink-0 text-xs tabular-nums text-text-tertiary" aria-label={plural(count, sb.items)}>{count}</span>
      )}

      {!locked && (
        <button
          type="button"
          onClick={onToggleVisible}
          className={cn(
            // Touch screens have no hover, so the button is always shown there.
            'shrink-0 rounded-sm pointer-coarse:p-2 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
            !section.is_visible && 'pointer-fine:opacity-100',
          )}
          aria-label={f(section.is_visible ? sb.hideSection : sb.show, { title: section.title })}
          aria-pressed={!section.is_visible}
        >
          {section.is_visible
            ? <EyeIcon className="size-3.5 pointer-coarse:size-4 text-text-tertiary" />
            : <EyeOffIcon className="size-3.5 pointer-coarse:size-4 text-text-tertiary" />}
        </button>
      )}
    </div>
  );
}
