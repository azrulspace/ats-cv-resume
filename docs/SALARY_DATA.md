# Salary benchmark data (v1.3.5)

Salary estimates in Ordalincv come **only** from published official statistics. The data is curated in the repository (`src/lib/salary/data/`), checked against a schema when the app builds, and converted into estimates by deterministic code (`src/lib/salary/estimate.ts`). No AI model produces, adjusts or converts any salary number, and no request goes to an external service when a user views an estimate.

**Data owner:** the repository owner. Every change goes through a pull request.

## Sources

| Market | Source | What we use | Period in the repo | Pay basis | Licence |
|---|---|---|---|---|---|
| Indonesia (local) | **BPS (Statistics Indonesia), Sakernas.** Table *Rata-rata Upah/Gaji Bersih Sebulan Buruh/Karyawan/Pegawai Menurut Provinsi dan Jenis Pekerjaan Utama* ([link](https://www.bps.go.id/id/statistics-table/2/NTgzIzI=/rata-rata-upah-gaji-bersih-sebulan-buruh-karyawan-pegawai-menurut-provinsi-dan-jenis-pekerjaan-utama.html)) | Average (mean) net monthly wage of employees, by province (38 plus national) and broad occupation group | February 2026 (table updated 15 Jul 2026) | IDR, **net**, monthly, **mean only** | Published openly by BPS; reuse with BPS cited as the source |
| Indonesia (context) | **BPS Sakernas**, average wage by main industry (17 sectors) ([link](https://www.bps.go.id/id/statistics-table/2/MTUyMSMy/rata-rata-upah-gaji-bersih-sebulan-buruh-karyawan-pegawai-menurut-kelompok-jabatan.html)) | National average for the chosen industry, shown as a comparison line | August 2025 | IDR, net, monthly, mean | As above |
| United States | **U.S. Bureau of Labor Statistics, OEWS** ([link](https://www.bls.gov/oes/)), via the public API | National annual wage percentiles (10th, 25th, median, 75th, 90th) by SOC 2018 occupation | May 2025 | USD, **gross**, annual | Public domain (U.S. federal work); cite BLS |
| United Kingdom | **ONS, ASHE Table 14.7a** (2025 revised) ([link](https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/occupation4digitsoc2010ashetable14)) | Annual gross pay percentiles for full-time employee jobs by 4-digit SOC 2020 | Tax year ending 5 April 2025 | GBP, **gross**, annual | Open Government Licence v3.0 |
| Exchange rates | **European Central Bank euro reference rates** ([link](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)) | EUR→IDR, USD, GBP; cross rates computed in code | 8 December 2026 | – | Free reuse with attribution; information purposes only |

Each JSON file stores the source name, URL, licence, period, reference date, retrieval date, currency, pay period, gross/net basis and the population covered. The UI shows these next to every number (*About this estimate*).

## Job families and mapping

`families.json` lists 28 job families the user can choose (1.4.0 added `ui_ux_designer`: US SOC 15-1255 Web and Digital Interface Designers, UK SOC 2141, BPS group 744; UI, UX and product designer titles moved there from `graphic_designer`). Each maps to a US SOC 2018 code, a UK SOC 2020 code and a BPS occupation group, or `null` when a source has no close match (the user then sees *Insufficient data*, never a substitute number). The role is pre-filled from the resume's professional title (keyword match) or from the AI analysis's suggested job family, and the user always confirms it.

The role field is searchable: it matches role names in both languages and each family's keywords. When a role isn't listed, the user picks a BPS occupation group (744–751, or 752 *all occupations*). The Indonesian estimate then uses that group, which is what it uses for listed roles too, since BPS publishes only by broad group. International estimates still need a listed role (reason `group_only`), because the US and UK sources need a specific occupation code.

Known mapping limits:
- **Indonesia** publishes only broad groups based on the older KBJI 1982 classification (for example *Professional, technical and related workers*). A software developer and a nurse share the same figure. The UI says so.
- BPS leaves cells empty when the relative standard error is 50 % or more (for example *managerial workers in DKI Jakarta*). These show *Insufficient data*. BPS also notes that some published cells have an RSE of 25–50 %; the UI states this caveat on every Indonesian estimate.
- UK: *data scientist* and *operations manager* have no SOC 2020 code that matches closely enough (`null`). US: *data analyst* has no own SOC code (`null`).
- ONS suppresses percentiles whose coefficient of variation exceeds 20 %; they are stored as `null` and shown as "not published".

## Coverage gaps

- **Local market:** Indonesia only. Choosing *Another country* shows *Insufficient data*.
- **International:** United States and United Kingdom (national level only). Singapore, Australia, Malaysia, Japan, Germany, the Netherlands, Canada and the UAE are offered as targets but show *Insufficient data* until a verified source is added. Singapore's Ministry of Manpower Occupational Wage tables are the first candidate; they couldn't be retrieved automatically during this release.
- **Seniority:** no source splits pay by experience. The UI shows a rule of thumb (entry level toward the lower percentiles, senior toward the upper ones) and never computes a seniority-adjusted number.
- **Employment type:** every source covers employees only. *Contractor or freelance* shows *Insufficient data*.
- **Remote work:** figures are pay of people working in that country. Choosing *Remote from Indonesia* keeps the numbers but adds a prominent caveat that remote hires are often paid differently and no official data covers them.
- **Net and gross:** Indonesia is net and monthly; the US and UK are gross and annual. The UI labels both and warns that they can't be compared directly.

## Freshness

| Data | Flagged stale after | Expected update | Refresh in the repo |
|---|---|---|---|
| BPS Sakernas | 18 months after the reference month | Twice a year (February and August surveys; tables updated about 5 months later) | Every 6 months |
| BLS OEWS | 30 months after the reference date | Yearly (May data published around April of the next year) | Yearly, after the release |
| ONS ASHE | 30 months after the reference date | Yearly (provisional in autumn, revised a year later) | Yearly, with the revised edition |
| ECB rates | 14 days after the rate date | Every working day | With every data refresh and at least before each release |

Stale data stays visible, but with a warning (*older than our refresh window*). Stale exchange rates show their date and a warning.

## How to update (admin-safe)

There is no admin UI: the data is code-reviewed like any other change.

1. `npm run salary:refresh` refreshes BLS (public API, no key), the ECB rates and both BPS tables, and writes the JSON files. `npm run salary:refresh fx` updates only the exchange rates.
2. For the UK, download the latest *revised* ASHE Table 14 zip and run `python3 -I scripts/salary/ashe_extract.py "<unzipped>/Occupation SOC20 (4) Table 14.7a   Annual pay - Gross <year>.xlsx" <year> revised` (needs `openpyxl`).
3. To add or remap a job family, edit `families.json`, add its English and Indonesian labels in `src/lib/i18n/messages/salary.ts`, and rerun steps 1–2.
4. Run `npm test`. `tests/unit/salary.test.ts` fails if a source lacks its metadata, a mapped code is missing, percentiles are out of order or a family has no label.
5. Review the JSON diff (no unexpected jumps) and open a pull request. Record the new periods in `CHANGELOG.md`.

Never type salary numbers by hand, and never use figures from job boards, AI answers or unofficial surveys.
