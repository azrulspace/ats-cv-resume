'use client';

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  BorderStyle,
  TabStopType,
} from 'docx';
import { saveAs } from 'file-saver';
import type {
  Resume,
  ResumeSection,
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
import { getPersonalInfo, getVisibleSections, formatDateRange as formatRange } from '@/lib/resumeHelpers';
import { degreeLine, displayMonth, docWords, valueLabel, type ResumeLanguage } from '@/lib/i18n/document';

const FONT = 'Calibri';
const COLOR_GRAY = '555555';
const COLOR_BLACK = '000000';
const TAB_RIGHT = 9360;

function emptyPara(spacingAfter = 80): Paragraph {
  return new Paragraph({ children: [new TextRun('')], spacing: { after: spacingAfter } });
}

function sectionHeading(title: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text: title.toUpperCase(), bold: true, size: 20, font: FONT, color: COLOR_BLACK })],
    spacing: { before: 160, after: 60 },
    border: {
      bottom: { color: COLOR_BLACK, size: 4, style: BorderStyle.SINGLE, space: 1 },
    },
  });
}

function entryHeaderPara(left: string, right?: string): Paragraph {
  if (right) {
    return new Paragraph({
      tabStops: [{ type: TabStopType.RIGHT, position: TAB_RIGHT }],
      children: [
        new TextRun({ text: left, bold: true, size: 20, font: FONT }),
        new TextRun({ text: '\t', size: 20 }),
        new TextRun({ text: right, size: 18, color: COLOR_GRAY, font: FONT }),
      ],
      spacing: { after: 20 },
    });
  }
  return new Paragraph({
    children: [new TextRun({ text: left, bold: true, size: 20, font: FONT })],
    spacing: { after: 20 },
  });
}

function subLinePara(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, italics: true, size: 18, color: COLOR_GRAY, font: FONT })],
    spacing: { after: 20 },
  });
}

function bodyPara(text: string, spacingAfter = 20): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 20, font: FONT })],
    spacing: { after: spacingAfter },
  });
}

function bulletPara(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 20, font: FONT })],
    bullet: { level: 0 },
    spacing: { after: 20 },
  });
}

