'use client';

import { useState } from 'react';
import { useAtsValidation } from '@/hooks/useAtsValidation';
import { calculateCompletion } from '@/lib/resumeHelpers';
import { Progress } from '@/components/ui/progress';
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ResumeSection, Resume } from '@/types/resume';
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

export default function EditorPanel({ section, resume }: EditorPanelProps) {
  const [showWarnings, setShowWarnings] = useState(false);
  const warnings = useAtsValidation(resume);
  const score = calculateCompletion(resume);

  const errors = warnings.filter(w => w.severity === 'error');
  const warningItems = warnings.filter(w => w.severity === 'warning');
  const infoItems = warnings.filter(w => w.severity === 'info');

  const scoreColor =
    score >= 80 ? 'text-green-600 dark:text-green-400' :
    score >= 50 ? 'text-amber-600 dark:text-amber-400' :
    'text-red-500 dark:text-red-400';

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

  return (
    // @container: form rows switch to two columns by the editor's own width (phone, desktop column).
    <div className="@container p-4 md:p-6 max-w-2xl mx-auto">
      {/* Score + ATS warnings */}
      <div className="mb-4 md:mb-6 rounded-xl border border-border bg-muted/40 p-3 md:p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-foreground">Resume Score</span>
          <span className={cn('text-sm font-bold tabular-nums', scoreColor)}>{score}%</span>
        </div>
        <Progress value={score} className="mb-2" />
        {warnings.length > 0 ? (
          <>
            <button
              onClick={() => setShowWarnings(v => !v)}
              className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground hover:text-foreground transition-colors w-full"
            >
              {showWarnings ? <ChevronUpIcon className="size-3 shrink-0" /> : <ChevronDownIcon className="size-3 shrink-0" />}
              <span className="flex items-center gap-1.5">
                {errors.length > 0 && (
                  <span className="text-red-500 font-medium">{errors.length} error{errors.length > 1 ? 's' : ''}</span>
                )}
                {warningItems.length > 0 && (
                  <span className="text-amber-600 font-medium">{warningItems.length} warning{warningItems.length > 1 ? 's' : ''}</span>
                )}
                {infoItems.length > 0 && (
                  <span className="text-blue-500 font-medium">{infoItems.length} tip{infoItems.length > 1 ? 's' : ''}</span>
                )}
              </span>
            </button>
            {showWarnings && (
              <div className="mt-2 space-y-1 max-h-40 overflow-y-auto border-t border-border pt-2">
                {warnings.map(w => (
                  <div key={w.id} className="flex items-start gap-2 text-xs">
                    <span className={cn(
                      'shrink-0 mt-0.5',
                      w.severity === 'error' ? 'text-red-500' :
                      w.severity === 'warning' ? 'text-amber-600' : 'text-blue-500'
                    )}>
                      {w.severity === 'error' ? '✕' : w.severity === 'warning' ? '⚠' : 'ℹ'}
                    </span>
                    <span className="text-muted-foreground leading-relaxed">{w.message}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-green-600 dark:text-green-400 mt-1 font-medium">All ATS checks passed!</p>
        )}
      </div>

      {section ? (
        <>
          <h2 className="text-lg font-semibold mb-4 md:mb-6">{section.title}</h2>
          {renderForm()}
        </>
      ) : (
        <div className="py-16 text-center text-muted-foreground text-sm">
          Select a section to start editing.
        </div>
      )}
    </div>
  );
}
