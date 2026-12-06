# Ordalincv.com — Claude Opus Run Prompt
## Plan 1.2.0 · Controlled execution

You are working on **Ordalincv.com**. Version 1.0 is reported complete. Your task is to prepare and execute **Plan 1.2.0** using the documents in this package.

### Read these files in this order

1. `01-PLAN-V1.2.0.md` — product scope, implementation phases, dependencies and gates.
2. `vercel.com-DESIGN.md` — user-supplied visual reference. Treat this as the source reference, not as permission to copy Vercel branding or proprietary assets.
3. `03-DESIGN-SYSTEM-IMPLEMENTATION.md` — Ordalincv light/dark theme rules, tokens, responsive rules and the mandatory resume-paper exception.
4. `02-LANDING-PAGE-CONTENT-V1.2.md` — approved draft structure and proposed English landing-page copy.
5. `04-ILLUSTRATION-AND-SKILLS.md` — original blueprint/sketch illustration direction and safe GitHub skill discovery/install process.
6. `05-ACCEPTANCE-TESTS-AND-QA.md` — test matrix and definition of done.

### Operating rules

- First inspect the repository, branches, deployment targets, existing Version 1.0 implementation, tests, database schema, storage, and current design system.
- Perform a **read-only audit first**. Do not edit files, install dependencies or skills, run migrations, commit, merge, or deploy during this first pass.
- Report the actual default branch, `main` and `staging` existence, and which branch deploys to Staging and Production. Do not assume branch names or deployment mappings.
- Confirm Staging and Production are isolated, including Supabase projects/databases, storage buckets, environment variables, and secrets. Never print secret values.
- Do not touch Production. All approved implementation and testing must target Staging.
- If `main` is missing, `staging` is missing, deployment mappings are ambiguous, or environment isolation cannot be demonstrated, stop and report. Do not repair repository settings automatically.
- Version 1.0 is the baseline. Preserve existing behavior and data. No regressions, destructive migrations, broad rewrites, or unrelated refactors.
- Do not begin implementation until the read-only audit and proposed implementation sequence are reviewed and explicitly approved by the project owner.
- Work in small, reviewable milestones. After each milestone, run its relevant checks and report changed files, tests, risks, and remaining work. Do not silently continue past a failed gate.
- Do not invent product capabilities, customer logos, testimonials, metrics, awards, certifications, pricing, security guarantees, or AI accuracy claims.
- Use the supplied design reference as visual direction. Do not copy Vercel's logo, triangle mark, proprietary artwork, customer marks, text, or exact page composition. Create an original Ordalincv identity.
- The CV/resume document preview is a **permanently light paper surface** in both Light and Dark app themes. It must never inherit dark theme colors. This is a hard requirement, not a preference.
- Do not install a GitHub skill until you have inspected its upstream repository, exact skill folder, `SKILL.md`, license, scripts, permissions and compatibility with the actual Claude environment. Propose the skills first and obtain approval before installation.
- Do not add a skill that downloads or executes unreviewed remote code, asks for secrets, or changes repository/deployment configuration.

### First response required

Return a concise but complete **Plan 1.2.0 Readiness & Repository Audit** containing:

1. Repository URL and current checked-out branch.
2. Default branch and status of `main` and `staging`.
3. Staging and Production deployment branch mappings.
4. Staging/Production database, storage and environment isolation findings.
5. Version 1.0 baseline health: build, lint, typecheck, tests, and known issues (run only safe, non-destructive checks).
6. Existing theme architecture and current resume-preview rendering architecture.
7. Existing drag-and-drop, autosave, import, parsing, OCR, AI, and export capabilities.
8. Recommended architecture and any decisions still requiring owner approval.
9. GitHub skills found, their upstream sources, security review, and install recommendation. Do not install yet.
10. A milestone-by-milestone execution plan and risks.

**Stop after this report and wait for explicit approval.** Do not implement any part of Plan 1.2.0 in the audit pass.
