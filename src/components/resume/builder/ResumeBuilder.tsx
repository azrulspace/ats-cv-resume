'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { useEffect, useRef, useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { useAutosave } from '@/hooks/useAutosave';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import ImportReviewBanner, { type ImportReview } from './ImportReviewBanner';
import BuilderNav from './BuilderNav';
import AnalysisPanel, { type BuilderAnalysis } from './AnalysisPanel';
import SectionSidebar from './SectionSidebar';
import EditorPanel from './EditorPanel';
import ResumePreview from '@/components/resume/preview/ResumePreview';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, EyeIcon, ListIcon, PencilIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Resume, ResumeSection } from '@/types/resume';

interface ResumeBuilderProps {
  initialResume: Resume;
  importReview?: ImportReview | null;
  /** Opens this section first (`?section=experience`, used by analysis report links). */
  initialSectionType?: string | null;
  /** v1.4.1: latest analysis report of this resume, for the report panel. */
  analysis?: BuilderAnalysis;
}

export default function ResumeBuilder({ initialResume, importReview, initialSectionType, analysis }: ResumeBuilderProps) {
  const { t } = useI18n();
  const { resume, activeSectionId, setResume, setActiveSectionId } = useResumeStore();
  // One layout at a time (finding F19): two mounted editors meant duplicate ids and inputs.
  const isDesktop = useMediaQuery('(min-width: 768px)');
  // Below 1280 px the preview is hidden behind a "Preview" toggle so the form keeps its width.
  const isWide = useMediaQuery('(min-width: 1280px)');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [analysisOpen, setAnalysisOpen] = useState(analysis?.openOnLoad ?? false);
  const showPreview = isWide || previewOpen;

  useEffect(() => {
    setResume(initialResume);
    if (initialResume.sections.length > 0) {
      const requested = initialSectionType ? initialResume.sections.find(s => s.section_type === initialSectionType) : undefined;
      setActiveSectionId((requested ?? initialResume.sections[0]).id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialResume.id]);

  useAutosave(resume);

  if (!resume || resume.id !== initialResume.id || isDesktop === null) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        {t.common.loading}
      </div>
    );
  }

  const activeSection = activeSectionId
    ? resume.sections.find(s => s.id === activeSectionId) ?? resume.sections[0]
    : resume.sections[0];

  return (
    <>
      <BuilderNav
        resume={resume}
        compact={!isDesktop}
        previewToggle={isDesktop && !isWide ? { open: previewOpen, onToggle: () => setPreviewOpen(v => !v) } : undefined}
        analysisToggle={analysis ? { open: analysisOpen, onToggle: () => setAnalysisOpen(v => !v), score: analysis.latest?.overallScore ?? null } : undefined}
      />
      {analysis && <AnalysisPanel resume={resume} analysis={analysis} open={analysisOpen} onOpenChange={setAnalysisOpen} />}
      {importReview && <ImportReviewBanner review={importReview} />}
      {isDesktop ? (
        // Desktop columns: sections ~15 % (192-256 px), editor takes the rest (~45 %), preview 40 %.
        <div className="flex flex-1 overflow-hidden">
          <SectionSidebar resume={resume} className="w-[15%] min-w-48 max-w-64 border-r border-border" />
          <div className={cn('min-w-0 flex-1 overflow-y-auto', showPreview && 'border-r border-border')}>
            <EditorPanel section={activeSection ?? null} resume={resume} />
          </div>
          {showPreview && (
            <div className="w-2/5 min-w-0 overflow-y-auto bg-preview-canvas" id="resume-preview-panel">
              <ResumePreview resume={resume} />
            </div>
          )}
        </div>
      ) : (
        <MobileBuilder resume={resume} activeSection={activeSection ?? null} />
      )}
    </>
  );
}

/**
 * Phone layout: one full-width view at a time (Edit or Preview), a section switcher at the top
 * of the editor, Previous/Next to fill the resume in order, and a bottom bar within thumb reach.
 */
