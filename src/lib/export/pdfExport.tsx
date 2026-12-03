'use client';

import React from 'react';
import { Document, Page, Text, View, StyleSheet, Link } from '@react-pdf/renderer';
import { pdf } from '@react-pdf/renderer';
import type {
  Resume,
  ResumeSection,
  ResumeEntry,
  SectionType,
  PersonalInfoContent,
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
import { getPersonalInfo, getVisibleSections, formatDateRange } from '@/lib/resumeHelpers';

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

  return StyleSheet.create({
    page: {
      paddingTop: 54,
      paddingBottom: 54,
      paddingHorizontal: 54,
      fontFamily: fontFamily,
      fontSize: 10,
      lineHeight: 1.4,
      color: '#000000',
    },
    name: {
      fontSize: 18,
      fontFamily: bold,
      textAlign: 'center',
      marginBottom: 2,
    },
    jobTitle: {
      fontSize: 11,
      textAlign: 'center',
      color: '#555555',
      marginBottom: 3,
    },
    contact: {
      fontSize: 9,
      textAlign: 'center',
      color: '#444444',
      marginBottom: 6,
    },
    hr: {
      borderTopWidth: 1.5,
      borderTopColor: '#000000',
      marginBottom: 8,
    },
    sectionWrapper: {
      marginBottom: 8,
    },
    sectionHeading: {
      fontSize: 10,
      fontFamily: bold,
      textTransform: 'uppercase',
      letterSpacing: 1,
      borderBottomWidth: 0.75,
      borderBottomColor: '#000000',
      paddingBottom: 1,
      marginBottom: 4,
    },
    entryWrapper: {
      marginBottom: 5,
    },
    entryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    entryTitle: {
      fontFamily: bold,
      fontSize: 10,
      flex: 1,
    },
    entryDate: {
      fontSize: 9,
      color: '#444444',
      flexShrink: 0,
    },
    entrySubtitle: {
      fontFamily: italic,
      fontSize: 10,
      color: '#555555',
      marginBottom: 2,
    },
    bodyText: {
      fontSize: 10,
      marginBottom: 2,
    },
    bulletRow: {
      flexDirection: 'row',
      marginBottom: 1,
      paddingLeft: 8,
    },
    bulletDot: {
      width: 10,
      fontSize: 10,
    },
    bulletText: {
      flex: 1,
      fontSize: 10,
    },
    skillRow: {
      fontSize: 10,
      marginBottom: 2,
    },
    langRow: {
      fontSize: 10,
      marginBottom: 2,
    },
  });
}

type Styles = ReturnType<typeof makeStyles>;

