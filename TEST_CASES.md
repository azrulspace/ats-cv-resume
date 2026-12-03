# ATS Resume Builder — Test Cases

## Authentication

| ID | Test | Expected Result |
|----|------|----------------|
| A1 | Visit /dashboard without auth | Redirect to /login |
| A2 | Click "Sign in with Google" | OAuth flow initiates |
| A3 | Complete Google OAuth | Redirect to /dashboard |
| A4 | Refresh page while authenticated | Stay authenticated |
| A5 | Click sign out | Redirect to /login, session cleared |
| A6 | Access /resume/[other-user-id]/edit | 403 or redirect |
| A7 | OAuth failure (cancel) | Error state shown on /login |

## Dashboard

| ID | Test | Expected Result |
|----|------|----------------|
| D1 | New user visits dashboard | Empty state with "Create Resume" CTA |
| D2 | Click "Create New Resume" | New resume created, redirect to editor |
| D3 | Resume card shows correct last-edited time | Correct timestamp |
| D4 | Delete resume with confirmation | Resume removed from dashboard |
| D5 | Cancel delete confirmation | Resume not deleted |
| D6 | Duplicate resume | Copy created with "(Copy)" suffix |
| D7 | Rename resume | Title updated in card |
| D8 | Multiple resumes visible | All resume cards shown |

## Resume Builder — Editor

| ID | Test | Expected Result |
|----|------|----------------|
| E1 | Open editor for new resume | Default sections visible |
| E2 | Click on section in sidebar | Editor scrolls to/shows that section |
| E3 | Add entry to Work Experience | New entry form appears |
| E4 | Fill in entry and save | Entry appears in list |
| E5 | Edit existing entry | Form pre-fills with existing data |
| E6 | Delete entry | Confirmation dialog, then entry removed |
| E7 | Add entry to Projects with URL | URL stored and hyperlinked in preview |
| E8 | Invalid URL in Projects | Validation error shown |
| E9 | Toggle "Currently working here" | End date fields disabled, "Present" in preview |

## Drag and Drop

| ID | Test | Expected Result |
|----|------|----------------|
| DND1 | Drag section to new position | Sections reorder, preview updates |
| DND2 | Drag entry within section | Entries reorder, preview updates |
| DND3 | Keyboard drag (Tab + Space + Arrow) | Works accessibly |
| DND4 | Drop section in same position | No change |
| DND5 | Reorder persists after page refresh | Order preserved from DB |

## Live Preview

| ID | Test | Expected Result |
|----|------|----------------|
| P1 | Type in Personal Info | Preview updates in real-time |
| P2 | Add experience entry | Preview shows new entry |
| P3 | Toggle section visibility | Preview hides/shows section |
| P4 | Change section order | Preview reflects new order |
| P5 | Long resume (>1 page) | Page break shown correctly |
| P6 | Zoom in/out controls | Preview scales correctly |
| P7 | Switch page size A4↔US Letter | Preview dimensions update |

## Autosave

| ID | Test | Expected Result |
|----|------|----------------|
| S1 | Type in any field | "Saving..." indicator appears |
| S2 | 800ms after last keystroke | Save completes, "Saved" shown |
| S3 | Reload page after edits | All changes persisted |
| S4 | Logout and login | Resume data preserved |
| S5 | Offline save attempt | Error state shown, retry offered |
| S6 | Rapid changes (fast typing) | Only debounced saves, no extra writes |

## PDF Export

| ID | Test | Expected Result |
|----|------|----------------|
| X1 | Click "Download PDF" | PDF file downloads |
| X2 | PDF contains correct name | Full name from personal info |
| X3 | PDF has correct sections in order | Matches editor order |
| X4 | PDF has clickable project URL | Hyperlink works |
| X5 | Long resume | Proper page breaks, no clipped text |
| X6 | Hidden section | Not in PDF output |
| X7 | Empty resume download | Minimal valid PDF, no crash |

## DOCX Export

| ID | Test | Expected Result |
|----|------|----------------|
| W1 | Click "Download Word" | .docx file downloads |
| W2 | DOCX opens in Microsoft Word | No corruption |
| W3 | DOCX has correct section order | Matches editor |
| W4 | DOCX has clickable hyperlinks | Links work in Word |
| W5 | DOCX is editable | Text can be changed in Word |
| W6 | Hidden section not in DOCX | Correct |

## Skills Section

| ID | Test | Expected Result |
|----|------|----------------|
| SK1 | Add skill category | Category appears |
| SK2 | Add skill to category | Skill listed |
| SK3 | Delete category | Confirmation, category removed |
| SK4 | Reorder categories | Order persists |
| SK5 | Skills render as comma-separated text | No progress bars in preview |

## ATS Validation

| ID | Test | Expected Result |
|----|------|----------------|
| ATS1 | Resume with no email | Warning shown |
| ATS2 | Invalid email format | Warning shown |
| ATS3 | Experience with no dates | Warning shown |
| ATS4 | Bullet point > 200 chars | Warning shown |
| ATS5 | Empty visible section | Warning shown |
| ATS6 | Valid complete resume | No warnings |

## Responsive Layout

| ID | Test | Expected Result |
|----|------|----------------|
| R1 | View editor on mobile | Tab-based layout shown |
| R2 | View dashboard on mobile | Resume cards stack vertically |
| R3 | Edit entry on mobile | Form is touch-friendly |
| R4 | Download on mobile | Download works |

## Edge Cases

| ID | Test | Expected Result |
|----|------|----------------|
| EC1 | Resume with 50+ bullet points | No performance issue, PDF renders |
| EC2 | Delete section with 10 entries | All entries cascade-deleted |
| EC3 | Duplicate resume with all sections | Full copy created |
| EC4 | Very long job title | No layout break in preview |
| EC5 | Special characters in fields | Correctly encoded in PDF/DOCX |
| EC6 | Empty personal info fields | Optional fields not shown in preview |
