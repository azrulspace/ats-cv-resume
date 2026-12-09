'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FilePlus2Icon, FileUpIcon, Loader2Icon } from 'lucide-react';
import ImportResume from './ImportResume';
import { useI18n } from '@/components/i18n/I18nProvider';
import { RESUME_LANGUAGES, type ResumeLanguage } from '@/lib/i18n/document';
import { LOCALE_NAMES } from '@/lib/i18n/config';

/** The two ways to create a resume: from scratch or by importing a PDF/DOCX. */
export default function NewResumeDialog({
  open, onOpenChange, onCreateFromScratch, creating, initialMode = 'choose',
}: {
  /** "import" opens straight on the import step (e.g. from an analysis report). */
  initialMode?: 'choose' | 'import';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateFromScratch: (language: ResumeLanguage) => void;
  creating: boolean;
}) {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<'choose' | 'import'>(initialMode);
  // The resume's own language (headings, dates). Starts as the app language; the user can change it.
  const [language, setLanguage] = useState<ResumeLanguage>(locale);
  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setMode('choose');
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === 'import' ? t.dashboard.importTitle : t.dashboard.createTitle}</DialogTitle>
          <DialogDescription>{mode === 'import' ? t.dashboard.importText : t.dashboard.createText}</DialogDescription>
        </DialogHeader>

        {mode === 'choose' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onCreateFromScratch(language)}
              disabled={creating}
              className="rounded-xl border border-border p-4 text-left hover:border-primary/50 hover:bg-muted/40 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {creating ? <Loader2Icon className="size-6 animate-spin text-primary mb-2" aria-hidden /> : <FilePlus2Icon className="size-6 text-primary mb-2" aria-hidden />}
              <span className="block text-sm font-semibold">{t.dashboard.fromScratch}</span>
              <span className="block text-xs text-muted-foreground mt-1">{t.dashboard.fromScratchHint}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('import')}
              disabled={creating}
              className="rounded-xl border border-border p-4 text-left hover:border-primary/50 hover:bg-muted/40 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <FileUpIcon className="size-6 text-primary mb-2" aria-hidden />
              <span className="block text-sm font-semibold">{t.dashboard.importExisting}</span>
              <span className="block text-xs text-muted-foreground mt-1">{t.dashboard.importExistingHint}</span>
            </button>
            <fieldset className="sm:col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <legend className="sr-only">{t.dashboard.resumeLanguage}</legend>
              <span aria-hidden className="font-medium">{t.dashboard.resumeLanguage}:</span>
              {RESUME_LANGUAGES.map(l => (
                <label key={l} className="inline-flex cursor-pointer items-center gap-1.5">
                  <input type="radio" name="resume-language" value={l} checked={language === l} onChange={() => setLanguage(l)} className="accent-foreground" />
                  <span lang={l}>{LOCALE_NAMES[l]}</span>
                </label>
              ))}
              <span className="w-full text-xs text-muted-foreground">{t.dashboard.resumeLanguageHint}</span>
            </fieldset>
          </div>
        ) : (
          <ImportResume onCancel={() => setMode('choose')} language={language} />
        )}
      </DialogContent>
    </Dialog>
  );
}
