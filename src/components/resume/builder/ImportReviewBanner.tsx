'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { FileCheck2Icon, XIcon } from 'lucide-react';
import { localizedWarning, type ImportWarning } from '@/lib/import/limits';
import { useI18n } from '@/components/i18n/I18nProvider';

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
  const { t, plural } = useI18n();
  const b = t.importer.banner;
  if (!open) return null;

  const dismiss = () => {
    setOpen(false);
    router.replace(pathname, { scroll: false });
  };

  return (
    <section
      aria-label={b.region}
      data-testid="import-review"
      className="mx-2 md:mx-4 mt-2 md:mt-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm shrink-0"
    >
      <div className="flex items-start gap-3">
        <FileCheck2Icon className="size-5 text-primary shrink-0 mt-0.5" aria-hidden />
        <div className="flex-1 min-w-0">
          <p className="font-semibold">{b.title}</p>
          <p className="text-muted-foreground text-xs mt-0.5">
            {review.usedAi ? b.ai : b.basic}
            {review.usedOcr ? b.andOcr : ''}.
            {' '}{b.copied}
            {' '}{review.fileDeleted ? b.deleted : b.deleting}
          </p>
          {review.warnings.length > 0 && (
            <ul className="mt-2 max-h-24 md:max-h-none overflow-y-auto list-disc pl-5 space-y-0.5 text-xs">
              {review.warnings.map((w, i) => <li key={i}>{localizedWarning(t.importer.warnings, plural, w)}</li>)}
            </ul>
          )}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={dismiss} aria-label={b.dismiss}>
          <XIcon className="size-4" />
        </Button>
      </div>
    </section>
  );
}
