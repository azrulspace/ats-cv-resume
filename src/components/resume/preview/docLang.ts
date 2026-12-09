'use client';

import { createContext, useContext } from 'react';
import type { ResumeLanguage } from '@/lib/i18n/document';

/** Language of the resume being rendered (preview, thumbnails, PDF): each document has its own. */
export const DocLangContext = createContext<ResumeLanguage>('en');
export const useDocLang = () => useContext(DocLangContext);
