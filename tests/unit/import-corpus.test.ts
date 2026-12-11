// Synthetic corpus: what rule-based reading must find, and what it must never invent.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { heuristicExtract } from '@/lib/import/heuristic';
import { groundExtraction, normalizeExtraction } from '@/lib/import/normalize';

const read = (name: string) => {
  const text = readFileSync(`tests/fixtures/import/corpus/${name}`, 'utf8');
  return groundExtraction(normalizeExtraction(heuristicExtract(text)), text).data;
};
const roles = (d: ReturnType<typeof read>) => d.experience.map(e => [e.job_title, e.company, e.location]);
const ranges = (d: ReturnType<typeof read>) => d.experience.map(e => [e.start_month, e.start_year, e.end_month, e.end_year, e.is_current]);

describe('synthetic CV corpus (rule-based reading)', () => {
  it('1. complete English CV', () => {
    const d = read('01-complete-en.txt');
    expect(d.personal).toMatchObject({ full_name: 'Jordan Avery', professional_title: 'Senior Data Analyst', email: 'jordan.avery@example.com', city: 'Austin', country: 'USA' });
    expect(roles(d)).toEqual([['Senior Data Analyst', 'Northwind Logistics', 'Austin, TX'], ['Data Analyst', 'Contoso Retail', 'Dallas, TX']]);
    expect(ranges(d)).toEqual([['March', '2021', '', '', true], ['June', '2017', 'February', '2021', false]]);
    expect(d.education[0]).toMatchObject({ institution: 'University of Texas at Austin', degree: 'Bachelor of Science', field: 'Statistics', gpa: '3.7' });
    expect(d.certifications[0]).toMatchObject({ name: 'Google Data Analytics Certificate', issuer: 'Google', issue_year: '2020' });
    expect(d.skills.map(s => s.name)).toEqual(['Analytics', 'Visualization']);
    expect(d.languages).toHaveLength(2);
  });

  it('2. complete Indonesian CV keeps its language', () => {
    const d = read('02-complete-id.txt');
    expect(roles(d)).toEqual([['Desainer Produk Senior', 'PT Sinar Digital Nusantara', 'Jakarta'], ['Desainer UI/UX', 'PT Kreasi Belajar Indonesia', 'Bandung']]);
    expect(ranges(d)[1]).toEqual(['August', '2019', 'December', '2021', false]);
    expect(d.education[0]).toMatchObject({ institution: 'Institut Teknologi Bandung', gpa: '3.52' });
    expect(d.summary).toMatch(/^Desainer produk dengan pengalaman/);
  });

  it('3. missing contact details stay empty', () => {
    const d = read('03-missing-contact.txt');
    expect(d.personal.email).toBe('');
    expect(d.personal.phone).toBe('');
    expect(roles(d)).toEqual([['HVAC Design Engineer', 'Brightline Engineering', '']]);
  });

  it('4. four jobs in order, each with its own dates', () => {
    const d = read('04-multiple-experience.txt');
    expect(d.experience.map(e => e.job_title)).toEqual(['Staff Software Engineer', 'Senior Software Engineer', 'Software Engineer', 'Software Engineering Intern']);
    expect(d.experience.map(e => e.company)).toEqual(['Fabrikam Payments', 'Fabrikam Payments', 'Tailspin Travel', 'Tailspin Travel']);
    expect(ranges(d)[3]).toEqual(['January', '2017', 'June', '2017', false]);
    expect(d.experience[3].employment_type).toBe('Internship');
  });

  it('5. three education records with their own dates', () => {
    const d = read('05-multiple-education.txt');
    expect(d.education.map(e => [e.institution, e.start_year, e.end_year])).toEqual([
      ['University College London', '2021', '2022'],
      ['University of Manchester', '2017', '2020'],
      ['Westfield Sixth Form College', '2015', '2017'],
    ]);
    expect(d.education[1]).toMatchObject({ degree: 'Bachelor of Science', field: 'Biomedical Sciences' });
  });

  it('6. two-column layout: contact details found, nothing invented', () => {
    const d = read('06-two-column.txt');
    const source = readFileSync('tests/fixtures/import/corpus/06-two-column.txt', 'utf8');
    expect(d.personal.email).toBe('daniel.ferreira@example.com');
    expect(d.education[0].institution).toBe('Universidade do Porto');
    // Known limit: interleaved columns need AI reading. Whatever is found must be in the file.
    for (const e of d.experience) expect(source).toContain(e.job_title);
  });

  it('7. inconsistent date formats are normalised', () => {
    const d = read('07-inconsistent-dates.txt');
    expect(ranges(d)).toEqual([
      ['March', '2022', '', '', true],
      ['', '2019', '', '2022', false],
      ['August', '2016', 'February', '2019', false],
    ]);
  });

  it('9. grammar mistakes are copied, never corrected', () => {
    const d = read('09-grammar-issues.txt');
    expect(d.summary).toContain('alot of experiance');
    expect(d.experience[0].bullets[0]).toBe('responsible for sell advertising packages to local busineses');
  });

  it('10. minimal CV: name, email and the one job', () => {
    const d = read('10-minimal.txt');
    expect(d.personal).toMatchObject({ full_name: 'Lucas Moreau', email: 'lucas.moreau@example.com', professional_title: '' });
    expect(roles(d)).toEqual([['Cashier', 'Fourth Coffee', '']]);
    expect(ranges(d)).toEqual([['', '2022', '', '2024', false]]);
    expect(d.education).toEqual([]);
  });
});
