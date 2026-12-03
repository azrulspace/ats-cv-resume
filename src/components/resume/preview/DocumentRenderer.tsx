'use client';

import React from 'react';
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
import { getResumeFontCSS } from '@/lib/fonts';
import { getPersonalInfo, getVisibleSections, formatDateRange } from '@/lib/resumeHelpers';

export default function DocumentRenderer({ resume }: { resume: Resume }) {
  const pi = getPersonalInfo(resume);
  const visibleSections = getVisibleSections(resume);
  const pageWidth = resume.page_size === 'A4' ? '794px' : '816px';
  const minHeight = resume.page_size === 'A4' ? '1123px' : '1056px';
  const fontFamily = getResumeFontCSS(resume.font);

  const contactParts: string[] = [
    pi?.city && pi?.country ? `${pi.city}, ${pi.country}` : (pi?.city || pi?.country || ''),
    pi?.email || '',
    pi?.phone || '',
    pi?.linkedin_url || '',
    pi?.portfolio_url || '',
    pi?.github_url || '',
    ...((pi?.other_links || []).map(l => l.label)),
  ].filter(Boolean);

  return (
    <div
      style={{
        width: pageWidth,
        minHeight,
        background: 'white',
        boxShadow: '0 2px 12px rgba(0,0,0,0.18)',
        padding: '72px',
        fontFamily,
        fontSize: '11px',
        lineHeight: '1.4',
        color: '#000',
        boxSizing: 'border-box',
      }}
    >
      {/* Header */}
      {pi && (
        <div style={{ textAlign: 'center', marginBottom: '10px' }}>
          {pi.full_name && (
            <div style={{ fontSize: '22px', fontWeight: 'bold', letterSpacing: '0.02em', marginBottom: '3px' }}>
              {pi.full_name}
            </div>
          )}
          {pi.professional_title && (
            <div style={{ fontSize: '12px', color: '#555', marginBottom: '4px' }}>
              {pi.professional_title}
            </div>
          )}
          {contactParts.length > 0 && (
            <div style={{ fontSize: '10px', color: '#444' }}>
              {contactParts.join(' • ')}
            </div>
          )}
        </div>
      )}

      {/* Divider */}
      <div style={{ borderTop: '1.5px solid #000', marginBottom: '10px' }} />

      {/* Body sections */}
      {visibleSections
        .filter(s => s.section_type !== 'personal_info')
        .map(section => (
          <SectionRenderer key={section.id} section={section} />
        ))}
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: '11px',
        fontWeight: 'bold',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        borderBottom: '1px solid #000',
        paddingBottom: '2px',
        marginBottom: '5px',
      }}
    >
      {children}
    </div>
  );
}

function EntryHeader({ left, right }: { left: React.ReactNode; right?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
      <span style={{ fontWeight: 'bold', fontSize: '11px', flex: 1 }}>{left}</span>
      {right && (
        <span style={{ fontSize: '10px', color: '#444', flexShrink: 0, whiteSpace: 'nowrap' }}>{right}</span>
      )}
    </div>
  );
}

function SubLine({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: '10px', color: '#555', fontStyle: 'italic', marginBottom: '2px' }}>
      {children}
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  const filtered = (items || []).filter(Boolean);
  if (filtered.length === 0) return null;
  return (
    <ul style={{ margin: '2px 0 2px 0', paddingLeft: '16px', listStyleType: 'disc' }}>
      {filtered.map((b, i) => (
        <li key={i} style={{ fontSize: '11px', marginBottom: '1px' }}>{b}</li>
      ))}
    </ul>
  );
}

