'use client';

import { useState } from 'react';
import { useAtsValidation } from '@/hooks/useAtsValidation';
import { SECTION_DESCRIPTIONS } from '@/lib/resumeHelpers';
import { SUMMARY_GUIDE, EXPERIENCE_GUIDE } from '@/lib/guidance';
import { ChevronDownIcon, TriangleAlertIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ResumeSection, Resume } from '@/types/resume';
import SectionHeader from './SectionHeader';
import WritingTipsSheet from '../guidance/WritingTipsSheet';
import PersonalInfoForm from '../forms/PersonalInfoForm';
import SummaryForm from '../forms/SummaryForm';
import ExperienceForm from '../forms/ExperienceForm';
import EducationForm from '../forms/EducationForm';
import ProjectsForm from '../forms/ProjectsForm';
import SkillsForm from '../forms/SkillsForm';
import CertificationsForm from '../forms/CertificationsForm';
import AwardsForm from '../forms/AwardsForm';
import VolunteerForm from '../forms/VolunteerForm';
import LeadershipForm from '../forms/LeadershipForm';
import PublicationsForm from '../forms/PublicationsForm';
import LanguagesForm from '../forms/LanguagesForm';
import ReferencesForm from '../forms/ReferencesForm';
import CustomForm from '../forms/CustomForm';

interface EditorPanelProps {
  section: ResumeSection | null;
  resume: Resume;
}

const GUIDES = { summary: SUMMARY_GUIDE, experience: EXPERIENCE_GUIDE } as const;

export default function EditorPanel({ section, resume }: EditorPanelProps) {
  const warnings = useAtsValidation(resume);

  const renderForm = () => {
    if (!section) return null;
    switch (section.section_type) {
      case 'personal_info': return <PersonalInfoForm section={section} />;
      case 'summary': return <SummaryForm section={section} />;
      case 'experience': return <ExperienceForm section={section} />;
      case 'education': return <EducationForm section={section} />;
      case 'projects': return <ProjectsForm section={section} />;
      case 'skills': return <SkillsForm section={section} />;
      case 'certifications': return <CertificationsForm section={section} />;
      case 'awards': return <AwardsForm section={section} />;
      case 'volunteer': return <VolunteerForm section={section} />;
      case 'leadership': return <LeadershipForm section={section} />;
      case 'publications': return <PublicationsForm section={section} />;
      case 'languages': return <LanguagesForm section={section} />;
      case 'references': return <ReferencesForm section={section} />;
      case 'custom': return <CustomForm section={section} />;
      default: return null;
    }
  };

  if (!section) {
    return <div className="py-16 text-center text-sm text-muted-foreground">Select a section to start editing.</div>;
  }

  const guide = GUIDES[section.section_type as keyof typeof GUIDES];
  // The score lives in the header pill; here only this section's problems, and only if there are any.
  const issues = warnings.filter(w => w.section === section.title && w.severity !== 'info');

  return (
    // @container: form rows switch to two columns by the editor's own width (phone, desktop column).
    <div className="@container mx-auto max-w-2xl p-4 md:px-8 md:py-6">
      <SectionHeader
        title={section.title}
        description={SECTION_DESCRIPTIONS[section.section_type]}
        action={guide ? <WritingTipsSheet guide={guide} /> : undefined}
      />
      {issues.length > 0 && <SectionIssues messages={issues.map(i => ({ id: i.id, text: i.message }))} />}
      {renderForm()}
    </div>
  );
}

function SectionIssues({ messages }: { messages: { id: string; text: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-6 rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-sm" role="status">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 text-left text-warning focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm"
      >
        <TriangleAlertIcon className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 font-medium">{messages.length} {messages.length === 1 ? 'issue' : 'issues'} in this section</span>
        <span className="text-xs underline-offset-2 hover:underline">{open ? 'Hide' : 'Details'}</span>
        <ChevronDownIcon className={cn('size-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <ul className="mt-2 list-disc space-y-0.5 pl-9 text-muted-foreground">
          {messages.map(m => <li key={m.id}>{m.text}</li>)}
        </ul>
      )}
    </div>
  );
}
