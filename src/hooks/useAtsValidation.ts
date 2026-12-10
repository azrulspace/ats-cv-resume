'use client';

import { useMemo } from 'react';
import type { Resume, ExperienceContent, PersonalInfoContent } from '@/types/resume';
import { useI18n } from '@/components/i18n/I18nProvider';
import { bulletTooLong } from '@/lib/writing/standards';

export interface AtsWarning {
  id: string;
  /** The section the check belongs to (matched by id, so renamed or translated headings still work). */
  sectionId: string | null;
  /** The section's heading as the user named it. */
  section: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export function useAtsValidation(resume: Resume | null): AtsWarning[] {
  const { t, f } = useI18n();
  const c = t.editor.ats.checks;
  return useMemo(() => {
    if (!resume) return [];
    const warnings: AtsWarning[] = [];
    const sectionOf = (type: string) => resume.sections.find(s => s.section_type === type);

    const piSection = sectionOf('personal_info');
    const pi = piSection?.entries[0]?.content as PersonalInfoContent | undefined;
    const piRef = { sectionId: piSection?.id ?? null, section: piSection?.title ?? '' };

    if (!pi?.full_name) {
      warnings.push({ id: 'no-name', ...piRef, severity: 'error', message: c.noName });
    }
    if (!pi?.email) {
      warnings.push({ id: 'no-email', ...piRef, severity: 'error', message: c.noEmail });
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pi.email)) {
      warnings.push({ id: 'invalid-email', ...piRef, severity: 'error', message: c.invalidEmail });
    }
    if (!pi?.phone) {
      warnings.push({ id: 'no-phone', ...piRef, severity: 'warning', message: c.noPhone });
    }

    const urlFields = [
      { key: 'linkedin_url', label: c.linkedinUrl },
      { key: 'portfolio_url', label: c.portfolioUrl },
      { key: 'github_url', label: c.githubUrl },
    ] as const;

    for (const { key, label } of urlFields) {
      const val = pi?.[key] as string | undefined;
      if (val && !/^https?:\/\/.+/.test(val)) {
        warnings.push({ id: `invalid-url-${key}`, ...piRef, severity: 'warning', message: f(c.invalidUrl, { label }) });
      }
    }

    const expSection = resume.sections.find(s => s.section_type === 'experience' && s.is_visible);
    if (expSection) {
      const ref = { sectionId: expSection.id, section: expSection.title };
      for (const entry of expSection.entries) {
        const exp = entry.content as ExperienceContent;
        if (!exp.job_title) warnings.push({ id: `exp-no-title-${entry.id}`, ...ref, severity: 'warning', message: c.expNoTitle });
        if (!exp.company) warnings.push({ id: `exp-no-company-${entry.id}`, ...ref, severity: 'warning', message: c.expNoCompany });
        if (!exp.start_year) warnings.push({ id: `exp-no-dates-${entry.id}`, ...ref, severity: 'warning', message: c.expNoDates });
        if (exp.bullets?.length === 0 || exp.bullets?.every(b => !b.trim())) {
          warnings.push({ id: `exp-no-bullets-${entry.id}`, ...ref, severity: 'info', message: c.expNoBullets });
        }
        if ((exp.bullets || []).some(bulletTooLong)) {
          warnings.push({ id: `exp-long-bullet-${entry.id}`, ...ref, severity: 'info', message: c.expLongBullet });
        }
      }
    }

    for (const section of resume.sections) {
      if (!section.is_visible) continue;
      if (['personal_info', 'summary', 'skills'].includes(section.section_type)) continue;
      if (section.entries.length === 0) {
        warnings.push({ id: `empty-section-${section.id}`, sectionId: section.id, section: section.title, severity: 'warning', message: f(c.emptySection, { title: section.title }) });
      }
    }

    return warnings;
  }, [resume, c, f]);
}
