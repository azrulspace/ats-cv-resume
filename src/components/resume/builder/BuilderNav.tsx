'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteResumeAction } from '@/app/(auth)/dashboard/actions';
import { isResumeEmpty } from '@/lib/resumeHelpers';
import ThemeMenu from '@/components/theme/ThemeMenu';
import { LinkButton } from '@/components/ui/link-button';
import { useResumeStore } from '@/lib/store/resumeStore';
import { updateResumeTitle as saveResumeTitle } from '@/lib/supabase/resumeApi';
import { downloadPdf } from '@/lib/export/pdfExport';
import { downloadDocx } from '@/lib/export/docxExport';
import { RESUME_FONT_OPTIONS } from '@/lib/fonts';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { ArrowLeftIcon, ChevronDownIcon, DownloadIcon, EyeIcon, FileTextIcon, PencilIcon, SlidersHorizontalIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import AtsScore from './AtsScore';
import type { Resume, PageSize } from '@/types/resume';
import type { ResumeFont } from '@/lib/fonts';

const PAGE_SIZE_OPTIONS: { value: PageSize; label: string }[] = [
  { value: 'A4', label: 'A4' },
  { value: 'US_LETTER', label: 'US Letter' },
];

interface BuilderNavProps {
  resume: Resume;
  /** Phone layout: icon buttons, same features. */
  compact?: boolean;
  /** Narrow desktop (768-1280 px): show or hide the preview column. */
  previewToggle?: { open: boolean; onToggle: () => void };
}

/**
 * Editor header. Left: back, inline-editable title, save status.
 * Right: ATS score, Document settings (font, paper), Export (the only primary action).
 * The theme switch is here too (an icon), so it can be changed without leaving the editor.
 * Leaving a resume that is still completely empty asks first, and discards it if confirmed.
 */
export default function BuilderNav({ resume, compact = false, previewToggle }: BuilderNavProps) {
  const { updateResumeTitle, updatePageSize, updateResumeFont } = useResumeStore();
  const [title, setTitle] = useState(resume.title);
  const [syncedTitle, setSyncedTitle] = useState(resume.title);
  const router = useRouter();
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  // Follow title changes made elsewhere (adjusting state during render, not in an effect).
  if (resume.title !== syncedTitle) {
    setSyncedTitle(resume.title);
    setTitle(resume.title);
  }

  const handleTitleBlur = async () => {
    const trimmed = title.trim() || 'Untitled Resume';
    setTitle(trimmed);
    if (trimmed !== resume.title) {
      updateResumeTitle(trimmed);
      await saveResumeTitle(resume.id, trimmed);
    }
  };

  const discardAndLeave = async () => {
    setDiscarding(true);
    await deleteResumeAction(resume.id);
    router.push('/dashboard');
  };

  return (
    <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-background px-2 md:px-4">
      <LinkButton
        href="/dashboard"
        variant="ghost"
        size={compact ? 'icon' : 'icon-sm'}
        aria-label="Back to dashboard"
        onClick={e => { if (isResumeEmpty(resume)) { e.preventDefault(); setLeaveOpen(true); } }}
      >
        <ArrowLeftIcon className="size-4" />
      </LinkButton>

      <div className="group relative flex min-w-0 flex-1 items-center md:max-w-md md:flex-none">
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          onBlur={handleTitleBlur}
          onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          className="w-full min-w-0 truncate rounded-md border border-transparent bg-transparent py-1 pl-1.5 pr-6 md:field-sizing-content md:min-w-24 text-base font-semibold text-foreground outline-none transition-colors hover:border-border focus:border-edge-strong md:text-[15px]"
          aria-label="Resume title"
        />
        <PencilIcon aria-hidden className="pointer-events-none absolute right-1.5 size-3.5 text-text-tertiary opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-0" />
      </div>

      <SaveStatus compact={compact} />

      <div className="ml-auto flex items-center gap-1.5 md:gap-2">
        <AtsScore resume={resume} compact={compact} />

        {previewToggle && (
          <Button
            variant="ghost"
            size="sm"
            onClick={previewToggle.onToggle}
            aria-pressed={previewToggle.open}
            aria-controls="resume-preview-panel"
            className="gap-1.5"
          >
            <EyeIcon className="size-3.5" /> Preview
          </Button>
        )}

        <Popover>
          <PopoverTrigger
            render={compact
              ? <Button variant="ghost" size="icon" aria-label="Document settings" />
              : <Button variant="ghost" size="sm" className="gap-1.5" />}
          >
            {compact ? <SlidersHorizontalIcon className="size-4" /> : <><FileTextIcon className="size-3.5" />Document<ChevronDownIcon className="size-3.5 text-muted-foreground" /></>}
          </PopoverTrigger>
          <PopoverContent className="w-64 space-y-4">
            <div>
              <PopoverTitle>Document</PopoverTitle>
              <p className="mt-0.5 text-xs text-text-tertiary">Applies to the preview, PDF and DOCX.</p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="resume-font">Font</Label>
              <FontSelect id="resume-font" value={resume.font} onChange={updateResumeFont} className="w-full" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="resume-page-size">Paper size</Label>
              <PageSizeSelect id="resume-page-size" value={resume.page_size} onChange={updatePageSize} className="w-full" />
            </div>
          </PopoverContent>
        </Popover>

        <ThemeMenu />

        <DropdownMenu>
          {compact ? (
            <DropdownMenuTrigger render={<Button size="icon" aria-label="Export" />}>
              <DownloadIcon className="size-4" />
            </DropdownMenuTrigger>
          ) : (
            <DropdownMenuTrigger render={<Button size="sm" className="gap-1.5" />}>
              <DownloadIcon className="size-3.5" />
              Export
              <ChevronDownIcon className="size-3.5 opacity-70" />
            </DropdownMenuTrigger>
          )}
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => downloadPdf(resume)}>Download PDF</DropdownMenuItem>
            <DropdownMenuItem onClick={() => downloadDocx(resume)}>Download DOCX</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={leaveOpen} onOpenChange={open => { if (!discarding) setLeaveOpen(open); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Leave this empty resume?</DialogTitle>
            <DialogDescription>
              Nothing has been filled in yet, so this resume won’t be kept. Add some details to keep it.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaveOpen(false)} disabled={discarding}>Keep editing</Button>
            <Button variant="destructive" onClick={discardAndLeave} disabled={discarding}>
              {discarding ? 'Leaving…' : 'Discard and leave'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** "Saving…" → "Saved" (fades after 2 s) → or "Not saved · Retry". Driven by the existing autosave state. */
function SaveStatus({ compact }: { compact: boolean }) {
  const { saveStatus, requestRetry } = useResumeStore();
  const [savedHidden, setSavedHidden] = useState(false);
  const [lastStatus, setLastStatus] = useState(saveStatus);
  if (saveStatus !== lastStatus) {
    setLastStatus(saveStatus);
    setSavedHidden(false);
  }
  useEffect(() => {
    if (saveStatus !== 'saved') return;
    const timer = setTimeout(() => setSavedHidden(true), 2000);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  return (
    <div className="flex min-w-0 shrink-0 items-center text-xs text-text-tertiary" aria-live="polite" data-testid="save-status">
      {saveStatus === 'saving' && <span className={cn(compact && 'sr-only')}>Saving…</span>}
      {saveStatus === 'saved' && !savedHidden && <span className={cn(compact && 'sr-only')}>Saved</span>}
      {saveStatus === 'error' && (
        <span role="alert" className="flex items-center gap-1 text-destructive">
          <span className={cn(compact && 'sr-only')}>Not saved</span>
          <Button variant="link" size="xs" className="h-auto px-1 text-destructive underline" onClick={requestRetry}>
            Retry
          </Button>
        </span>
      )}
    </div>
  );
}

function FontSelect({ value, onChange, className, id }: {
  value: ResumeFont; onChange: (font: ResumeFont) => void; className?: string; id?: string;
}) {
  return (
    // items: the trigger shows the label ("Calibri"), not the stored value ("calibri").
    <Select value={value} onValueChange={v => onChange(v as ResumeFont)} items={RESUME_FONT_OPTIONS}>
      <SelectTrigger id={id} className={className}>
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

function PageSizeSelect({ value, onChange, className, id }: {
  value: PageSize; onChange: (size: PageSize) => void; className?: string; id?: string;
}) {
  return (
    <Select value={value} onValueChange={v => onChange(v as PageSize)} items={PAGE_SIZE_OPTIONS}>
      <SelectTrigger id={id} className={className}>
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