function MobileBuilder({ resume, activeSection }: { resume: Resume; activeSection: ResumeSection | null }) {
  const { setActiveSectionId } = useResumeStore();
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const { t, f } = useI18n();
  const m = t.editor.mobile;
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  const index = activeSection ? resume.sections.findIndex(s => s.id === activeSection.id) : -1;
  const prev = index > 0 ? resume.sections[index - 1] : null;
  const next = index >= 0 && index < resume.sections.length - 1 ? resume.sections[index + 1] : null;

  const goTo = (section: ResumeSection) => {
    setActiveSectionId(section.id);
    editorRef.current?.scrollTo({ top: 0 });
  };
  const showEditor = () => {
    setSectionsOpen(false);
    setView('edit');
    editorRef.current?.scrollTo({ top: 0 });
  };

  return (
    // group/builder: the bottom bar hides while typing, so the keyboard leaves more room for the form.
    <div className="group/builder flex flex-1 flex-col overflow-hidden">
      {/* The editor stays mounted while the preview is shown, so its scroll position and focus survive. */}
      <div ref={editorRef} className={cn('flex-1 overflow-y-auto', view !== 'edit' && 'hidden')} data-testid="mobile-editor">
        <div className="sticky top-0 z-10 flex items-center gap-1 border-b border-border bg-background/95 px-2 py-1.5 backdrop-blur supports-backdrop-filter:bg-background/80">
          <Button
            variant="ghost"
            className="h-10 min-w-0 flex-1 justify-start gap-2 px-2"
            onClick={() => setSectionsOpen(true)}
            aria-label={f(m.changeSection, { title: activeSection?.title ?? m.none })}
          >
            <ListIcon className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium">{activeSection?.title ?? m.sections}</span>
            {index >= 0 && (
              <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
                {index + 1}/{resume.sections.length}
              </span>
            )}
            <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon-lg" disabled={!prev} onClick={() => prev && goTo(prev)} aria-label={m.previous}>
            <ChevronLeftIcon />
          </Button>
          <Button variant="ghost" size="icon-lg" disabled={!next} onClick={() => next && goTo(next)} aria-label={m.next}>
            <ChevronRightIcon />
          </Button>
        </div>

        <EditorPanel section={activeSection} resume={resume} />

        <div className="mx-auto flex max-w-2xl gap-2 px-4 pb-6">
          {prev && (
            <Button variant="outline" className="h-11 min-w-0 flex-1" onClick={() => goTo(prev)}>
              <ChevronLeftIcon className="shrink-0" />
              <span className="truncate">{prev.title}</span>
            </Button>
          )}
          {next ? (
            <Button className="h-11 min-w-0 flex-1" onClick={() => goTo(next)}>
              <span className="truncate">{f(m.nextLabel, { title: next.title })}</span>
              <ChevronRightIcon className="shrink-0" />
            </Button>
          ) : (
            <Button className="h-11 min-w-0 flex-1" onClick={() => setView('preview')}>
              <EyeIcon className="shrink-0" />
              <span className="truncate">{m.previewResume}</span>
            </Button>
          )}
        </div>
      </div>

      {view === 'preview' && (
        <div className="flex-1 overflow-hidden bg-preview-canvas">
          <ResumePreview resume={resume} />
        </div>
      )}

      <nav
        aria-label={m.views}
        className="grid shrink-0 grid-cols-3 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] group-has-[input:focus,textarea:focus]/builder:hidden"
      >
        <BottomBarButton label={m.sections} active={sectionsOpen} onClick={() => setSectionsOpen(true)} icon={<ListIcon />} />
        <BottomBarButton label={m.edit} active={view === 'edit' && !sectionsOpen} onClick={showEditor} icon={<PencilIcon />} />
        <BottomBarButton label={m.preview} active={view === 'preview' && !sectionsOpen} onClick={() => setView('preview')} icon={<EyeIcon />} />
      </nav>

      <Sheet open={sectionsOpen} onOpenChange={setSectionsOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] gap-0 rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
          <SheetHeader className="pb-0">
            <SheetTitle>{m.sections}</SheetTitle>
            <p className="text-xs text-muted-foreground">{m.sheetHint}</p>
          </SheetHeader>
          <SectionSidebar resume={resume} className="min-h-0 flex-1 w-full pt-2" showHeading={false} onSelected={showEditor} />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function BottomBarButton({ label, active, onClick, icon }: { label: string; active: boolean; onClick: () => void; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors [&_svg]:size-5',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      {icon}
      {label}
    </button>
  );
}
