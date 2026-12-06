# Ordalincv.com — Claude Opus Execution Guide
## How to run the Plan 1.2.0 document package

### Recommended workflow

**Run 0 — Read and audit only**
Use `00-RUN-PROMPT.md`. Claude must read all referenced documents, inspect the repository and report findings. No changes or installations.

**Approval Gate A — Baseline and environment**
Review the repository branch map, Staging/Production isolation, Version 1.0 health, current theme architecture and data model. Resolve any discrepancy before coding.

**Run 1 — Architecture proposal**
Ask Claude to turn the approved audit into a technical design:
- file/component plan;
- theme token mapping;
- resume paper isolation approach;
- database/storage changes;
- import pipeline and provider comparison;
- skill installation proposal;
- test plan;
- milestone dependencies and estimates.

No code until the owner approves the architecture.

**Approval Gate B — Architecture and providers**
Approve design architecture, any database migration, provider selection, data-retention policy and skills individually.

**Run 2 onward — One milestone at a time**
Ask Claude to implement only the next approved milestone from `01-PLAN-V1.2.0.md`. Use `05-ACCEPTANCE-TESTS-AND-QA.md` as the exit checklist.

Do not ask Claude to implement the entire release in one run.

### Short prompt template for each milestone

```text
Implement only milestone [EXACT MILESTONE ID AND NAME] from 01-PLAN-V1.2.0.md.

Before editing:
1. Re-read the relevant sections of all applicable project documents.
2. Confirm the current branch is the approved Staging target.
3. Confirm no Production resources will be touched.
4. List the exact files and schema areas you expect to change.
5. State the acceptance criteria for this milestone.

Then implement only this milestone. Preserve Version 1.0 behavior and all existing data. Follow 03-DESIGN-SYSTEM-IMPLEMENTATION.md, especially the mandatory rule that the resume paper preview remains light in both app themes. Use original Ordalincv artwork, not copied Vercel assets.

Run relevant tests and report changed files, test results, screenshots/evidence, risks, and remaining work. Do not commit, merge, deploy, run Production migrations, or continue to another milestone without explicit approval.
```

### Stop conditions

Stop and ask the owner if:
- the active branch is not the approved Staging branch;
- Production/Staging isolation is unclear;
- the audit finds a missing `main`/`staging` branch or unexpected default branch;
- a migration could be destructive or break existing resume data;
- a provider would retain or train on user CV content in a way not approved;
- a skill requests unsafe commands, credentials, network access or broad permissions;
- the resume paper preview cannot be isolated from global dark theme styles;
- a milestone's tests fail or reveal a Version 1.0 regression.

### Reporting format

At the end of each run:
- **Plan/version:**
- **Milestone:**
- **Branch/environment:**
- **Status:** Pass / Blocked / Needs approval
- **Implemented:**
- **Files changed:**
- **Database/storage changes:**
- **Tests and results:**
- **Light/Dark screenshots:**
- **Resume paper exception verified:** Yes/No/Not applicable
- **Security/privacy review:**
- **Known issues:**
- **Next approval required:**
