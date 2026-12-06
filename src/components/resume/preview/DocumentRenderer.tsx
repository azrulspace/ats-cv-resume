'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { getResumeFontCSS } from '@/lib/fonts';
import { getPersonalInfo, getVisibleSections, formatDateRange } from '@/lib/resumeHelpers';

/**
 * Page sizes in CSS pixels (96 per inch). All type and spacing below is in points, the same
 * values as the PDF export (src/lib/export/pdfExport.tsx), so the preview's page breaks and
 * page count match the downloaded PDF closely (fonts can differ slightly: the PDF uses
 * Helvetica or Times).
 */
export const PAGE_PX = {
  A4: { width: 794, height: 1123 },
  US_LETTER: { width: 816, height: 1056 },
} as const;
const MARGIN_PX = 72; // 54pt
const PAGE_GAP_PX = 24;

export function pageSizeOf(resume: Resume) {
  return resume.page_size === 'A4' ? PAGE_PX.A4 : PAGE_PX.US_LETTER;
}

interface Block { top: number; bottom: number; keep: boolean }

/**
 * Where each page starts (px from the top of the content). A page ends before the first line
 * that doesn't fit; a heading or entry title moves to the next page with the line after it.
 * Exported for tests.
 */
export function computePageStarts(blocks: Block[], pageContentHeight: number): number[] {
  const starts = [0];
  let start = 0;
  let i = 0;
  while (i < blocks.length) {
    if (blocks[i].bottom - start <= pageContentHeight) { i++; continue; }
    // Move headings/titles that lead into this line along with it.
    let j = i;
    while (j > 0 && blocks[j - 1].keep && blocks[j - 1].top > start) j--;
    // Breaking here would leave only headings on this page (they start it): cut at the page end instead.
    const onlyHeadingsAbove = j > 0 && blocks[j - 1].keep && blocks[j - 1].top <= start;
    if (blocks[j].top > start && !onlyHeadingsAbove) {
      start = blocks[j].top;
      i = j;
    } else {
      // A block (or heading + block) taller than a whole page: cut it where the page ends.
      start += pageContentHeight;
    }
    starts.push(start);
  }
  return starts;
}

function measureBlocks(root: HTMLElement): Block[] {
  const offsetIn = (el: HTMLElement) => {
    let top = 0;
    let node: HTMLElement | null = el;
    while (node && node !== root) {
      top += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    return top;
  };
  return Array.from(root.querySelectorAll<HTMLElement>('[data-block]')).map(el => {
    const top = offsetIn(el);
    return { top, bottom: top + el.offsetHeight, keep: el.dataset.block === 'keep' };
  });
}

const sameStarts = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 0.5);

/**
 * The resume as it will print: one sheet per page. The content is laid out once per page and
 * each sheet shows its own slice, so nothing is re-flowed differently between pages.
 */