function buildSectionParagraphs(section: ResumeSection, lang: ResumeLanguage = 'en'): Paragraph[] {
  const paras: Paragraph[] = [sectionHeading(section.title)];
  const w = docWords(lang);
  const formatDateRange = (sm: string, sy: string, em: string, ey: string, cur: boolean) => formatRange(sm, sy, em, ey, cur, lang);
  const month = (m: string) => displayMonth(m, lang);
  const type = section.section_type;

  if (type === 'summary') {
    const c = section.entries[0]?.content as SummaryContent | undefined;
    if (c?.summary) paras.push(bodyPara(c.summary, 60));
    return paras;
  }

  if (type === 'skills') {
    const c = section.entries[0]?.content as SkillsContent | undefined;
    const categories = (c?.categories || []).slice().sort((a, b) => a.position - b.position);
    for (const cat of categories) {
      paras.push(new Paragraph({
        children: [
          new TextRun({ text: `${cat.name}: `, bold: true, size: 20, font: FONT }),
          new TextRun({ text: cat.skills.join(', '), size: 20, font: FONT }),
        ],
        spacing: { after: 30 },
      }));
    }
    return paras;
  }

  if (type === 'languages') {
    for (const entry of section.entries) {
      const c = entry.content as LanguageContent;
      paras.push(new Paragraph({
        children: [
          new TextRun({ text: c.language, bold: true, size: 20, font: FONT }),
          new TextRun({ text: c.proficiency ? `: ${valueLabel(c.proficiency, lang)}` : '', size: 20, font: FONT }),
        ],
        spacing: { after: 30 },
      }));
    }
    return paras;
  }

  for (const entry of section.entries) {
    switch (type) {
      case 'experience': {
        const c = entry.content as ExperienceContent;
        const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
        const left = [c.job_title, valueLabel(c.employment_type, lang)].filter(Boolean).join(', ') || w.ph.untitled;
        const sub = [c.company, c.location].filter(Boolean).join(' | ');
        paras.push(entryHeaderPara(left, dateStr));
        if (sub) paras.push(subLinePara(sub));
        for (const b of (c.bullets || []).filter(Boolean)) paras.push(bulletPara(b));
        paras.push(emptyPara(40));
        break;
      }
      case 'education': {
        const c = entry.content as EducationContent;
        const degreeStr = degreeLine(c.degree, c.field, lang) || w.ph.degree;
        const dateStr = formatDateRange('', c.start_year, '', c.end_year, false);
        const sub = [c.institution, c.location].filter(Boolean).join(', ');
        paras.push(entryHeaderPara(degreeStr, dateStr));
        if (sub) paras.push(subLinePara(sub));
        if (c.gpa) paras.push(bodyPara(`GPA: ${c.gpa}`));
        for (const a of (c.achievements || []).filter(Boolean)) paras.push(bulletPara(a));
        if (c.details) paras.push(bodyPara(c.details));
        paras.push(emptyPara(40));
        break;
      }
      case 'projects': {
        const c = entry.content as ProjectContent;
        const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
        const left = [c.name, c.role].filter(Boolean).join(' | ') || w.ph.project;
        const sub = [c.client].filter(Boolean).join(' | ');
        paras.push(entryHeaderPara(left, dateStr));
        if (sub) paras.push(subLinePara(sub));
        if (c.description) paras.push(bodyPara(c.description));
        for (const contrib of (c.contributions || []).filter(Boolean)) paras.push(bulletPara(contrib));
        if (c.technologies && c.technologies.length > 0) paras.push(bodyPara(`${w.technologies}: ${c.technologies.join(', ')}`));
        if (c.url) paras.push(bodyPara(c.url));
        paras.push(emptyPara(40));
        break;
      }
      case 'certifications': {
        const c = entry.content as CertificationContent;
        const issueDate = [month(c.issue_month), c.issue_year].filter(Boolean).join(' ');
        const expiryDate = [month(c.expiry_month), c.expiry_year].filter(Boolean).join(' ');
        const dateStr = expiryDate ? `${issueDate} – ${expiryDate}` : issueDate;
        const sub = [c.issuer, c.credential_id ? `ID: ${c.credential_id}` : ''].filter(Boolean).join(' · ');
        paras.push(entryHeaderPara(c.name || w.ph.certification, dateStr));
        if (sub) paras.push(subLinePara(sub));
        paras.push(emptyPara(30));
        break;
      }
      case 'awards': {
        const c = entry.content as AwardContent;
        const left = [c.name, c.issuer].filter(Boolean).join(' | ') || w.ph.award;
        paras.push(entryHeaderPara(left, c.date));
        if (c.description) paras.push(bodyPara(c.description));
        paras.push(emptyPara(30));
        break;
      }
      case 'volunteer': {
        const c = entry.content as VolunteerContent;
        const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
        const left = [c.role, c.organization].filter(Boolean).join(' — ') || w.ph.volunteer;
        paras.push(entryHeaderPara(left, dateStr));
        if (c.location) paras.push(subLinePara(c.location));
        for (const b of (c.bullets || []).filter(Boolean)) paras.push(bulletPara(b));
        paras.push(emptyPara(40));
        break;
      }
      case 'leadership': {
        const c = entry.content as LeadershipContent;
        const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, false);
        const left = [c.position, c.organization].filter(Boolean).join(' — ') || w.ph.leadership;
        paras.push(entryHeaderPara(left, dateStr));
        if (c.description) paras.push(bodyPara(c.description));
        paras.push(emptyPara(40));
        break;
      }
      case 'publications': {
        const c = entry.content as PublicationContent;
        paras.push(entryHeaderPara(c.title || w.ph.publication, c.date));
        if (c.publisher) paras.push(subLinePara(c.publisher));
        if (c.description) paras.push(bodyPara(c.description));
        if (c.url) paras.push(bodyPara(c.url));
        paras.push(emptyPara(30));
        break;
      }
      case 'references': {
        const c = entry.content as ReferenceContent;
        const nameTitle = [c.full_name, [c.position, c.organization].filter(Boolean).join(', ')].filter(Boolean).join(' — ') || w.ph.reference;
        const contact = [c.email, c.phone].filter(Boolean).join(' | ');
        paras.push(new Paragraph({
          children: [new TextRun({ text: nameTitle, bold: true, size: 20, font: FONT })],
          spacing: { after: 20 },
        }));
        if (contact) paras.push(subLinePara(contact));
        if (c.relationship) paras.push(bodyPara(c.relationship));
        paras.push(emptyPara(30));
        break;
      }
      case 'custom': {
        const c = entry.content as CustomEntryContent;
        const left = [c.heading, c.subheading].filter(Boolean).join(' | ') || w.ph.entry;
        paras.push(entryHeaderPara(left, c.date_range));
        if (c.description) paras.push(bodyPara(c.description));
        paras.push(emptyPara(30));
        break;
      }
      default:
        break;
    }
  }

  return paras;
}

export async function downloadDocx(resume: Resume): Promise<void> {
  const pi = getPersonalInfo(resume);
  const visibleSections = getVisibleSections(resume);

  const paragraphs: Paragraph[] = [];

  if (pi?.full_name) {
    paragraphs.push(new Paragraph({
      children: [new TextRun({ text: pi.full_name, bold: true, size: 36, font: FONT })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
    }));
  }

  if (pi?.professional_title) {
    paragraphs.push(new Paragraph({
      children: [new TextRun({ text: pi.professional_title, size: 22, color: COLOR_GRAY, font: FONT })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
    }));
  }

  const contactParts: string[] = [
    pi?.city && pi?.country ? `${pi.city}, ${pi.country}` : (pi?.city || pi?.country || ''),
    pi?.email || '',
    pi?.phone || '',
    pi?.linkedin_url || '',
    pi?.portfolio_url || '',
  ].filter(Boolean);

  if (contactParts.length > 0) {
    paragraphs.push(new Paragraph({
      children: [new TextRun({ text: contactParts.join(' • '), size: 18, color: COLOR_GRAY, font: FONT })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      border: {
        bottom: { color: COLOR_BLACK, size: 6, style: BorderStyle.SINGLE, space: 1 },
      },
    }));
  }

  for (const section of visibleSections.filter(s => s.section_type !== 'personal_info')) {
    paragraphs.push(...buildSectionParagraphs(section, resume.language ?? 'en'));
  }

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          margin: { top: 720, right: 720, bottom: 720, left: 720 },
        },
      },
      children: paragraphs,
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${resume.title.replace(/[^a-z0-9\-_]/gi, '_')}.docx`);
}
