'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { FileCheck2Icon, XIcon } from 'lucide-react';
import { warningText, type ImportWarning } from '@/lib/import/limits';

export interface ImportReview {
  warnings: (ImportWarning | string)[];
  usedAi: boolean;
  usedOcr: boolean;
  fileDeleted: boolean;
}

/** Shown once after an import: what to check, and confirmation that the original file is gone. */
export default function ImportReviewBanner({ review }: { review: ImportReview }) {
  const [open, setOpen] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  if (!open) return null;

  const dismiss = () => {
    setOpen(false);
    router.replace(pathname, { scroll: false });
  };

  return (
    <section
      aria-label="Imported resume review"
      data-testid="import-review"
      className="mx-2 md:mx-4 mt-2 md:mt-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm shrink-0"
    >
      <div className="flex items-start gap-3">
        <FileCheck2Icon className="size-5 text-primary shrink-0 mt-0.5" aria-hidden />
        <div className="flex-1 min-w-0">
          <p className="font-semibold">Your resume was imported. Please review every section.</p>
          <p className="text-muted-foreground text-xs mt-0.5">
            {review.usedAi ? 'Read with AI' : 'Read with basic reading'}
            {review.usedOcr ? ' and OCR (scanned file)' : ''}.
            {' '}We only copied what’s in your file. Empty fields weren’t found.
            {review.fileDeleted ? ' Your original file has been deleted.' : ' Your original file will be deleted within 1 hour.'}
          </p>
          {review.warnings.length > 0 && (
            <ul className="mt-2 max-h-24 md:max-h-none overflow-y-auto list-disc pl-5 space-y-0.5 text-xs">
              {review.warnings.map((w, i) => <li key={i}>{warningText(w)}</li>)}
            </ul>
          )}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={dismiss} aria-label="Dismiss import review">
          <XIcon className="size-4" />
        </Button>
      </div>
    </section>
  );
}
