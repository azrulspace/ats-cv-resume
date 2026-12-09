'use client';

import { useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addSection as addSectionApi } from '@/lib/supabase/resumeApi';
import { OPTIONAL_SECTIONS } from '@/types/resume';
import { useI18n } from '@/components/i18n/I18nProvider';
import { sectionTitle } from '@/lib/i18n/document';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { PlusIcon } from 'lucide-react';
import type { Resume, SectionType } from '@/types/resume';

interface AddSectionSheetProps {
  resume: Resume;
}

export default function AddSectionSheet({ resume: resumeProp }: AddSectionSheetProps) {
  const [open, setOpen] = useState(false);
  const { resume, addSection, setActiveSectionId } = useResumeStore();
  const currentResume = resume ?? resumeProp;
  const { t } = useI18n();
  // New sections are named in the resume's language, not the app's.
  const lang = currentResume.language ?? 'en';

  const existingTypes = new Set(currentResume.sections.map(s => s.section_type));
  const available = OPTIONAL_SECTIONS.filter(s => !existingTypes.has(s.type as SectionType));

  const handleAdd = async (type: SectionType, title: string) => {
    const position = currentResume.sections.length;
    const newSection = await addSectionApi(currentResume.id, type, title, position);
    if (newSection) {
      addSection(newSection);
      setActiveSectionId(newSection.id);
      setOpen(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="outline" size="sm" className="w-full" />}>
        <PlusIcon className="size-4 mr-1" />
        {t.editor.sidebar.addSection}
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <SheetTitle>{t.editor.addSheet.title}</SheetTitle>
          <p className="text-sm text-muted-foreground">{t.editor.addSheet.description}</p>
        </SheetHeader>
        <div className="flex flex-col gap-2 p-4">
          {available.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.editor.addSheet.allAdded}</p>
          ) : (
            available.map(section => (
              <div
                key={section.type}
                className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
              >
                <span className="text-sm font-medium">{sectionTitle(section.type, lang)}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleAdd(section.type as SectionType, sectionTitle(section.type, lang))}
                >
                  {t.editor.addSheet.add}
                </Button>
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
