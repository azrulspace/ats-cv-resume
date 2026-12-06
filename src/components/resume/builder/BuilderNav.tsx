'use client';

import { LinkButton } from '@/components/ui/link-button';
import { useState, useEffect } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { updateResumeTitle as saveResumeTitle } from '@/lib/supabase/resumeApi';
import { downloadPdf } from '@/lib/export/pdfExport';
import { downloadDocx } from '@/lib/export/docxExport';
import { RESUME_FONT_OPTIONS } from '@/lib/fonts';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { ArrowLeftIcon, CheckIcon, Loader2Icon, AlertCircleIcon, DownloadIcon, SlidersHorizontalIcon } from 'lucide-react';
import { calculateCompletion } from '@/lib/resumeHelpers';
import { cn } from '@/lib/utils';
import type { Resume, PageSize } from '@/types/resume';
import type { ResumeFont } from '@/lib/fonts';
import ThemeToggle from '@/components/theme/ThemeToggle';

const PAGE_SIZE_OPTIONS: { value: PageSize; label: string }[] = [
  { value: 'A4', label: 'A4' },
  { value: 'US_LETTER', label: 'US Letter' },
];

interface BuilderNavProps {
  resume: Resume;
  /** Phone layout: font and page size move into a sheet, Export becomes an icon. */
  compact?: boolean;
}

export default function BuilderNav({ resume, compact = false }: BuilderNavProps) {
  const { saveStatus, updateResumeTitle, updatePageSize, updateResumeFont, requestRetry } = useResumeStore();
  const [title, setTitle] = useState(resume.title);
  const [syncedTitle, setSyncedTitle] = useState(resume.title);
  const [savedHidden, setSavedHidden] = useState(false);
  const [lastStatus, setLastStatus] = useState(saveStatus);

  // Follow title changes made elsewhere (adjusting state during render, not in an effect).
  if (resume.title !== syncedTitle) {
    setSyncedTitle(resume.title);
    setTitle(resume.title);
  }
  // Each new save status shows the badge again.
  if (saveStatus !== lastStatus) {
    setLastStatus(saveStatus);
    setSavedHidden(false);
  }
  const showSaved = saveStatus === 'saved' && !savedHidden;

  // Hide "Saved" after 2 seconds.
  useEffect(() => {
    if (saveStatus !== 'saved') return;
    const timer = setTimeout(() => setSavedHidden(true), 2000);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  const handleTitleBlur = async () => {
    const trimmed = title.trim() || 'Untitled Resume';
    setTitle(trimmed);
    if (trimmed !== resume.title) {
      updateResumeTitle(trimmed);
      await saveResumeTitle(resume.id, trimmed);
    }
  };

  const handleExportPdf = async () => {
    await downloadPdf(resume);
  };

  const handleExportDocx = async () => {
    await downloadDocx(resume);
  };

  const atsScore = calculateCompletion(resume);
  const atsColor =
    atsScore >= 80 ? 'bg-success/10 text-success' :
    atsScore >= 50 ? 'bg-warning/10 text-warning' :
    'bg-destructive/10 text-destructive';

  return (
    <div className="flex items-center gap-1 md:gap-2 px-2 md:px-4 h-12 border-b border-border bg-background shrink-0">
      <LinkButton href="/dashboard" variant="ghost" size="icon-sm" aria-label="Back to dashboard">
        <ArrowLeftIcon className="size-4" />
      </LinkButton>

      <input
        type="text"
        value={title}
        onChange={e => setTitle(e.target.value)}
        onBlur={handleTitleBlur}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        className="flex-1 min-w-0 max-w-xs bg-transparent text-base md:text-sm font-medium text-foreground outline-none border-b border-transparent hover:border-border focus:border-ring transition-colors px-1 py-0.5"
        aria-label="Resume title"
      />

      <div
        className={cn('flex items-center justify-center gap-1 text-xs text-muted-foreground', compact ? 'shrink-0 min-w-5' : 'flex-1')}
        aria-live="polite"
        data-testid="save-status"
      >
        {saveStatus === 'saving' && (
          <>
            <Loader2Icon className="size-3 animate-spin" />
            <span className={cn(compact && 'sr-only')}>Saving...</span>
          </>
        )}
        {showSaved && (
          <>
            <CheckIcon className="size-3 text-success" />
            <span className={cn('text-success', compact && 'sr-only')}>Saved</span>
          </>
        )}
        {saveStatus === 'error' && (
          <span role="alert" className="flex items-center gap-1">
            <AlertCircleIcon className="size-3 text-destructive" aria-hidden />
            <span className={cn('text-destructive', compact && 'sr-only')}>Not saved</span>
            <Button variant="link" size="xs" className="h-auto px-1 text-destructive underline" onClick={requestRetry}>
              Retry
            </Button>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 md:gap-2">
        {compact ? (
          <Sheet>
            <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Font and page size" />}>
              <SlidersHorizontalIcon className="size-4" />
            </SheetTrigger>
            <SheetContent side="bottom" className="pb-[max(1rem,env(safe-area-inset-bottom))]">
              <SheetHeader>
                <SheetTitle>Document settings</SheetTitle>
                <SheetDescription>Font and page size apply to the preview, PDF and DOCX.</SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="resume-font">Font</Label>
                  <FontSelect id="resume-font" value={resume.font} onChange={updateResumeFont} className="w-full" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="resume-page-size">Page size</Label>
                  <PageSizeSelect id="resume-page-size" value={resume.page_size} onChange={updatePageSize} className="w-full" />
                </div>
                <div className="grid gap-1.5 border-t border-border pt-4">
                  <span className="text-sm font-medium">App theme</span>
                  <ThemeToggle showLabels label="App theme" className="w-fit" />
                  <p className="text-xs text-muted-foreground">The resume stays a white page in every theme.</p>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        ) : (
          <>
            <FontSelect value={resume.font} onChange={updateResumeFont} className="w-32" size="sm" />
            <PageSizeSelect value={resume.page_size} onChange={updatePageSize} className="w-24" size="sm" />
            <ThemeToggle className="hidden lg:inline-flex" />
          </>
        )}

        <span className={cn('hidden md:inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums', atsColor)}>
          ATS {atsScore}%
        </span>

        <DropdownMenu>
          {compact ? (
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Export" />}>
              <DownloadIcon className="size-4" />
            </DropdownMenuTrigger>
          ) : (
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
              <DownloadIcon className="size-3.5 mr-1" />
              Export
            </DropdownMenuTrigger>
          )}
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleExportPdf}>Download PDF</DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportDocx}>Download DOCX</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function FontSelect({ value, onChange, className, size, id }: {
  value: ResumeFont; onChange: (font: ResumeFont) => void; className?: string; size?: 'sm' | 'default'; id?: string;
}) {
  return (
    // items: the trigger shows the label ("Calibri"), not the stored value ("calibri").
    <Select value={value} onValueChange={v => onChange(v as ResumeFont)} items={RESUME_FONT_OPTIONS}>
      <SelectTrigger id={id} size={size} className={className} aria-label={id ? undefined : 'Font'}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {RESUME_FONT_OPTIONS.map(opt => (
          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function PageSizeSelect({ value, onChange, className, size, id }: {
  value: PageSize; onChange: (size: PageSize) => void; className?: string; size?: 'sm' | 'default'; id?: string;
}) {
  return (
    <Select value={value} onValueChange={v => onChange(v as PageSize)} items={PAGE_SIZE_OPTIONS}>
      <SelectTrigger id={id} size={size} className={className} aria-label={id ? undefined : 'Page size'}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PAGE_SIZE_OPTIONS.map(opt => (
          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