function PdfBulletList({ items, styles }: { items: string[]; styles: Styles }) {
  const filtered = (items || []).filter(Boolean);
  if (filtered.length === 0) return null;
  return (
    <>
      {filtered.map((item, i) => (
        <View key={i} style={styles.bulletRow}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </>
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

function PdfSectionRenderer({ section, styles }: { section: ResumeSection; styles: Styles }) {
  const type = section.section_type;

  if (type === 'summary') {
    const content = section.entries[0]?.content as SummaryContent | undefined;
    if (!content?.summary) return null;
    return (
      <View style={styles.sectionWrapper}>
        <Text style={styles.sectionHeading}>{section.title}</Text>
        <Text style={styles.bodyText}>{content.summary}</Text>
      </View>
    );
  }

  if (type === 'skills') {
    const content = section.entries[0]?.content as SkillsContent | undefined;
    const categories = (content?.categories || []).slice().sort((a, b) => a.position - b.position);
    if (categories.length === 0) return null;
    return (
      <View style={styles.sectionWrapper}>
        <Text style={styles.sectionHeading}>{section.title}</Text>
        {categories.map(cat => (
          <Text key={cat.id} style={styles.skillRow}>
            <Text style={{ fontFamily: getFontBold(styles.page.fontFamily as PdfFont) }}>{cat.name}: </Text>
            {cat.skills.join(', ')}
          </Text>
        ))}
      </View>
    );
  }

  if (type === 'languages') {
    if (section.entries.length === 0) return null;
    return (
      <View style={styles.sectionWrapper}>
        <Text style={styles.sectionHeading}>{section.title}</Text>
        {section.entries.map(entry => {
          const c = entry.content as LanguageContent;
          return (
            <Text key={entry.id} style={styles.langRow}>
              <Text style={{ fontFamily: getFontBold(styles.page.fontFamily as PdfFont) }}>{c.language}</Text>
              {c.proficiency ? `: ${c.proficiency}` : ''}
            </Text>
          );
        })}
      </View>
    );
  }

  if (section.entries.length === 0) return null;

  return (
    <View style={styles.sectionWrapper}>
      <Text style={styles.sectionHeading}>{section.title}</Text>
      {section.entries.map(entry => (
        <PdfEntryRenderer key={entry.id} entry={entry} sectionType={type} styles={styles} />
      ))}
    </View>
  );
}

function PdfEntryRenderer({
  entry,
  sectionType,
  styles,
}: {
  entry: ResumeEntry;
  sectionType: SectionType;
  styles: Styles;
}) {
  switch (sectionType) {
    case 'experience': {
      const c = entry.content as ExperienceContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const titleParts = [c.job_title, c.employment_type].filter(Boolean).join(', ');
      const subParts = [c.company, c.location].filter(Boolean).join(' | ');
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={titleParts || 'Untitled'} right={dateStr} styles={styles} />
          {subParts ? <Text style={styles.entrySubtitle}>{subParts}</Text> : null}
          <PdfBulletList items={c.bullets} styles={styles} />
        </View>
      );
    }

    case 'education': {
      const c = entry.content as EducationContent;
      const degreeStr = [c.degree, c.field].filter(Boolean).join(' in ');
      const dateStr = formatDateRange('', c.start_year, '', c.end_year, false);
      const subParts = [c.institution, c.location].filter(Boolean).join(', ');
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={degreeStr || 'Degree'} right={dateStr} styles={styles} />
          {subParts ? <Text style={styles.entrySubtitle}>{subParts}</Text> : null}
          {c.gpa ? <Text style={styles.bodyText}>GPA: {c.gpa}</Text> : null}
          {c.achievements && c.achievements.length > 0 && <PdfBulletList items={c.achievements} styles={styles} />}
          {c.details ? <Text style={styles.bodyText}>{c.details}</Text> : null}
        </View>
      );
    }

    case 'projects': {
      const c = entry.content as ProjectContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const headerLeft = [c.name, c.role].filter(Boolean).join(' | ');
      const subParts = [c.client].filter(Boolean).join(' | ');
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={headerLeft || 'Project'} right={dateStr} styles={styles} />
          {subParts ? <Text style={styles.entrySubtitle}>{subParts}</Text> : null}
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
          <PdfBulletList items={c.contributions} styles={styles} />
          {c.technologies && c.technologies.length > 0 ? (
            <Text style={styles.bodyText}>Technologies: {c.technologies.join(', ')}</Text>
          ) : null}
          {c.url ? (
            <Link src={c.url} style={{ fontSize: 9, color: '#1a56db' }}>{c.url}</Link>
          ) : null}
        </View>
      );
    }

    case 'certifications': {
      const c = entry.content as CertificationContent;
      const issueDate = [c.issue_month, c.issue_year].filter(Boolean).join(' ');
      const expiryDate = [c.expiry_month, c.expiry_year].filter(Boolean).join(' ');
      const dateStr = expiryDate ? `${issueDate} – ${expiryDate}` : issueDate;
      const subParts = [c.issuer, c.credential_id ? `ID: ${c.credential_id}` : ''].filter(Boolean).join(' · ');
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={c.name || 'Certification'} right={dateStr} styles={styles} />
          {subParts ? <Text style={styles.entrySubtitle}>{subParts}</Text> : null}
        </View>
      );
    }

    case 'awards': {
      const c = entry.content as AwardContent;
      const headerLeft = [c.name, c.issuer].filter(Boolean).join(' | ');
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={headerLeft || 'Award'} right={c.date} styles={styles} />
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
        </View>
      );
    }

    case 'volunteer': {
      const c = entry.content as VolunteerContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const headerLeft = [c.role, c.organization].filter(Boolean).join(' — ');
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={headerLeft || 'Volunteer'} right={dateStr} styles={styles} />
          {c.location ? <Text style={styles.entrySubtitle}>{c.location}</Text> : null}
          <PdfBulletList items={c.bullets} styles={styles} />
        </View>
      );
    }

    case 'leadership': {
      const c = entry.content as LeadershipContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, false);
      const headerLeft = [c.position, c.organization].filter(Boolean).join(' — ');
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={headerLeft || 'Leadership'} right={dateStr} styles={styles} />
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
        </View>
      );
    }

    case 'publications': {
      const c = entry.content as PublicationContent;
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={c.title || 'Publication'} right={c.date} styles={styles} />
          {c.publisher ? <Text style={styles.entrySubtitle}>{c.publisher}</Text> : null}
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
          {c.url ? <Link src={c.url} style={{ fontSize: 9, color: '#1a56db' }}>{c.url}</Link> : null}
        </View>
      );
    }

    case 'references': {
      const c = entry.content as ReferenceContent;
      const nameTitle = [c.full_name, [c.position, c.organization].filter(Boolean).join(', ')].filter(Boolean).join(' — ');
      const contact = [c.email, c.phone].filter(Boolean).join(' | ');
      return (
        <View style={styles.entryWrapper}>
          <Text style={styles.entryTitle}>{nameTitle || 'Reference'}</Text>
          {contact ? <Text style={styles.entrySubtitle}>{contact}</Text> : null}
          {c.relationship ? <Text style={{ fontSize: 9, color: '#555555' }}>{c.relationship}</Text> : null}
        </View>
      );
    }

    case 'custom': {
      const c = entry.content as CustomEntryContent;
      const headerLeft = [c.heading, c.subheading].filter(Boolean).join(' | ');
      return (
        <View style={styles.entryWrapper}>
          <PdfEntryHeader left={headerLeft || 'Entry'} right={c.date_range} styles={styles} />
          {c.description ? <Text style={styles.bodyText}>{c.description}</Text> : null}
        </View>
      );
    }

    default:
      return null;
  }
}