export default function DocumentRenderer({ resume, onPageCount }: { resume: Resume; onPageCount?: (pages: number) => void }) {
  const page = pageSizeOf(resume);
  const contentHeight = page.height - 2 * MARGIN_PX;
  const measureRef = useRef<HTMLDivElement>(null);
  const [starts, setStarts] = useState<number[]>([0]);
  const [total, setTotal] = useState(0);

  const measure = useCallback(() => {
    const el = measureRef.current;
    if (!el) return;
    const next = computePageStarts(measureBlocks(el), contentHeight);
    setStarts(prev => (sameStarts(prev, next) ? prev : next));
    setTotal(el.offsetHeight);
  }, [contentHeight]);

  // Re-measure after every render (content edits) and whenever the size changes (fonts loading).
  useLayoutEffect(measure);
  useEffect(() => {
    const el = measureRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  useEffect(() => { onPageCount?.(starts.length); }, [starts.length, onPageCount]);

  const fontFamily = getResumeFontCSS(resume.font);
  const pageCount = starts.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: `${PAGE_GAP_PX}px` }}>
      {starts.map((start, i) => {
        const end = i + 1 < pageCount ? starts[i + 1] : Math.max(total, start);
        return (
          <div key={i}>
            <div
              data-testid="resume-page"
              className="resume-paper"
              data-paper-theme="light"
              style={{
                width: `${page.width}px`,
                height: `${page.height}px`,
                background: 'white',
                boxShadow: '0 2px 12px rgba(0,0,0,0.18)',
                padding: `${MARGIN_PX}px`,
                boxSizing: 'border-box',
                fontFamily,
                fontSize: '10pt',
                lineHeight: 1.4,
                color: '#000',
                colorScheme: 'light',
                overflow: 'hidden',
              }}
            >
              <div style={{ height: i === 0 && pageCount === 1 ? 'auto' : `${end - start}px`, overflow: 'hidden' }}>
                {/* The first copy is measured and read by screen readers; the others are visual slices. */}
                <div ref={i === 0 ? measureRef : undefined} aria-hidden={i > 0 || undefined}
                  style={{ position: 'relative', marginTop: `${-start}px` }}>
                  <DocumentBody resume={resume} />
                </div>
              </div>
            </div>
            {pageCount > 1 && (
              // App chrome, not paper: follows the theme.
              <div aria-hidden className="mt-1.5 text-center text-xs text-muted-foreground">
                Page {i + 1} of {pageCount}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DocumentBody({ resume }: { resume: Resume }) {
  const pi = getPersonalInfo(resume);
  const visibleSections = getVisibleSections(resume);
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
    <>
      {/* Header */}
      {pi && (
        <div data-block="block" style={{ textAlign: 'center' }}>
          {pi.full_name && (
            <div style={{ fontSize: '18pt', fontWeight: 'bold', marginBottom: '2pt', lineHeight: 1.3 }}>
              {pi.full_name}
            </div>
          )}
          {pi.professional_title && (
            <div style={{ fontSize: '11pt', color: '#555', marginBottom: '3pt' }}>
              {pi.professional_title}
            </div>
          )}
          {contactParts.length > 0 && (
            <div style={{ fontSize: '9pt', color: '#444', marginBottom: '6pt' }}>
              {contactParts.join(' • ')}
            </div>
          )}
        </div>
      )}

      {/* Divider */}
      <div style={{ borderTop: '1.5pt solid #000', marginBottom: '8pt' }} />

      {/* Body sections */}
      {visibleSections
        .filter(s => s.section_type !== 'personal_info')
        .map(section => (
          <SectionRenderer key={section.id} section={section} />
        ))}
    </>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-block="keep"
      style={{
        fontSize: '10pt',
        fontWeight: 'bold',
        textTransform: 'uppercase',
        letterSpacing: '1pt',
        borderBottom: '0.75pt solid #000',
        paddingBottom: '1pt',
        marginBottom: '4pt',
      }}
    >
      {children}
    </div>
  );
}

function EntryHeader({ left, right }: { left: React.ReactNode; right?: string }) {
  return (
    <div data-block="keep" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
      <span style={{ fontWeight: 'bold', fontSize: '10pt', flex: 1 }}>{left}</span>
      {right && (
        <span style={{ fontSize: '9pt', color: '#444', flexShrink: 0, whiteSpace: 'nowrap' }}>{right}</span>
      )}
    </div>
  );
}

function SubLine({ children }: { children: React.ReactNode }) {
  return (
    <div data-block="keep" style={{ fontSize: '10pt', color: '#555', fontStyle: 'italic', marginBottom: '2pt' }}>
      {children}
    </div>
  );
}

/** A line of body text that can start a new page. */
function Line({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div data-block="block" style={{ fontSize: '10pt', marginBottom: '2pt', ...style }}>{children}</div>;
}

function BulletList({ items }: { items: string[] }) {
  const filtered = (items || []).filter(Boolean);
  if (filtered.length === 0) return null;
  return (
    <ul style={{ margin: 0, paddingLeft: '18pt', listStyleType: 'disc' }}>
      {filtered.map((b, i) => (
        <li key={i} data-block="block" style={{ fontSize: '10pt', marginBottom: '1pt' }}>{b}</li>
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
      <div style={{ marginBottom: '8pt' }}>
        <SectionHeading>{section.title}</SectionHeading>
        <Line>{content.summary}</Line>
      </div>
    );
  }

  if (type === 'skills') {
    const content = section.entries[0]?.content as SkillsContent | undefined;
    const categories = content?.categories || [];
    if (categories.length === 0) return null;
    return (
      <div style={{ marginBottom: '8pt' }}>
        <SectionHeading>{section.title}</SectionHeading>
        {categories
          .slice()
          .sort((a, b) => a.position - b.position)
          .map(cat => (
            <Line key={cat.id}>
              <span style={{ fontWeight: 'bold' }}>{cat.name}:</span>{' '}
              {cat.skills.join(', ')}
            </Line>
          ))}
      </div>
    );
  }

  if (type === 'languages') {
    const entries = section.entries;
    if (entries.length === 0) return null;
    return (
      <div style={{ marginBottom: '8pt' }}>
        <SectionHeading>{section.title}</SectionHeading>
        {/* One language per line, like the PDF. */}
        {entries.map(entry => {
          const c = entry.content as LanguageContent;
          return (
            <Line key={entry.id}>
              <strong>{c.language}</strong>{c.proficiency ? `: ${c.proficiency}` : ''}
            </Line>
          );
        })}
      </div>
    );
  }

  if (section.entries.length === 0) return null;

  return (
    <div style={{ marginBottom: '8pt' }}>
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
        <div style={{ marginBottom: '5pt' }}>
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
        <div style={{ marginBottom: '5pt' }}>
          <EntryHeader left={degreeStr || <em>Degree</em>} right={dateStr} />
          {subParts && <SubLine>{subParts}</SubLine>}
          {c.gpa && <Line>GPA: {c.gpa}</Line>}
          {c.achievements && c.achievements.length > 0 && <BulletList items={c.achievements} />}
          {c.details && <Line>{c.details}</Line>}
        </div>
      );
    }

    case 'projects': {
      const c = entry.content as ProjectContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const headerLeft = [c.name, c.role].filter(Boolean).join(' | ');
      const subParts = [c.client, c.url].filter(Boolean).join(' | ');
      return (
        <div style={{ marginBottom: '5pt' }}>
          <EntryHeader left={headerLeft || <em>Project</em>} right={dateStr} />
          {subParts && <SubLine>{subParts}</SubLine>}
          {c.description && <Line>{c.description}</Line>}
          <BulletList items={c.contributions} />
          {c.technologies && c.technologies.length > 0 && (
            <Line>
              <strong>Technologies:</strong> {c.technologies.join(', ')}
            </Line>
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
        <div style={{ marginBottom: '5pt' }}>
          <EntryHeader left={c.name || <em>Certification</em>} right={dateStr} />
          {subParts && <SubLine>{subParts}</SubLine>}
        </div>
      );
    }

    case 'awards': {
      const c = entry.content as AwardContent;
      const headerLeft = [c.name, c.issuer].filter(Boolean).join(' | ');
      return (
        <div style={{ marginBottom: '5pt' }}>
          <EntryHeader left={headerLeft || <em>Award</em>} right={c.date} />
          {c.description && <Line>{c.description}</Line>}
        </div>
      );
    }

    case 'volunteer': {
      const c = entry.content as VolunteerContent;
      const dateStr = formatDateRange(c.start_month, c.start_year, c.end_month, c.end_year, c.is_current);
      const headerLeft = [c.role, c.organization].filter(Boolean).join(' — ');
      return (
        <div style={{ marginBottom: '5pt' }}>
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
        <div style={{ marginBottom: '5pt' }}>
          <EntryHeader left={headerLeft || <em>Leadership</em>} right={dateStr} />
          {c.description && <Line>{c.description}</Line>}
        </div>
      );
    }

    case 'publications': {
      const c = entry.content as PublicationContent;
      return (
        <div style={{ marginBottom: '5pt' }}>
          <EntryHeader left={c.title || <em>Publication</em>} right={c.date} />
          {c.publisher && <SubLine>{c.publisher}</SubLine>}
          {c.description && <Line>{c.description}</Line>}
          {c.url && (
            <div data-block="block" style={{ fontSize: '9pt', marginTop: '1pt', color: '#1a56db' }}>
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
        <div style={{ marginBottom: '5pt' }}>
          <div data-block="keep" style={{ fontWeight: 'bold', fontSize: '10pt' }}>{nameTitle || <em>Reference</em>}</div>
          {contact && <SubLine>{contact}</SubLine>}
          {c.relationship && <Line style={{ fontSize: '9pt', color: '#555' }}>{c.relationship}</Line>}
        </div>
      );
    }

    case 'custom': {
      const c = entry.content as CustomEntryContent;
      const headerLeft = [c.heading, c.subheading].filter(Boolean).join(' | ');
      return (
        <div style={{ marginBottom: '5pt' }}>
          <EntryHeader left={headerLeft || <em>Entry</em>} right={c.date_range} />
          {c.description && <Line>{c.description}</Line>}
        </div>
      );
    }

    default:
      return null;
  }
}
