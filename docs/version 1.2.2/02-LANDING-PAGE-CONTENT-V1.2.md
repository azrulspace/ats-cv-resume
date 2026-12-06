# Ordalincv.com — Landing Page Content
## Version 1.2 · English copy draft

**Status:** Proposed copy for product-owner review  
**Language assumption:** English-first draft. Do not add a language switcher or translation workflow unless the existing product supports it or the owner approves it.  
**Truth rule:** No invented customer logos, testimonials, statistics, awards, pricing, guarantees or unsupported AI claims.

---

## 1. Navigation

**Brand:** Ordalincv

**Links**
- Product
- How it works
- Features
- FAQ

**Actions**
- Log in
- Create your CV

Use compact navigation actions. Keep the primary conversion clear and avoid adding links that do not have real destinations.

## 2. Hero — sculptural opening

**Eyebrow:** A clearer way to build your CV

**Headline:**  
Build a CV that moves you forward.

**Supporting copy:**  
Create a structured, professional CV from a blank page or bring in the experience you already have. Edit every detail and keep your story in your hands.

**Primary CTA:** Create your CV  
**Secondary CTA:** Explore how it works

**Three utility statements**
- Start fresh or import an existing CV.
- Shape every section around your experience.
- Export a document ready for your next step.

**Hero visual direction:** An original, isolated geometric paper/document object with a subtle blueprint grid reveal. The object should suggest a CV being structured, not imitate Vercel's triangle.

## 3. Capability showcase — Start with what you have

**Heading:** Start with the experience you already have.

**Body:**  
Bring an existing PDF or DOCX into your workspace. Or start with a blank CV and build it one section at a time.

**Proof points**
- Import an existing document.
- Review extracted information before saving.
- Keep control of every section and detail.

**Visual:** A product demonstration showing the upload dialog transitioning into a structured resume editor. Do not show fabricated personal data; use clearly fictional sample data.

## 4. Capability showcase — Make every section yours

**Heading:** Shape your experience, section by section.

**Body:**  
Organize your professional summary, work history, education, skills and other relevant details in a structure that is easy to review and edit.

**Proof points**
- Reorder sections to fit your story.
- Arrange entries within each section.
- Refine bullet points without losing their context.

**Visual:** A real interface capture or a carefully built UI illustration of section, entry and bullet reordering. The diagram must represent the actual shipped behavior.

## 5. Capability showcase — Write with more direction

**Heading:** Know what to write next.

**Body:**  
Use focused writing guidance to make your professional summary clearer and your work experience easier to understand.

**Proof points**
- Build a summary around identity, expertise and impact.
- Describe work through problem, responsibility, action and result.
- Keep every statement grounded in your real experience.

**Visual:** A contextual writing-tip panel beside the Professional Summary and Work Experience editor. Use fictional examples and label them as examples.

## 6. Product workflow — From draft to document

**Eyebrow:** A simple workflow

**Heading:** From your experience to a finished CV.

**Steps**
1. **Choose your starting point** — Start from blank or upload an existing PDF/DOCX.
2. **Review your information** — Check imported details and correct anything that needs attention.
3. **Make it yours** — Edit content, organize sections and refine each bullet.
4. **Export your CV** — Generate your document and review the final result.

**Visual:** A fine-line workflow diagram with four stages. Keep labels precise and avoid decorative, meaningless connectors.

## 7. Trust and privacy chapter

**Eyebrow:** Your information matters

**Heading:** Your CV stays yours.

**Body:**  
Your CV contains personal information. Ordalincv should process imported documents only for the actions you request and handle temporary source files according to its published retention policy.

**Supporting points**
- Private document handling.
- Clear upload and processing states.
- Temporary source-file retention with cleanup.

**Important implementation dependency:** Publish this copy only after the actual storage, retention, deletion, access-control and provider data-handling behavior has been implemented and verified. Until then, use a neutral heading such as **Built around your workflow** and do not imply a security guarantee.

## 8. Closing call

**Headline:** Make your next CV a clearer one.

**Supporting copy:**  
Start with a blank page or bring your current CV. The next edit is yours.

**Primary CTA:** Create your CV  
**Secondary CTA:** Back to product

Use a spacious closing section. The closing copy should reinforce the outcome, not introduce another feature list.

## 9. FAQ

### Can I start from a blank CV?
Yes. Choose the blank option to use the existing resume creation flow.

### Can I upload an existing CV?
The planned import flow supports PDF and DOCX files. The interface should clearly communicate file size and format limits.

### Can Ordalincv read a scanned PDF?
The planned import architecture includes OCR support for scanned PDFs. Results should be reviewed before saving.

### Can I edit information after importing?
Yes. Imported information should be presented in the resume builder so you can review and edit it.

### Can I change the order of my CV sections?
The planned editor supports reordering sections, entries within a section and bullet points within an entry.

### Will my CV preview turn dark when I use Dark Mode?
No. The application interface can use Light or Dark Mode, while the CV preview remains a light paper document for readability and print consistency.

### Does the system write achievements or metrics for me?
It should not invent personal achievements, dates or metrics. Writing guidance is there to help you express your real experience.

### What happens to an uploaded original file?
The planned system retains the source document temporarily for processing and removes it according to the verified cleanup and retention policy. Publish exact retention details only when confirmed.

## 10. Footer

**Brand line:** Ordalincv — Build a CV that moves you forward.

**Suggested link groups**
- Product: Resume Builder, Import a CV, Features
- Resources: Help, Writing Tips, FAQ
- Company: About, Contact
- Legal: Privacy Policy, Terms

Only publish links to real, reviewed pages. Do not invent legal policy content. Keep the footer visually light and compact.

---

## Copy and content guardrails

- Keep headings short, literal and outcome-led.
- Use sentence case.
- Prefer concrete verbs: build, import, review, edit, organize, export.
- Avoid hype such as “revolutionary”, “magical”, “perfect CV” or “guaranteed ATS success”.
- Never promise an ATS score, job interview, hiring outcome or universal parsing accuracy unless the product has a validated basis and owner approval.
- Use real product screenshots only after the corresponding feature exists. Before then, use clearly labelled prototypes.
- Replace every fictional example with neutral sample data that cannot be mistaken for a real customer.
- Verify all CTA destinations and FAQ claims before release.
