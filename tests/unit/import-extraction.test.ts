// Import: file checks, PDF/DOCX parsing, rule-based extraction, normalization, grounding, mapping.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { sniffType, typeFromName, ImportError } from '@/lib/import/limits';
import { parsePdf, parseDocx, htmlToLines } from '@/lib/import/parsers';
import { heuristicExtract } from '@/lib/import/heuristic';
import { groundExtraction, normalizeExtraction, normalizeMonth, normalizeYear, isEmptyExtraction } from '@/lib/import/normalize';
import { mapToSections, importedTitle } from '@/lib/import/mapToSections';
import { emptyExtraction } from '@/lib/import/schema';
import { contentSchemas } from '@/lib/sections/registry';

const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/import/${name}`));

describe('file type checks', () => {
  it('accepts only .pdf and .docx names', () => {
    expect(typeFromName('cv.PDF')).toBe('pdf');
    expect(typeFromName('cv.docx')).toBe('docx');
    expect(typeFromName('cv.doc')).toBeNull();
    expect(typeFromName('cv.pdf.exe')).toBeNull();
  });
  it('checks the real content, not the name', () => {
    expect(sniffType(fixture('resume-en.pdf'))).toBe('pdf');
    expect(sniffType(fixture('resume-id.docx'))).toBe('docx');
    expect(sniffType(fixture('fake.docx'))).toBeNull(); // a ZIP without word/document.xml
    expect(sniffType(new TextEncoder().encode('hello world'))).toBeNull();
  });
});

describe('PDF parsing', () => {
  it('reads text with its line structure', async () => {
    const doc = await parsePdf(fixture('resume-en.pdf'));
    expect(doc.pageCount).toBe(1);
    expect(doc.scanned).toBe(false);
    expect(doc.text).toContain('Nadia Pratama');
    expect(doc.text.split('\n')).toContain('WORK EXPERIENCE');
    expect(doc.text).toContain('• Built 12 reusable React components for the customer dashboard.');
  });
  it('detects a scanned PDF (no text layer)', async () => {
    const doc = await parsePdf(fixture('resume-scanned.pdf'));
    expect(doc.scanned).toBe(true);
  });
  it('rejects more than 10 pages', async () => {
    await expect(parsePdf(fixture('eleven-pages.pdf'))).rejects.toMatchObject({ code: 'too_many_pages' });
  });
  it('rejects a damaged PDF', async () => {
    await expect(parsePdf(fixture('malformed.pdf'))).rejects.toBeInstanceOf(ImportError);
    await expect(parsePdf(fixture('malformed.pdf'))).rejects.toMatchObject({ code: 'malformed' });
  });
});

describe('DOCX parsing', () => {
  it('keeps headings and list items as lines', async () => {
    const doc = await parseDocx(fixture('resume-id.docx'));
    expect(doc.text.split('\n')).toContain('Pengalaman Kerja');
    expect(doc.text).toContain('• Menyusun arsip digital untuk 300 dokumen pelanggan.');
  });
  it('rejects a file that is not a Word document', async () => {
    await expect(parseDocx(fixture('fake.docx'))).rejects.toMatchObject({ code: 'malformed' });
  });
  it('converts HTML safely', () => {
    expect(htmlToLines('<h2>Skills</h2><ul><li>A &amp; B</li></ul><p>x<br/>y</p>')).toBe('Skills\n• A & B\nx\ny');
  });
});

describe('rule-based extraction (English PDF)', async () => {
  const text = (await parsePdf(fixture('resume-en.pdf'))).text;
  const d = groundExtraction(normalizeExtraction(heuristicExtract(text)), text).data;

  it('finds personal details', () => {
    expect(d.personal).toMatchObject({
      full_name: 'Nadia Pratama', professional_title: 'Junior Frontend Developer',
      email: 'nadia.pratama@example.com', phone: '+62 812 3456 7890', city: 'Bandung', country: 'Indonesia',
      linkedin_url: 'https://linkedin.com/in/nadia-pratama-example',
    });
  });
  it('finds each job with dates and bullets in order', () => {
    expect(d.experience).toHaveLength(2);
    expect(d.experience[0]).toMatchObject({
      job_title: 'Frontend Developer Intern', company: 'PT Contoh Digital', location: 'Bandung',
      start_month: 'February', start_year: '2024', end_month: 'January', end_year: '2025', is_current: false,
      employment_type: 'Internship',
    });
    expect(d.experience[0].bullets).toEqual([
      'Built 12 reusable React components for the customer dashboard.',
      'Reduced page load time by fixing image sizes and lazy loading.',
    ]);
    expect(d.experience[1]).toMatchObject({ job_title: 'Teaching Assistant', is_current: true, end_year: '' });
  });
  it('finds education, skills, certifications and languages', () => {
    expect(d.education[0]).toMatchObject({ institution: 'Universitas Contoh', degree: 'Bachelor', field: 'Informatics', start_year: '2020', end_year: '2024', gpa: '3.72' });
    expect(d.skills.map(s => s.name)).toEqual(['Languages', 'Tools']);
    expect(d.skills[1].skills).toContain('Next.js');
    expect(d.certifications[0]).toMatchObject({ name: 'Google UX Design Certificate', issuer: 'Coursera', issue_year: '2023' });
    expect(d.languages).toEqual([
      { language: 'Indonesian', proficiency: 'Native / Bilingual' },
      { language: 'English', proficiency: 'Professional Working Proficiency' },
    ]);
  });
});

describe('rule-based extraction (Indonesian DOCX)', async () => {
  const text = (await parseDocx(fixture('resume-id.docx'))).text;
  const d = groundExtraction(normalizeExtraction(heuristicExtract(text)), text).data;

  it('understands Indonesian headings, months and GPA', () => {
    expect(d.personal.full_name).toBe('Rizky Hidayat');
    expect(d.summary).toContain('Lulusan Manajemen');
    expect(d.experience[0]).toMatchObject({
      job_title: 'Magang Administrasi', company: 'CV Maju Bersama', start_month: 'March', end_month: 'August', end_year: '2024',
    });
    expect(d.experience[0].bullets).toHaveLength(2);
    expect(d.education[0]).toMatchObject({ institution: 'Universitas Contoh Surabaya', gpa: '3.45', end_year: '2023' });
    expect(d.skills[0]).toMatchObject({ name: 'Skills', skills: ['Microsoft Excel', 'Microsoft Word', 'Pembukuan dasar', 'Komunikasi'] });
  });
  it('keeps the original language (no translation)', () => {
    expect(d.experience[0].bullets[0]).toBe('Menyusun arsip digital untuk 300 dokumen pelanggan.');
  });
});

describe('two-column layout PDF (dates and cities on the right, drawn bullets)', async () => {
  const doc = await parsePdf(fixture('resume-columns.pdf'));
  const d = groundExtraction(normalizeExtraction(heuristicExtract(doc.text)), doc.text).data;

  it('keeps right-aligned columns apart and turns drawn bullets into list items', () => {
    const lines = doc.text.split('\n');
    expect(lines).toContain('PT Logistik Contoh | Jakarta, Indonesia');
    expect(lines).toContain('• Designed the picking flow that cut average picking time from 9 to 6 minutes.');
    // A bullet that wraps onto a second line stays one item.
    expect(lines.some(l => l.startsWith('• Final Project:') && l.endsWith('best projects of the batch.'))).toBe(true);
    // Centered name and contact line are not list items.
    expect(lines[0]).toBe('Sari Wulandari');
  });
  it('reads the summary in full', () => {
    expect(d.summary).toMatch(/^Product Designer with 6 years.*several product teams\.$/);
  });
  it('separates company and city, and keeps client projects inside their job', () => {
    expect(d.experience).toHaveLength(2);
    expect(d.experience[0]).toMatchObject({
      job_title: 'Senior Product Designer', company: 'PT Logistik Contoh', location: 'Jakarta, Indonesia',
      start_month: 'March', start_year: '2023', is_current: true,
    });
    expect(d.experience[0].bullets).toContain('Gudang App (Warehouse Mobile App)');
    expect(d.experience[0].bullets).toContain('Redesigned 5 dashboard pages used by 300 dispatchers every day.');
    expect(d.experience[1]).toMatchObject({ job_title: 'Product Designer', company: 'Belajar Contoh', location: 'Singapore', end_year: '2023' });
  });
  it('understands a combined heading', () => {
    expect(d.volunteer).toEqual([expect.objectContaining({
      role: 'Design Mentor', organization: 'Komunitas Desain Contoh', location: 'Yogyakarta, Indonesia', is_current: true,
    })]);
    expect(d.education.map(e => e.institution)).not.toContain('Design Mentor');
  });
  it('puts degree/program and institution in the right fields', () => {
    expect(d.education[0]).toMatchObject({
      degree: 'Bachelor', field: 'Design', institution: 'Institut Seni Contoh', gpa: '3.61',
      start_year: '2015', end_year: '2019',
    });
    expect(d.education[0].achievements).toEqual(['Major in Visual Communication Design']);
    expect(d.education[1]).toMatchObject({ degree: 'UX Research Bootcamp', institution: 'Kelas Contoh' });
  });
  it('splits skills outside parentheses, and "Name by Issuer" items', () => {
    expect(d.skills[0].skills).toEqual(['Figma (Variables, Auto-layout, Dev Mode)', 'Framer', 'FigJam']);
    expect(d.certifications[0]).toMatchObject({
      name: 'Accessibility Fundamentals', issuer: 'Lembaga Contoh', credential_id: 'AF-2024-001', issue_month: 'May', issue_year: '2024',
    });
    expect(d.certifications[1]).toMatchObject({ name: 'Design Systems Course', issuer: 'Akademi Contoh - Online', issue_year: '2021' });
    expect(d.awards[0]).toMatchObject({ name: 'Best Mentor of the Year', issuer: 'Komunitas Desain Contoh', date: 'December 2023' });
  });
});

describe('missing and ambiguous information', () => {
  it('leaves fields empty instead of guessing', () => {
    const d = normalizeExtraction(heuristicExtract('Jane Example\nEXPERIENCE\nSales Assistant\nSome Shop\n• Helped customers'));
    expect(d.experience[0]).toMatchObject({ job_title: 'Sales Assistant', company: 'Some Shop', start_year: '', end_year: '', is_current: false });
    expect(d.personal.email).toBe('');
    expect(d.education).toEqual([]);
  });
  it('recognises text that is not a resume as empty', () => {
    const d = groundExtraction(normalizeExtraction(heuristicExtract('')), '').data;
    expect(isEmptyExtraction(d)).toBe(true);
  });
  it('normalizes months and years strictly', () => {
    expect(normalizeMonth('Agt')).toBe('August');
    expect(normalizeMonth('12')).toBe('December');
    expect(normalizeMonth('Spring')).toBe('');
    expect(normalizeYear('circa 2019')).toBe('2019');
    expect(normalizeYear('3000')).toBe('');
  });
});

describe('grounding: AI output must come from the document', () => {
  const source = 'Nadia Pratama\nnadia@example.com\nFrontend Developer Intern at PT Contoh Digital\n• Built 12 reusable React components.';
  it('removes invented values and counts them', () => {
    const ai = emptyExtraction();
    ai.personal = { ...ai.personal, full_name: 'Nadia Pratama', email: 'nadia@example.com', phone: '+1 555 0100', professional_title: 'Senior Staff Engineer' };
    ai.summary = 'Visionary leader who increased revenue by 300%.';
    ai.experience = [{
      job_title: 'Frontend Developer Intern', company: 'PT Contoh Digital', employment_type: '', location: '',
      start_month: '', start_year: '2019', end_month: '', end_year: '', is_current: false,
      bullets: ['Built 12 reusable React components.', 'Increased sales by 45% in one quarter.'],
    }];
    const { data, removed } = groundExtraction(normalizeExtraction(ai), source);
    expect(data.personal.full_name).toBe('Nadia Pratama');
    expect(data.personal.email).toBe('nadia@example.com');
    expect(data.personal.phone).toBe('');
    expect(data.personal.professional_title).toBe('');
    expect(data.summary).toBe('');
    expect(data.experience[0].start_year).toBe('');
    expect(data.experience[0].bullets).toEqual(['Built 12 reusable React components.']);
    expect(removed).toBe(5); // phone, title, summary, start year, invented bullet
  });
});

describe('mapping onto resume sections', () => {
  it('puts Personal Information first, keeps default sections, adds optional ones only when found', async () => {
    const text = (await parsePdf(fixture('resume-en.pdf'))).text;
    const d = groundExtraction(normalizeExtraction(heuristicExtract(text)), text).data;
    const sections = mapToSections(d);
    expect(sections.map(s => s.section_type)).toEqual([
      'personal_info', 'summary', 'experience', 'education', 'projects', 'skills', 'certifications', 'languages',
    ]);
    expect(sections.map(s => s.position)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    // Every entry is valid content for its section type.
    for (const s of sections) for (const e of s.entries) expect(() => contentSchemas[s.section_type].parse(e)).not.toThrow();
    expect(importedTitle(d, 'cv.pdf')).toBe('Nadia Pratama – Resume');
    expect(importedTitle(emptyExtraction(), 'My CV.docx')).toBe('My CV (Imported)');
  });
});
