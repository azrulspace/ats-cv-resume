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
import { ArrowLeftIcon, ChevronDownIcon, DownloadIcon, EyeIcon, FileTextIcon, GaugeIcon, PencilIcon, SlidersHorizontalIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import AtsScore from './AtsScore';
import type { Resume, PageSize } from '@/types/resume';
import type { ResumeFont } from '@/lib/fonts';
import { useI18n } from '@/components/i18n/I18nProvider';
import { docWords, RESUME_LANGUAGES, type ResumeLanguage } from '@/lib/i18n/document';
import { LOCALE_NAMES } from '@/lib/i18n/config';


interface BuilderNavProps {
  resume: Resume;
  /** Phone layout: icon buttons, same features. */
  compact?: boolean;
  /** Narrow desktop (768-1280 px): show or hide the preview column. */
  previewToggle?: { open: boolean; onToggle: () => void };
  /** v1.4.1: open or close the analysis report panel; `score` is the latest report's overall score. */
  analysisToggle?: { open: boolean; onToggle: () => void; score: number | null };
}

/**
 * Editor header. Left: back, inline-editable title, save status.
 * Right: ATS score, Document settings (font, paper), Export (the only primary action).
 * The theme switch is here too (an icon), so it can be changed without leaving the editor.
 * Leaving a resume that is still completely empty asks first, and discards it if confirmed.
 */
export default function BuilderNav({ resume, compact = false, previewToggle, analysisToggle }: BuilderNavProps) {
  const { updateResumeTitle, updatePageSize, updateResumeFont, updateResumeLanguage } = useResumeStore();
  const { t } = useI18n();
  const e = t.editor;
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
    const trimmed = title.trim() || docWords(resume.language).untitled;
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
        aria-label={e.backToDashboard}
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
          aria-label={e.resumeTitle}
        />
        <PencilIcon aria-hidden className="pointer-events-none absolute right-1.5 size-3.5 text-text-tertiary opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-0" />
      </div>

      <SaveStatus compact={compact} />

      <div className="ml-auto flex items-center gap-1.5 md:gap-2">
        <AtsScore resume={resume} compact={compact} />

        {analysisToggle && (
          <Button
            variant="ghost"
            size={compact ? 'icon' : 'sm'}
            onClick={analysisToggle.onToggle}
            aria-pressed={analysisToggle.open}
            aria-label={compact ? t.improve.panel.button : undefined}
            className={cn(!compact && 'gap-1.5')}
            data-testid="analysis-panel-toggle"
          >
            <GaugeIcon className="size-3.5" aria-hidden />
            {!compact && t.improve.panel.button}
            {!compact && analysisToggle.score !== null && <span className="rounded bg-muted px-1 text-xs tabular-nums">{analysisToggle.score}</span>}
          </Button>
        )}

        {previewToggle && (
          <Button
            variant="ghost"
            size="sm"
            onClick={previewToggle.onToggle}
            aria-pressed={previewToggle.open}
            aria-controls="resume-preview-panel"
            className="gap-1.5"
          >
            <EyeIcon className="size-3.5" /> {e.preview}
          </Button>
        )}

        <Popover>
          <PopoverTrigger
            render={compact
              ? <Button variant="ghost" size="icon" aria-label={e.documentSettings} />
              : <Button variant="ghost" size="sm" className="gap-1.5" />}
          >
            {compact ? <SlidersHorizontalIcon className="size-4" /> : <><FileTextIcon className="size-3.5" />{e.document}<ChevronDownIcon className="size-3.5 text-muted-foreground" /></>}
          </PopoverTrigger>
          <PopoverContent className="w-64 space-y-4">
            <div>
              <PopoverTitle>{e.document}</PopoverTitle>
              <p className="mt-0.5 text-xs text-text-tertiary">{e.documentHint}</p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="resume-font">{e.font}</Label>
              <FontSelect id="resume-font" value={resume.font} onChange={updateResumeFont} className="w-full" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="resume-page-size">{e.paperSize}</Label>
              <PageSizeSelect id="resume-page-size" value={resume.page_size} onChange={updatePageSize} className="w-full" letterLabel={e.usLetter} />
            </div>
            {/* Only on databases with the language column (v1.3.3). */}
            {resume.language && (
              <div className="grid gap-1.5">
                <Label htmlFor="resume-language">{e.resumeLanguage}</Label>
                <LanguageSelect id="resume-language" value={resume.language} onChange={updateResumeLanguage} className="w-full" />
                <p className="text-xs text-text-tertiary">{e.resumeLanguageHint}</p>
              </div>
            )}
          </PopoverContent>
        </Popover>

        <ThemeMenu />

        <DropdownMenu>
          {compact ? (
            <DropdownMenuTrigger render={<Button size="icon" aria-label={e.export} />}>
              <DownloadIcon className="size-4" />
            </DropdownMenuTrigger>
          ) : (
            <DropdownMenuTrigger render={<Button size="sm" className="gap-1.5" />}>
              <DownloadIcon className="size-3.5" />
              {e.export}
              <ChevronDownIcon className="size-3.5 opacity-70" />
            </DropdownMenuTrigger>
          )}
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => downloadPdf(resume)}>{e.downloadPdf}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => downloadDocx(resume)}>{e.downloadDocx}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={leaveOpen} onOpenChange={open => { if (!discarding) setLeaveOpen(open); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{e.leaveTitle}</DialogTitle>
            <DialogDescription>{e.leaveText}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaveOpen(false)} disabled={discarding}>{e.keepEditing}</Button>
            <Button variant="destructive" onClick={discardAndLeave} disabled={discarding}>
              {discarding ? e.leaving : e.discardAndLeave}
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
  const { t } = useI18n();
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
      {saveStatus === 'saving' && <span className={cn(compact && 'sr-only')}>{t.editor.saving}</span>}
      {saveStatus === 'saved' && !savedHidden && <span className={cn(compact && 'sr-only')}>{t.editor.saved}</span>}
      {saveStatus === 'error' && (
        <span role="alert" className="flex items-center gap-1 text-destructive">
          <span className={cn(compact && 'sr-only')}>{t.editor.notSaved}</span>
          <Button variant="link" size="xs" className="h-auto px-1 text-destructive underline" onClick={requestRetry}>
            {t.editor.retry}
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

function PageSizeSelect({ value, onChange, className, id, letterLabel }: {
  value: PageSize; onChange: (size: PageSize) => void; className?: string; id?: string; letterLabel: string;
}) {
  const PAGE_SIZE_OPTIONS: { value: PageSize; label: string }[] = [
    { value: 'A4', label: 'A4' },
    { value: 'US_LETTER', label: letterLabel },
  ];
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

function LanguageSelect({ value, onChange, className, id }: {
  value: ResumeLanguage; onChange: (language: ResumeLanguage) => void; className?: string; id?: string;
}) {
  const options = RESUME_LANGUAGES.map(l => ({ value: l, label: LOCALE_NAMES[l] }));
  return (
    <Select value={value} onValueChange={v => onChange(v as ResumeLanguage)} items={options}>
      <SelectTrigger id={id} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map(opt => (
          <SelectItem key={opt.value} value={opt.value} lang={opt.value}>{opt.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
