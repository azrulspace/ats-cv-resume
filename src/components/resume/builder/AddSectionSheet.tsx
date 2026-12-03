'use client';

import { useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { addSection as addSectionApi } from '@/lib/supabase/resumeApi';
import { OPTIONAL_SECTIONS } from '@/types/resume';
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
        Add Section
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <SheetTitle>Add Section</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-2 p-4">
          {available.length === 0 ? (
            <p className="text-sm text-muted-foreground">All optional sections have been added.</p>
          ) : (
            available.map(section => (
              <div
                key={section.type}
                className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
              >
                <span className="text-sm font-medium">{section.title}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleAdd(section.type as SectionType, section.title)}
                >
                  Add
                </Button>
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
