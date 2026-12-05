// Generates the sample files used by the import tests (tests/fixtures/import).
// All people and companies are fictional. Run: node scripts/make-import-fixtures.mjs
// The scanned PDF is made by rendering the text PDF to an image (macOS `sips`) and
// putting only that image in a new PDF, so it has no text layer.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import React from 'react';
import { Document, Page, Text, View, Image, renderToBuffer } from '@react-pdf/renderer';
import { Document as DocxDocument, Packer, Paragraph, HeadingLevel, TextRun } from 'docx';

const OUT = 'tests/fixtures/import';
mkdirSync(OUT, { recursive: true });
const h = React.createElement;

export const RESUME_EN = {
  name: 'Nadia Pratama',
  title: 'Junior Frontend Developer',
  contact: 'nadia.pratama@example.com | +62 812 3456 7890 | Bandung, Indonesia | linkedin.com/in/nadia-pratama-example',
  summary: 'Informatics graduate with one year of internship experience building web applications with React and TypeScript. Led a four-person team in a campus hackathon.',
  experience: [
    { header: ['Frontend Developer Intern', 'PT Contoh Digital, Bandung', 'Feb 2024 – Jan 2025'],
      bullets: ['Built 12 reusable React components for the customer dashboard.', 'Reduced page load time by fixing image sizes and lazy loading.'] },
    { header: ['Teaching Assistant', 'Universitas Contoh', 'Aug 2023 – Present'],
      bullets: ['Guided 40 first-year students through weekly programming labs.'] },
  ],
  education: ['Universitas Contoh, Bandung', 'Bachelor of Informatics', '2020 – 2024', 'GPA: 3.72/4.00'],
  skills: ['Languages: JavaScript, TypeScript, HTML, CSS', 'Tools: React, Next.js, Git, Figma'],
  certifications: ['Google UX Design Certificate – Coursera, 2023'],
  languages: ['Indonesian (Native), English (Professional Working)'],
};

// ---------- PDF (text layer) ----------
const pdfLines = [];
const t = (text, style = {}) => h(Text, { style: { fontSize: 10, marginBottom: 2, ...style } }, text);
pdfLines.push(t(RESUME_EN.name, { fontSize: 18 }), t(RESUME_EN.title, { fontSize: 12 }), t(RESUME_EN.contact));
pdfLines.push(t('SUMMARY', { marginTop: 10, fontSize: 12 }), t(RESUME_EN.summary));
pdfLines.push(t('WORK EXPERIENCE', { marginTop: 10, fontSize: 12 }));
for (const job of RESUME_EN.experience) {
  for (const line of job.header) pdfLines.push(t(line));
  for (const b of job.bullets) pdfLines.push(t(`• ${b}`));
}
pdfLines.push(t('EDUCATION', { marginTop: 10, fontSize: 12 }), ...RESUME_EN.education.map(l => t(l)));
pdfLines.push(t('SKILLS', { marginTop: 10, fontSize: 12 }), ...RESUME_EN.skills.map(l => t(l)));
pdfLines.push(t('CERTIFICATIONS', { marginTop: 10, fontSize: 12 }), ...RESUME_EN.certifications.map(l => t(l)));
pdfLines.push(t('LANGUAGES', { marginTop: 10, fontSize: 12 }), ...RESUME_EN.languages.map(l => t(l)));

const textPdf = await renderToBuffer(h(Document, null, h(Page, { size: 'A4', style: { padding: 40 } }, h(View, null, ...pdfLines))));
writeFileSync(join(OUT, 'resume-en.pdf'), textPdf);

// ---------- Scanned PDF (image only, no text layer) ----------
const tmp = join(tmpdir(), `fixture-${process.pid}.png`);
execFileSync('sips', ['-s', 'format', 'png', '-s', 'formatOptions', 'best', '-Z', '1600', join(OUT, 'resume-en.pdf'), '--out', tmp], { stdio: 'ignore' });
const scanned = await renderToBuffer(h(Document, null, h(Page, { size: 'A4' }, h(Image, { src: readFileSync(tmp), style: { width: '100%', height: '100%' } }))));
writeFileSync(join(OUT, 'resume-scanned.pdf'), scanned);

// ---------- 11 pages ----------
const many = await renderToBuffer(h(Document, null, ...Array.from({ length: 11 }, (_, i) => h(Page, { key: i, size: 'A4' }, t(`Page ${i + 1} of a long document`)))));
writeFileSync(join(OUT, 'eleven-pages.pdf'), many);

// ---------- Malformed: PDF header, garbage body ----------
writeFileSync(join(OUT, 'malformed.pdf'), Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from('this is not really a pdf '.repeat(40))]));

// ---------- DOCX (Indonesian headings, real list bullets) ----------
const para = (text) => new Paragraph({ children: [new TextRun(text)] });
const bullet = (text) => new Paragraph({ text, bullet: { level: 0 } });
const heading = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 });
const docx = new DocxDocument({
  sections: [{
    children: [
      new Paragraph({ text: 'Rizky Hidayat', heading: HeadingLevel.TITLE }),
      para('Staf Administrasi'),
      para('rizky.hidayat@example.com | 0813-9876-5432 | Surabaya, Indonesia'),
      heading('Ringkasan'),
      para('Lulusan Manajemen dengan pengalaman magang enam bulan di bidang administrasi dan keuangan.'),
      heading('Pengalaman Kerja'),
      para('Magang Administrasi'),
      para('CV Maju Bersama, Surabaya'),
      para('Maret 2024 – Agustus 2024'),
      bullet('Menyusun arsip digital untuk 300 dokumen pelanggan.'),
      bullet('Membantu rekap laporan keuangan bulanan dengan Excel.'),
      heading('Pendidikan'),
      para('Universitas Contoh Surabaya'),
      para('S1 Manajemen'),
      para('2019 – 2023'),
      para('IPK: 3,45'),
      heading('Keahlian'),
      para('Microsoft Excel, Microsoft Word, Pembukuan dasar, Komunikasi'),
      heading('Bahasa'),
      para('Indonesia (Native), Inggris (Menengah)'),
    ],
  }],
});
writeFileSync(join(OUT, 'resume-id.docx'), await Packer.toBuffer(docx));

// ---------- Not a resume type ----------
writeFileSync(join(OUT, 'fake.docx'), Buffer.from('PK\u0003\u0004 this zip has no word document inside'));
console.log('fixtures written to', OUT);
