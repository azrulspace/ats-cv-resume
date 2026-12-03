export type ResumeFont =
  | 'calibri'
  | 'arial'
  | 'helvetica'
  | 'georgia'
  | 'times_new_roman';

export interface ResumeFontOption {
  value: ResumeFont;
  label: string;
  description: string;
  /** CSS font-family stack applied to the preview container */
  cssStack: string;
  style: 'sans-serif' | 'serif';
  atsRating: 'excellent' | 'good';
  popularFor: string;
  /** Size hint for body text in pt */
  recommendedBodySize: number;
  /** Mapped font name for @react-pdf/renderer (built-in PDF fonts only) */
  pdfFont: 'Helvetica' | 'Times-Roman';
}

export const RESUME_FONT_OPTIONS: ResumeFontOption[] = [
  {
    value: 'calibri',
    label: 'Calibri',
    description: 'Modern, clean sans-serif. The most popular font for corporate resumes.',
    // On Windows/Office it's Calibri; Carlito is the open-source metric-identical substitute
    cssStack: "'Calibri', 'Carlito', Arial, sans-serif",
    style: 'sans-serif',
    atsRating: 'excellent',
    popularFor: 'Most popular resume font',
    recommendedBodySize: 11,
    pdfFont: 'Helvetica',
  },
  {
    value: 'arial',
    label: 'Arial',
    description: 'Universal, widely supported sans-serif. Clean and professional.',
    cssStack: "Arial, 'Helvetica Neue', Helvetica, sans-serif",
    style: 'sans-serif',
    atsRating: 'excellent',
    popularFor: 'Universal compatibility',
    recommendedBodySize: 11,
    pdfFont: 'Helvetica',
  },
  {
    value: 'helvetica',
    label: 'Helvetica',
    description: 'Refined sans-serif preferred by designers. Renders as Arial on Windows.',
    cssStack: "Helvetica, 'Helvetica Neue', Arial, sans-serif",
    style: 'sans-serif',
    atsRating: 'excellent',
    popularFor: 'Clean minimalist style',
    recommendedBodySize: 11,
    pdfFont: 'Helvetica',
  },
  {
    value: 'georgia',
    label: 'Georgia',
    description: 'Elegant serif. Well-suited for academic, legal, and finance resumes.',
    cssStack: "Georgia, 'Times New Roman', Times, serif",
    style: 'serif',
    atsRating: 'good',
    popularFor: 'Academic and legal fields',
    recommendedBodySize: 11,
    pdfFont: 'Times-Roman',
  },
  {
    value: 'times_new_roman',
    label: 'Times New Roman',
    description: 'Traditional serif. Standard for academic CVs and conservative industries.',
    cssStack: "'Times New Roman', Times, Georgia, serif",
    style: 'serif',
    atsRating: 'good',
    popularFor: 'Traditional academic CVs',
    recommendedBodySize: 12,
    pdfFont: 'Times-Roman',
  },
];

export const DEFAULT_RESUME_FONT: ResumeFont = 'calibri';

export function getResumeFontOption(font: ResumeFont): ResumeFontOption {
  return RESUME_FONT_OPTIONS.find(f => f.value === font) ?? RESUME_FONT_OPTIONS[0];
}

export function getResumeFontCSS(font: ResumeFont): string {
  return getResumeFontOption(font).cssStack;
}

export function getResumePdfFont(font: ResumeFont): 'Helvetica' | 'Times-Roman' {
  return getResumeFontOption(font).pdfFont;
}
