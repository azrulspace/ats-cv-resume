'use client';

import { useEffect } from 'react';
import type { Locale } from '@/lib/i18n/config';

/**
 * Keeps <html lang> in step with the page language after client-side navigation and refresh
 * (the pre-paint script in the root layout only runs on a full page load).
 */
export default function HtmlLang({ locale }: { locale: Locale }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
