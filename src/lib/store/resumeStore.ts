import { create } from 'zustand';
import { isDefaultSectionTitle, sectionTitle, type ResumeLanguage } from '@/lib/i18n/document';
import type { Resume, ResumeSection, ResumeEntry, EntryContent, PageSize } from '@/types/resume';
import type { ResumeFont } from '@/lib/fonts';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface ResumeStore {
  resume: Resume | null;
  saveStatus: SaveStatus;
  /** Bumped by "Retry" to save again right away. */
  retryNonce: number;
  activeSectionId: string | null;
  /** Pages in the live preview (null until it has rendered); sent with an analysis started from the builder. */
  previewPages: number | null;

  setResume: (resume: Resume) => void;
  setPreviewPages: (pages: number) => void;
  updateResumeTitle: (title: string) => void;
  updatePageSize: (size: PageSize) => void;
  updateResumeFont: (font: ResumeFont) => void;
  /** Changes the document language; sections that still have their default heading get the new language's heading. */
  updateResumeLanguage: (language: ResumeLanguage) => void;
  setSaveStatus: (status: SaveStatus) => void;
  requestRetry: () => void;
  setActiveSectionId: (id: string | null) => void;

  updateSection: (sectionId: string, updates: Partial<ResumeSection>) => void;
  reorderSections: (sections: ResumeSection[]) => void;
  addSection: (section: ResumeSection) => void;
  removeSection: (sectionId: string) => void;

  addEntry: (sectionId: string, entry: ResumeEntry) => void;
  updateEntry: (sectionId: string, entryId: string, content: EntryContent) => void;
  removeEntry: (sectionId: string, entryId: string) => void;
  reorderEntries: (sectionId: string, entries: ResumeEntry[]) => void;
  updatePersonalInfo: (sectionId: string, content: EntryContent) => void;
  updateSummary: (sectionId: string, content: EntryContent) => void;
}

export const useResumeStore = create<ResumeStore>((set) => ({
  resume: null,
  saveStatus: 'idle',
  retryNonce: 0,
  activeSectionId: null,
  previewPages: null,

  setResume: (resume) => set({ resume, previewPages: null }),
  setPreviewPages: (previewPages) => set({ previewPages }),

  updateResumeTitle: (title) =>
    set((state) => ({
      resume: state.resume ? { ...state.resume, title } : null,
    })),

  updatePageSize: (page_size) =>
    set((state) => ({
      resume: state.resume ? { ...state.resume, page_size } : null,
    })),

  updateResumeFont: (font) =>
    set((state) => ({
      resume: state.resume ? { ...state.resume, font } : null,
    })),

  updateResumeLanguage: (language) =>
    set((state) => ({
      resume: state.resume ? {
        ...state.resume,
        language,
        sections: state.resume.sections.map(s => (isDefaultSectionTitle(s.section_type, s.title) ? { ...s, title: sectionTitle(s.section_type, language) } : s)),
      } : null,
    })),

  setSaveStatus: (saveStatus) => set({ saveStatus }),

  requestRetry: () => set((state) => ({ retryNonce: state.retryNonce + 1 })),

  setActiveSectionId: (activeSectionId) => set({ activeSectionId }),

  updateSection: (sectionId, updates) =>
    set((state) => ({
      resume: state.resume
        ? {
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId ? { ...s, ...updates } : s
            ),
          }
        : null,
    })),

  reorderSections: (sections) =>
    set((state) => ({
      resume: state.resume ? { ...state.resume, sections } : null,
    })),

  addSection: (section) =>
    set((state) => ({
      resume: state.resume
        ? { ...state.resume, sections: [...state.resume.sections, section] }
        : null,
    })),

  removeSection: (sectionId) =>
    set((state) => ({
      resume: state.resume
        ? {
            ...state.resume,
            sections: state.resume.sections.filter((s) => s.id !== sectionId),
          }
        : null,
    })),

  addEntry: (sectionId, entry) =>
    set((state) => ({
      resume: state.resume
        ? {
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId ? { ...s, entries: [...s.entries, entry] } : s
            ),
          }
        : null,
    })),

  updateEntry: (sectionId, entryId, content) =>
    set((state) => ({
      resume: state.resume
        ? {
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId
                ? {
                    ...s,
                    entries: s.entries.map((e) =>
                      e.id === entryId ? { ...e, content } : e
                    ),
                  }
                : s
            ),
          }
        : null,
    })),

  removeEntry: (sectionId, entryId) =>
    set((state) => ({
      resume: state.resume
        ? {
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId
                ? { ...s, entries: s.entries.filter((e) => e.id !== entryId) }
                : s
            ),
          }
        : null,
    })),

  reorderEntries: (sectionId, entries) =>
    set((state) => ({
      resume: state.resume
        ? {
            ...state.resume,
            sections: state.resume.sections.map((s) =>
              s.id === sectionId ? { ...s, entries } : s
            ),
          }
        : null,
    })),

  updatePersonalInfo: (sectionId, content) =>
    set((state) => ({
      resume: state.resume
        ? {
            ...state.resume,
            sections: state.resume.sections.map((s) => {
              if (s.id === sectionId) {
                const existing = s.entries[0];
                if (existing) {
                  return { ...s, entries: [{ ...existing, content }] };
                }
              }
              return s;
            }),
          }
        : null,
    })),

  updateSummary: (sectionId, content) =>
    set((state) => ({
      resume: state.resume
        ? {
            ...state.resume,
            sections: state.resume.sections.map((s) => {
              if (s.id === sectionId) {
                const existing = s.entries[0];
                if (existing) {
                  return { ...s, entries: [{ ...existing, content }] };
                }
              }
              return s;
            }),
          }
        : null,
    })),
}));
