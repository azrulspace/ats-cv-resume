'use client';

import React from 'react';
import { Document, Page, Text, View, StyleSheet, Link, Font } from '@react-pdf/renderer';
import { pdf } from '@react-pdf/renderer';
import type {
  Resume,
  ResumeSection,
  ResumeEntry,
  SectionType,
  SummaryContent,
  ExperienceContent,
  EducationContent,
  ProjectContent,
  SkillsContent,
  CertificationContent,
  AwardContent,
  VolunteerContent,
  LeadershipContent,
  PublicationContent,
  LanguageContent,
  ReferenceContent,
  CustomEntryContent,
} from '@/types/resume';
import { getResumePdfFont } from '@/lib/fonts';
import { getPersonalInfo, getVisibleSections, formatDateRange as formatRange } from '@/lib/resumeHelpers';
import { DocLangContext, useDocLang } from '@/components/resume/preview/docLang';
import { degreeLine, displayMonth, docWords, valueLabel } from '@/lib/i18n/document';
import { DOC, contactLines } from './documentLayout';

// Never split words with hyphens ("develop-ment"): wrap whole words, as the preview does.
Font.registerHyphenationCallback(word => [word]);

type PdfFont = 'Helvetica' | 'Times-Roman';

function getFontBold(base: PdfFont): string {
  return base === 'Helvetica' ? 'Helvetica-Bold' : 'Times-Bold';
}
function getFontItalic(base: PdfFont): string {
  return base === 'Helvetica' ? 'Helvetica-Oblique' : 'Times-Italic';
}

function makeStyles(fontFamily: PdfFont) {
  const bold = getFontBold(fontFamily);
  const italic = getFontItalic(fontFamily);

  const lh = (size: number, factor: number) => ({ fontSize: size, lineHeight: factor });
  return StyleSheet.create({
    page: {
      paddingTop: DOC.margin,
      paddingBottom: DOC.margin,
      paddingHorizontal: DOC.margin,
      fontFamily: fontFamily,
      ...lh(DOC.body.size, DOC.body.lineHeight),
      color: '#000000',
    },
    name: {
      ...lh(DOC.name.size, DOC.name.lineHeight),
      fontFamily: bold,
      textAlign: 'center',
      marginBottom: DOC.name.gapAfter,
    },
    jobTitle: {
      ...lh(DOC.title.size, DOC.title.lineHeight),
      textAlign: 'center',
      color: '#555555',
      marginBottom: DOC.title.gapAfter,
    },
    contact: {
      ...lh(DOC.contact.size, DOC.contact.lineHeight),
      textAlign: 'center',
      color: '#444444',
      marginBottom: DOC.contact.gapAfter,
    },
    hr: {
      borderTopWidth: DOC.rule.width,
      borderTopColor: '#000000',
      marginBottom: DOC.rule.gapAfter,
    },
    sectionWrapper: {
      marginBottom: DOC.section.gapAfter,
    },
    sectionHeading: {
      ...lh(DOC.heading.size, DOC.body.lineHeight),
      fontFamily: bold,
      textTransform: 'uppercase',
      letterSpacing: DOC.heading.letterSpacing,
      borderBottomWidth: DOC.heading.ruleWidth,
      borderBottomColor: '#000000',
      paddingBottom: DOC.heading.paddingBottom,
      marginBottom: DOC.heading.gapAfter,
    },
    entryWrapper: {
      marginTop: DOC.entry.gapBefore,
    },
    firstEntry: {
      marginTop: 0,
    },
    entryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    entryTitle: {
      ...lh(DOC.entryTitle.size, DOC.entryTitle.lineHeight),
      fontFamily: bold,
      flex: 1,
      paddingRight: 8,
    },
    entryDate: {
      ...lh(DOC.date.size, DOC.entryTitle.lineHeight),
      color: '#444444',
      flexShrink: 0,
    },
    entrySubtitle: {
      ...lh(DOC.subtitle.size, DOC.subtitle.lineHeight),
      fontFamily: italic,
      color: '#555555',
      marginTop: DOC.subtitle.gapBefore,
      marginBottom: DOC.subtitle.gapAfter,
    },
    bodyText: {
      ...lh(DOC.body.size, DOC.body.lineHeight),
      marginBottom: DOC.body.gapAfter,
    },
    bulletRow: {
      flexDirection: 'row',
      marginBottom: DOC.bullet.gapAfter,
      paddingLeft: DOC.bullet.indent,
    },
    bulletDot: {
      width: DOC.bullet.markerWidth,
      ...lh(DOC.body.size, DOC.body.lineHeight),
    },
    bulletText: {
      flex: 1,
      ...lh(DOC.body.size, DOC.body.lineHeight),
    },
    skillRow: {
      ...lh(DOC.body.size, DOC.body.lineHeight),
      marginBottom: DOC.body.gapAfter,
    },
    langRow: {
      ...lh(DOC.body.size, DOC.body.lineHeight),
      marginBottom: DOC.body.gapAfter,
    },
    link: {
      ...lh(DOC.link.size, DOC.body.lineHeight),
      color: '#1a56db',
    },
  });
}