function SectionRenderer({ section }: { section: ResumeSection }) {
  const type = section.section_type;

  if (type === 'summary') {
    const content = section.entries[0]?.content as SummaryContent | undefined;
    if (!content?.summary) return null;
    return (
      <div style={{ marginBottom: '10px' }}>
        <SectionHeading>{section.title}</SectionHeading>
        <p style={{ margin: 0, fontSize: '11px' }}>{content.summary}</p>
      </div>
    );
  }

  if (type === 'skills') {
    const content = section.entries[0]?.content as SkillsContent | undefined;
    const categories = content?.categories || [];
    if (categories.length === 0) return null;
    return (
      <div style={{ marginBottom: '10px' }}>
        <SectionHeading>{section.title}</SectionHeading>
        {categories
          .slice()
          .sort((a, b) => a.position - b.position)
          .map(cat => (
            <div key={cat.id} style={{ fontSize: '11px', marginBottom: '2px' }}>
              <span style={{ fontWeight: 'bold' }}>{cat.name}:</span>{' '}
              {cat.skills.join(', ')}
            </div>
          ))}
      </div>
    );
  }

  if (type === 'languages') {
    const entries = section.entries;
    if (entries.length === 0) return null;
    return (
      <div style={{ marginBottom: '10px' }}>
        <SectionHeading>{section.title}</SectionHeading>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 24px' }}>
          {entries.map(entry => {
            const c = entry.content as LanguageContent;
            return (
              <span key={entry.id} style={{ fontSize: '11px' }}>
                <strong>{c.language}</strong>{c.proficiency ? `: ${c.proficiency}` : ''}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  if (section.entries.length === 0) return null;

  return (
    <div style={{ marginBottom: '10px' }}>
      <SectionHeading>{section.title}</SectionHeading>
      {section.entries.map(entry => (
        <EntryRenderer key={entry.id} entry={entry} sectionType={type} />
      ))}
    </div>
  );
}

function EntryRenderer({ entry, sectionType }: { entry: ResumeEntry; sectionType: SectionType }) {
  switch (sectionType) {
    case 'experience': {
      const c = entry.content as ExperienceContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const titleParts = [c.job_title, c.employment_type].filter(Boolean).join(', ');
      const subParts = [c.company, c.location].filter(Boolean).join(' | ');
      return (
        <div style={{ marginBottom: '6px' }}>
          <EntryHeader left={titleParts || <em>Untitled</em>} right={dateStr} />
          {subParts && <SubLine>{subParts}</SubLine>}
          <BulletList items={c.bullets} />
        </div>
      );
    }

    case 'education': {
      const c = entry.content as EducationContent;
      const degreeStr = [c.degree, c.field].filter(Boolean).join(' in ');
      const dateStr = formatDateRange('', c.start_year, '', c.end_year, false);
      const subParts = [c.institution, c.location].filter(Boolean).join(', ');
      return (
        <div style={{ marginBottom: '6px' }}>
          <EntryHeader left={degreeStr || <em>Degree</em>} right={dateStr} />
          {subParts && <SubLine>{subParts}</SubLine>}
          {c.gpa && <div style={{ fontSize: '10px', marginBottom: '2px' }}>GPA: {c.gpa}</div>}
          {c.achievements && c.achievements.length > 0 && <BulletList items={c.achievements} />}
          {c.details && <div style={{ fontSize: '11px', marginTop: '2px' }}>{c.details}</div>}
        </div>
      );
    }

    case 'projects': {
      const c = entry.content as ProjectContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const headerLeft = [c.name, c.role].filter(Boolean).join(' | ');
      const subParts = [c.client, c.url].filter(Boolean).join(' | ');
      return (
        <div style={{ marginBottom: '6px' }}>
          <EntryHeader left={headerLeft || <em>Project</em>} right={dateStr} />
          {subParts && <SubLine>{subParts}</SubLine>}
          {c.description && <div style={{ fontSize: '11px', margin: '2px 0' }}>{c.description}</div>}
          <BulletList items={c.contributions} />
          {c.technologies && c.technologies.length > 0 && (
            <div style={{ fontSize: '10px', marginTop: '2px' }}>
              <strong>Technologies:</strong> {c.technologies.join(', ')}
            </div>
          )}
        </div>
      );
    }

    case 'certifications': {
      const c = entry.content as CertificationContent;
      const issueDate = [c.issue_month, c.issue_year].filter(Boolean).join(' ');
      const expiryDate = [c.expiry_month, c.expiry_year].filter(Boolean).join(' ');
      const dateStr = expiryDate ? `${issueDate} – ${expiryDate}` : issueDate;
      const subParts = [c.issuer, c.credential_id ? `ID: ${c.credential_id}` : ''].filter(Boolean).join(' · ');
      return (
        <div style={{ marginBottom: '5px' }}>
          <EntryHeader left={c.name || <em>Certification</em>} right={dateStr} />
          {subParts && <SubLine>{subParts}</SubLine>}
        </div>
      );
    }

    case 'awards': {
      const c = entry.content as AwardContent;
      const headerLeft = [c.name, c.issuer].filter(Boolean).join(' | ');
      return (
        <div style={{ marginBottom: '5px' }}>
          <EntryHeader left={headerLeft || <em>Award</em>} right={c.date} />
          {c.description && <div style={{ fontSize: '11px', marginTop: '2px' }}>{c.description}</div>}
        </div>
      );
    }

    case 'volunteer': {
      const c = entry.content as VolunteerContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const headerLeft = [c.role, c.organization].filter(Boolean).join(' — ');
      return (
        <div style={{ marginBottom: '6px' }}>
          <EntryHeader left={headerLeft || <em>Volunteer</em>} right={dateStr} />
          {c.location && <SubLine>{c.location}</SubLine>}
          <BulletList items={c.bullets} />
        </div>
      );
    }

    case 'leadership': {
      const c = entry.content as LeadershipContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, false);
      const headerLeft = [c.position, c.organization].filter(Boolean).join(' — ');
      return (
        <div style={{ marginBottom: '6px' }}>
          <EntryHeader left={headerLeft || <em>Leadership</em>} right={dateStr} />
          {c.description && <div style={{ fontSize: '11px', marginTop: '2px' }}>{c.description}</div>}
        </div>
      );
    }

    case 'publications': {
      const c = entry.content as PublicationContent;
      return (
        <div style={{ marginBottom: '5px' }}>
          <EntryHeader left={c.title || <em>Publication</em>} right={c.date} />
          {c.publisher && <SubLine>{c.publisher}</SubLine>}
          {c.description && <div style={{ fontSize: '11px', marginTop: '2px' }}>{c.description}</div>}
          {c.url && (
            <div style={{ fontSize: '10px', marginTop: '1px', color: '#1a56db' }}>
              <a href={c.url} target="_blank" rel="noopener noreferrer" style={{ color: '#1a56db' }}>{c.url}</a>
            </div>
          )}
        </div>
      );
    }

    case 'references': {
      const c = entry.content as ReferenceContent;
      const nameTitle = [c.full_name, [c.position, c.organization].filter(Boolean).join(', ')].filter(Boolean).join(' — ');
      const contact = [c.email, c.phone].filter(Boolean).join(' | ');
      return (
        <div style={{ marginBottom: '6px' }}>
          <div style={{ fontWeight: 'bold', fontSize: '11px' }}>{nameTitle || <em>Reference</em>}</div>
          {contact && <SubLine>{contact}</SubLine>}
          {c.relationship && <div style={{ fontSize: '10px', color: '#555' }}>{c.relationship}</div>}
        </div>
      );
    }

    case 'custom': {
      const c = entry.content as CustomEntryContent;
      const headerLeft = [c.heading, c.subheading].filter(Boolean).join(' | ');
      return (
        <div style={{ marginBottom: '6px' }}>
          <EntryHeader left={headerLeft || <em>Entry</em>} right={c.date_range} />
          {c.description && <div style={{ fontSize: '11px', marginTop: '2px' }}>{c.description}</div>}
        </div>
      );
    }

    default:
      return null;
  }
}