function ResumePdfDocument({ resume }: { resume: Resume }) {
  const pdfFont = getResumePdfFont(resume.font);
  const styles = makeStyles(pdfFont);
  const pi = getPersonalInfo(resume);
  const visibleSections = getVisibleSections(resume);
  const pageSize = resume.page_size === 'A4' ? 'A4' : 'LETTER';

  const contactParts: string[] = [
    pi?.city && pi?.country ? `${pi.city}, ${pi.country}` : (pi?.city || pi?.country || ''),
    pi?.email || '',
    pi?.phone || '',
    pi?.linkedin_url || '',
    pi?.portfolio_url || '',
  ].filter(Boolean);

  return (
    <Document>
      <Page size={pageSize} style={styles.page}>
        {pi?.full_name ? <Text style={styles.name}>{pi.full_name}</Text> : null}
        {pi?.professional_title ? <Text style={styles.jobTitle}>{pi.professional_title}</Text> : null}
        {contactParts.length > 0 ? <Text style={styles.contact}>{contactParts.join(' • ')}</Text> : null}
        <View style={styles.hr} />
        {visibleSections
          .filter(s => s.section_type !== 'personal_info')
          .map(section => (
            <PdfSectionRenderer key={section.id} section={section} styles={styles} />
          ))}
      </Page>
    </Document>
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
