# Synthetic CV corpus (v1.3.2)

Fictional people, companies and contact details only. Never add a real person's CV here.

| # | File | Case | Expected (rule-based reading) | Allowed uncertainty |
|---|---|---|---|---|
| 1 | `01-complete-en.txt` | Complete English CV | Name, title, email, phone, city/country, LinkedIn, GitHub, summary, 2 jobs (title, company, location, dates, bullets), 1 education (degree, field, GPA), 2 skill groups, 1 certificate with issuer, 2 languages | none |
| 2 | `02-complete-id.txt` | Complete Indonesian CV | Same as 1, Indonesian months normalised, text kept in Indonesian | degree field may stay inside the degree text |
| 3 | `03-missing-contact.txt` | No email or phone | Contact fields empty (never invented), job and education found | none |
| 4 | `04-multiple-experience.txt` | Four jobs, two at one company | Four jobs in order with their own dates | none |
| 5 | `05-multiple-education.txt` | Three education records | Three records with their own dates | A-Levels has no degree/field split |
| 6 | `06-two-column.txt` | Two-column layout (text interleaved by the PDF reader) | Email, phone, education; nothing invented | Rule-based reading loses the jobs and mixes the name/title: this needs AI reading |
| 7 | `07-inconsistent-dates.txt` | `03/2022 - now`, `2019-2022`, `Aug. 2016 to Feb 2019` | All three ranges normalised | none |
| 8 | `../resume-scanned.pdf` | Scanned PDF | Detected as scanned; needs OCR (AI) | — |
| 9 | `09-grammar-issues.txt` | Spelling and grammar mistakes | Text copied exactly as written (never corrected) | none |
| 10 | `10-minimal.txt` | Three lines | Name, email, one job | none |

`tests/unit/import-corpus.test.ts` checks these expectations. The same corpus is used to compare AI reading when `GEMINI_API_KEY` is configured (`npm run eval:import`, synthetic data only).
