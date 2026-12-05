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
import { ArrowLeftIcon, CheckIcon, Loader2Icon, AlertCircleIcon, DownloadIcon } from 'lucide-react';
import { calculateCompletion } from '@/lib/resumeHelpers';
import { cn } from '@/lib/utils';
import type { Resume, Profile } from '@/types/resume';
import type { ResumeFont } from '@/lib/fonts';

interface BuilderNavProps {
  resume: Resume;
  profile: Profile | null;
}

export default function BuilderNav({ resume }: BuilderNavProps) {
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
    atsScore >= 80 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
    atsScore >= 50 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
    'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400';

  return (
    <div className="flex items-center gap-2 px-4 h-12 border-b border-border bg-background shrink-0">
      <LinkButton href="/dashboard" variant="ghost" size="icon-sm" aria-label="Back to dashboard">
        <ArrowLeftIcon className="size-4" />
      </LinkButton>

      <input
        type="text"
        value={title}
        onChange={e => setTitle(e.target.value)}
        onBlur={handleTitleBlur}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        className="flex-1 min-w-0 max-w-xs bg-transparent text-sm font-medium text-foreground outline-none border-b border-transparent hover:border-border focus:border-ring transition-colors px-1 py-0.5"
        aria-label="Resume title"
      />

      <div className="flex-1 flex items-center justify-center gap-1 text-xs text-muted-foreground" aria-live="polite" data-testid="save-status">
        {saveStatus === 'saving' && (
          <>
            <Loader2Icon className="size-3 animate-spin" />
            <span>Saving...</span>
          </>
        )}
        {showSaved && (
          <>
            <CheckIcon className="size-3 text-green-500" />
            <span className="text-green-600">Saved</span>
          </>
        )}
        {saveStatus === 'error' && (
          <span role="alert" className="flex items-center gap-1">
            <AlertCircleIcon className="size-3 text-destructive" aria-hidden />
            <span className="text-destructive">Not saved</span>
            <Button variant="link" size="xs" className="h-auto px-1 text-destructive underline" onClick={requestRetry}>
              Retry
            </Button>
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Select value={resume.font} onValueChange={v => updateResumeFont(v as ResumeFont)}>
          <SelectTrigger size="sm" className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RESUME_FONT_OPTIONS.map(opt => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={resume.page_size} onValueChange={v => updatePageSize(v as 'A4' | 'US_LETTER')}>
          <SelectTrigger size="sm" className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="A4">A4</SelectItem>
            <SelectItem value="US_LETTER">US Letter</SelectItem>
          </SelectContent>
        </Select>

        <span className={cn('hidden sm:inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums', atsColor)}>
          ATS {atsScore}%
        </span>

        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
            <DownloadIcon className="size-3.5 mr-1" />
            Export
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleExportPdf}>Download PDF</DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportDocx}>Download DOCX</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
