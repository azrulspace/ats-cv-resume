'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FilePlus2Icon, FileUpIcon, Loader2Icon } from 'lucide-react';
import ImportResume from './ImportResume';

/** The two ways to create a resume: from scratch or by importing a PDF/DOCX. */
export default function NewResumeDialog({
  open, onOpenChange, onCreateFromScratch, creating,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateFromScratch: () => void;
  creating: boolean;
}) {
  const [mode, setMode] = useState<'choose' | 'import'>('choose');
  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setMode('choose');
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === 'import' ? 'Import existing resume' : 'Create a new resume'}</DialogTitle>
          <DialogDescription>
            {mode === 'import'
              ? 'We’ll read your file and fill in the editor. You can review and change everything afterwards.'
              : 'Start with an empty resume, or import the one you already have.'}
          </DialogDescription>
        </DialogHeader>

        {mode === 'choose' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onCreateFromScratch}
              disabled={creating}
              className="rounded-xl border border-border p-4 text-left hover:border-primary/50 hover:bg-muted/40 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {creating ? <Loader2Icon className="size-6 animate-spin text-primary mb-2" aria-hidden /> : <FilePlus2Icon className="size-6 text-primary mb-2" aria-hidden />}
              <span className="block text-sm font-semibold">Start from scratch</span>
              <span className="block text-xs text-muted-foreground mt-1">An empty resume with the standard sections.</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('import')}
              disabled={creating}
              className="rounded-xl border border-border p-4 text-left hover:border-primary/50 hover:bg-muted/40 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <FileUpIcon className="size-6 text-primary mb-2" aria-hidden />
              <span className="block text-sm font-semibold">Import existing resume</span>
              <span className="block text-xs text-muted-foreground mt-1">Upload a PDF or Word (.docx) file.</span>
            </button>
          </div>
        ) : (
          <ImportResume onCancel={() => setMode('choose')} />
        )}
      </DialogContent>
    </Dialog>
  );
}
