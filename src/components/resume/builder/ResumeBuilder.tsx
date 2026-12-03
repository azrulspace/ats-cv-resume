'use client';

import { useEffect } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { useAutosave } from '@/hooks/useAutosave';
import BuilderNav from './BuilderNav';
import SectionSidebar from './SectionSidebar';
import EditorPanel from './EditorPanel';
import ResumePreview from '@/components/resume/preview/ResumePreview';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import type { Resume, Profile } from '@/types/resume';

interface ResumeBuilderProps {
  initialResume: Resume;
  profile: Profile | null;
}

export default function ResumeBuilder({ initialResume, profile }: ResumeBuilderProps) {
  const { resume, activeSectionId, setResume, setActiveSectionId } = useResumeStore();

  useEffect(() => {
    setResume(initialResume);
    if (initialResume.sections.length > 0) {
      setActiveSectionId(initialResume.sections[0].id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialResume.id]);

  useAutosave(resume);

  if (!resume) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  const activeSection = activeSectionId
    ? resume.sections.find(s => s.id === activeSectionId) ?? resume.sections[0]
    : resume.sections[0];

  return (
    <>
      <BuilderNav resume={resume} profile={profile} />
      {/* Desktop 3-panel */}
      <div className="hidden md:flex flex-1 overflow-hidden">
        <SectionSidebar resume={resume} />
        <div className="flex-1 overflow-y-auto border-x border-border">
          <EditorPanel section={activeSection ?? null} resume={resume} />
        </div>
        <div className="w-[480px] overflow-y-auto bg-muted/30">
          <ResumePreview resume={resume} />
        </div>
      </div>
      {/* Mobile tabs */}
      <div className="flex md:hidden flex-1 overflow-hidden flex-col">
        <Tabs defaultValue="edit" className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="mx-4 mt-2 w-auto self-start">
            <TabsTrigger value="edit">Edit</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
          </TabsList>
          <TabsContent value="edit" className="flex flex-1 overflow-hidden">
            <SectionSidebar resume={resume} />
            <div className="flex-1 overflow-y-auto">
              <EditorPanel section={activeSection ?? null} resume={resume} />
            </div>
          </TabsContent>
          <TabsContent value="preview" className="flex-1 overflow-y-auto bg-muted/30">
            <ResumePreview resume={resume} />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
