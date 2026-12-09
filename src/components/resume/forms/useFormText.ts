'use client';

import { useMemo } from 'react';
import { MONTHS } from '@/types/resume';
import { useI18n } from '@/components/i18n/I18nProvider';
import { EMPLOYMENT_TYPES, PROFICIENCY_LEVELS, valueLabel } from '@/lib/i18n/document';

/**
 * Text for the section forms. Month, employment type and level values stay English in the
 * resume data; the lists show them in the app language (`items` gives the Select its labels).
 */
export function useFormText() {
  const i18n = useI18n();
  const { t, locale } = i18n;
  const monthItems = useMemo(() => MONTHS.map((m, i) => ({ value: m, label: t.common.months[i] })), [t]);
  const employmentItems = useMemo(() => EMPLOYMENT_TYPES.map(v => ({ value: v, label: valueLabel(v, locale) })), [locale]);
  const levelItems = useMemo(() => PROFICIENCY_LEVELS.map(v => ({ value: v, label: valueLabel(v, locale) })), [locale]);
  return { ...i18n, fm: t.forms, monthItems, employmentItems, levelItems };
}