type Styles = ReturnType<typeof makeStyles>;

function PdfBullet({ text, styles }: { text: string; styles: Styles }) {
  // One bullet never splits across pages; wrapped lines align with the text, not the marker.
  return (
    <View style={styles.bulletRow} wrap={false}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

/**
 * One entry with page-break rules:
 * - the section heading (first entry only), the entry header and its first bullet stay together;
 * - the last two bullets stay together, so a single bullet never starts a page on its own;
 * - any other bullet can start a new page, but is never split.
 */
function PdfEntry({ styles, isFirst, heading, head, bullets = [], tail }: {
  styles: Styles; isFirst: boolean; heading?: React.ReactNode; head: React.ReactNode; bullets?: string[]; tail?: React.ReactNode;
}) {
  const items = bullets.filter(Boolean);
  const [firstBullet, ...rest] = items;
  const lastTwo = rest.length >= 2 ? rest.slice(-2) : [];
  const middle = rest.length >= 2 ? rest.slice(0, -2) : rest;
  return (
    <View style={isFirst ? [styles.entryWrapper, styles.firstEntry] : styles.entryWrapper}>
      <View wrap={false}>
        {heading}
        {head}
        {firstBullet ? <PdfBullet text={firstBullet} styles={styles} /> : null}
      </View>
      {middle.map((b, i) => <PdfBullet key={i} text={b} styles={styles} />)}
      {lastTwo.length > 0 ? (
        <View wrap={false}>
          {lastTwo.map((b, i) => <PdfBullet key={i} text={b} styles={styles} />)}
        </View>
      ) : null}
      {tail}
    </View>
  );
}

function PdfEntryHeader({ left, right, styles }: { left: string; right?: string; styles: Styles }) {
  return (
    <View style={styles.entryRow}>
      <Text style={styles.entryTitle}>{left}</Text>
      {right ? <Text style={styles.entryDate}>{right}</Text> : null}
    </View>
  );
}

/** Lines that keep the heading with their first line (summary, skills, languages). */
function PdfLineSection({ title, lines, styles }: { title: string; lines: React.ReactNode[]; styles: Styles }) {
  const [first, ...rest] = lines;
  return (
    <View style={styles.sectionWrapper}>
      <View wrap={false}>
        <Text style={styles.sectionHeading}>{title}</Text>
        {first}
      </View>
      {rest.map((line, i) => <View key={i} wrap={false}>{line}</View>)}
    </View>
  );
}

function PdfSectionRenderer({ section, styles }: { section: ResumeSection; styles: Styles }) {
  const type = section.section_type;
  const lang = useDocLang();
  const bold = getFontBold(styles.page.fontFamily as PdfFont);

  if (type === 'summary') {
    const content = section.entries[0]?.content as SummaryContent | undefined;
    if (!content?.summary) return null;
    return <PdfLineSection title={section.title} styles={styles} lines={[<Text key="s" style={styles.bodyText}>{content.summary}</Text>]} />;
  }

  if (type === 'skills') {
    const content = section.entries[0]?.content as SkillsContent | undefined;
    const categories = (content?.categories || []).slice().sort((a, b) => a.position - b.position);
    if (categories.length === 0) return null;
    return (
      <PdfLineSection title={section.title} styles={styles} lines={categories.map(cat => (
        <Text key={cat.id} style={styles.skillRow}>
          <Text style={{ fontFamily: bold }}>{cat.name}: </Text>
          {cat.skills.join(', ')}
        </Text>
      ))} />
    );
  }

  if (type === 'languages') {
    if (section.entries.length === 0) return null;
    return (
      <PdfLineSection title={section.title} styles={styles} lines={section.entries.map(entry => {
        const c = entry.content as LanguageContent;
        return (
          <Text key={entry.id} style={styles.langRow}>
            <Text style={{ fontFamily: bold }}>{c.language}</Text>
            {c.proficiency ? `: ${valueLabel(c.proficiency, lang)}` : ''}
          </Text>
        );
      })} />
    );
  }

  if (section.entries.length === 0) return null;

  const heading = <Text style={styles.sectionHeading}>{section.title}</Text>;
  return (
    <View style={styles.sectionWrapper}>
      {section.entries.map((entry, i) => (
        <PdfEntryRenderer
          key={entry.id}
          entry={entry}
          sectionType={type}
          styles={styles}
          isFirst={i === 0}
          heading={i === 0 ? heading : undefined}
        />
      ))}
    </View>
  );
}

function PdfEntryRenderer({
  entry,
  sectionType,
  styles,
  isFirst,
  heading,
}: {
  entry: ResumeEntry;
  sectionType: SectionType;
  styles: Styles;
  isFirst: boolean;
  heading?: React.ReactNode;
}) {
  const base = { styles, isFirst, heading };
  const lang = useDocLang();
  const w = docWords(lang);
  const formatDateRange = (sm: string, sy: string, em: string, ey: string, cur: boolean) => formatRange(sm, sy, em, ey, cur, lang);
  const month = (m: string) => displayMonth(m, lang);
  switch (sectionType) {
    case 'experience': {
      const c = entry.content as ExperienceContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const titleParts = [c.job_title, valueLabel(c.employment_type, lang)].filter(Boolean).join(', ');
      const subParts = [c.company, c.location].filter(Boolean).join(' | ');
      return (
        <PdfEntry {...base} bullets={c.bullets} head={<>
          <PdfEntryHeader left={titleParts || w.ph.untitled} right={dateStr} styles={styles} />
          {subParts ? <Text style={styles.entrySubtitle}>{subParts}</Text> : null}
        </>} />
      );
    }

    case 'education': {
      const c = entry.content as EducationContent;
      const degreeStr = degreeLine(c.degree, c.field, lang);
      const dateStr = formatDateRange('', c.start_year, '', c.end_year, false);
      const subParts = [c.institution, c.location].filter(Boolean).join(', ');
      return (
        <PdfEntry {...base} bullets={c.achievements} head={<>
          <PdfEntryHeader left={degreeStr || w.ph.degree} right={dateStr} styles={styles} />
          {subParts ? <Text style={styles.entrySubtitle}>{subParts}</Text> : null}
          {c.gpa ? <Text style={styles.bodyText}>GPA: {c.gpa}</Text> : null}
        </>} tail={c.details ? <Text style={styles.bodyText}>{c.details}</Text> : null} />
      );
    }

    case 'projects': {
      const c = entry.content as ProjectContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const headerLeft = [c.name, c.role].filter(Boolean).join(' | ');
      const subParts = [c.client].filter(Boolean).join(' | ');
      return (
        <PdfEntry {...base} bullets={c.contributions} head={<>
          <PdfEntryHeader left={headerLeft || w.ph.project} right={dateStr} styles={styles} />
          {subParts ? <Text style={styles.entrySubtitle}>{subParts}</Text> : null}
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
        </>} tail={<>
          {c.technologies && c.technologies.length > 0 ? (
            <Text style={styles.bodyText}>{w.technologies}: {c.technologies.join(', ')}</Text>
          ) : null}
          {c.url ? <Link src={c.url} style={styles.link}>{c.url}</Link> : null}
        </>} />
      );
    }

    case 'certifications': {
      const c = entry.content as CertificationContent;
      const issueDate = [month(c.issue_month), c.issue_year].filter(Boolean).join(' ');
      const expiryDate = [month(c.expiry_month), c.expiry_year].filter(Boolean).join(' ');
      const dateStr = expiryDate ? `${issueDate} – ${expiryDate}` : issueDate;
      const subParts = [c.issuer, c.credential_id ? `ID: ${c.credential_id}` : ''].filter(Boolean).join(' · ');
      return (
        <PdfEntry {...base} head={<>
          <PdfEntryHeader left={c.name || w.ph.certification} right={dateStr} styles={styles} />
          {subParts ? <Text style={styles.entrySubtitle}>{subParts}</Text> : null}
        </>} />
      );
    }

    case 'awards': {
      const c = entry.content as AwardContent;
      const headerLeft = [c.name, c.issuer].filter(Boolean).join(' | ');
      return (
        <PdfEntry {...base} head={<>
          <PdfEntryHeader left={headerLeft || w.ph.award} right={c.date} styles={styles} />
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
        </>} />
      );
    }

    case 'volunteer': {
      const c = entry.content as VolunteerContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const headerLeft = [c.role, c.organization].filter(Boolean).join(' — ');
      return (
        <PdfEntry {...base} bullets={c.bullets} head={<>
          <PdfEntryHeader left={headerLeft || w.ph.volunteer} right={dateStr} styles={styles} />
          {c.location ? <Text style={styles.entrySubtitle}>{c.location}</Text> : null}
        </>} />
      );
    }

    case 'leadership': {
      const c = entry.content as LeadershipContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, false);
      const headerLeft = [c.position, c.organization].filter(Boolean).join(' — ');
      return (
        <PdfEntry {...base} head={<>
          <PdfEntryHeader left={headerLeft || w.ph.leadership} right={dateStr} styles={styles} />
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
        </>} />
      );
    }

    case 'publications': {
      const c = entry.content as PublicationContent;
      return (
        <PdfEntry {...base} head={<>
          <PdfEntryHeader left={c.title || w.ph.publication} right={c.date} styles={styles} />
          {c.publisher ? <Text style={styles.entrySubtitle}>{c.publisher}</Text> : null}
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
        </>} tail={c.url ? <Link src={c.url} style={styles.link}>{c.url}</Link> : null} />
      );
    }

    case 'references': {
      const c = entry.content as ReferenceContent;
      const nameTitle = [c.full_name, [c.position, c.organization].filter(Boolean).join(', ')].filter(Boolean).join(' — ');
      const contact = [c.email, c.phone].filter(Boolean).join(' | ');
      return (
        <PdfEntry {...base} head={<>
          <Text style={styles.entryTitle}>{nameTitle || w.ph.reference}</Text>
          {contact ? <Text style={styles.entrySubtitle}>{contact}</Text> : null}
          {c.relationship ? <Text style={[styles.bodyText, { fontSize: DOC.link.size, color: '#555555' }]}>{c.relationship}</Text> : null}
        </>} />
      );
    }

    case 'custom': {
      const c = entry.content as CustomEntryContent;
      const headerLeft = [c.heading, c.subheading].filter(Boolean).join(' | ');
      return (
        <PdfEntry {...base} head={<>
          <PdfEntryHeader left={headerLeft || w.ph.entry} right={c.date_range} styles={styles} />
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
        </>} />
      );
    }

    default:
      return null;
  }
}

export function ResumePdfDocument({ resume }: { resume: Resume }) {
  const pdfFont = getResumePdfFont(resume.font);
  const styles = makeStyles(pdfFont);
  const pi = getPersonalInfo(resume);
  const visibleSections = getVisibleSections(resume);
  const pageSize = resume.page_size === 'A4' ? 'A4' : 'LETTER';

  const contact = contactLines(pi);

  return (
    <DocLangContext.Provider value={resume.language ?? 'en'}>
    <Document>
      <Page size={pageSize} style={styles.page}>
        {pi?.full_name ? <Text style={styles.name}>{pi.full_name}</Text> : null}
        {pi?.professional_title ? <Text style={styles.jobTitle}>{pi.professional_title}</Text> : null}
        {contact.length > 0 ? <Text style={styles.contact}>{contact.join('\n')}</Text> : null}
        <View style={styles.hr} />
        {visibleSections
          .filter(s => s.section_type !== 'personal_info')
          .map(section => (
            <PdfSectionRenderer key={section.id} section={section} styles={styles} />
          ))}
      </Page>
    </Document>
    </DocLangContext.Provider>
  );
}

export async function downloadPdf(resume: Resume): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const element = React.createElement(ResumePdfDocument, { resume }) as any;
  const blob = await pdf(element).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${resume.title.replace(/[^a-z0-9\-_]/gi, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
