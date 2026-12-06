# Ordalincv.com — Design System Implementation
## Vercel-inspired visual language · Light & Dark themes · Resume paper exception

**Source reference:** `vercel.com-DESIGN.md` (provided by the project owner).  
**Status:** Implementation specification; confirm against the actual codebase before changing tokens or components.

---

## 1. Design intent

Translate the supplied reference into an original Ordalincv visual system:

- Technical, calm, precise and spacious.
- Strong typographic hierarchy with compact display headlines.
- Predominantly neutral surfaces.
- Blue used as an engineered accent, not a full-page wash.
- Fine borders, restrained shadows and deliberate geometry.
- Product interfaces and useful diagrams as the primary visual evidence.
- Dense detail inside product demonstrations, generous breathing room between marketing chapters.

Do not copy Vercel's name, logo, triangle identity, exact page layout, customer marks, artwork, testimonials, or wording.

## 2. Theme architecture

Support:
- Light
- Dark
- System preference (recommended if compatible with the existing theme architecture)

Requirements:
- One shared semantic token layer; components consume tokens rather than hard-coded theme-specific colors.
- Theme selection must be accessible and keyboard-operable.
- Persist the user's explicit preference using the project's existing safe persistence mechanism.
- System mode follows OS preference and responds to changes.
- Avoid a flash of the wrong theme on initial load where the framework supports a safe server/client strategy.
- Do not introduce a second competing theme library without an audit and justification.
- Theme switching must not reset form state, editor state, scroll position or autosave behavior.
- Respect `prefers-reduced-motion`.
- Set appropriate `color-scheme` only on application surfaces. Do not let a global dark color scheme recolor the paper preview or native controls inside it.

## 3. Light theme tokens

Use these as initial reference-aligned tokens, then reconcile them with existing project tokens.

```css
:root,
[data-theme="light"] {
  --color-canvas: #fafafa;
  --color-surface: #ffffff;
  --color-ink: #171717;
  --color-secondary: #4d4d4d;
  --color-muted: #8f8f8f;
  --color-edge: #ebebeb;
  --color-panel-edge: #e6e6e6;
  --color-blueprint-light: #52aeff;
  --color-blueprint-deep: #0072f5;
  --color-status: #0070f3;

  --color-danger: #b42318;
  --color-success: #18794e;
  --color-warning: #946200;

  --radius-pill: 9999px;
  --radius-nav: 6px;
  --radius-panel: 2px;
  --radius-window: 12px;
}
```

## 4. Dark theme tokens

The supplied reference is primarily a light design language and does not define a complete dark theme. The following is an Ordalincv-specific adaptation, not a claim that these values were measured from Vercel.

```css
[data-theme="dark"] {
  --color-canvas: #0a0a0a;
  --color-surface: #111111;
  --color-surface-raised: #171717;
  --color-ink: #ededed;
  --color-secondary: #a1a1a1;
  --color-muted: #777777;
  --color-edge: #2a2a2a;
  --color-panel-edge: #303030;
  --color-blueprint-light: #52aeff;
  --color-blueprint-deep: #1683f8;
  --color-status: #52aeff;

  --color-danger: #ff7b72;
  --color-success: #56c596;
  --color-warning: #f2c66d;
}
```

Dark theme rules:
- Preserve clear text contrast and visible focus.
- Avoid pure black text on dark or pure white panels everywhere.
- Do not simply invert every image or illustration.
- Keep blueprint accents small and purposeful.
- Use borders and tonal surface changes before adding heavy shadows.
- Validate semantic colors in both themes.
- Do not use dark mode as a reason to reduce hierarchy or remove whitespace.

## 5. Typography

Preferred stack:
- Geist Sans for headings, body, controls and marketing copy.
- Geist Mono for code, metadata, technical labels and status readouts.
- Inter as a fallback if Geist cannot be loaded reliably.

Initial reference-aligned recipes:
- Display: 64px / 1, weight 400, tracking -0.06em.
- Chapter heading: 56px / 1, weight 450, tracking -0.06em.
- Proof heading: 24px / 32px, weight 450, tracking -0.04em.
- Lead: 18px / 28px, weight 400.
- Body: 16px / 1.5, weight 400.
- Caption: 14px / 20px.
- Compact control: 14px / 1.5, weight 500.
- Code/status: Geist Mono, use sparingly.

Responsive typography:
- Scale display and chapter headings down at narrow widths; do not force desktop sizes.
- Avoid awkward single-word orphans where practical.
- Keep body copy comfortably readable.
- Verify long Indonesian and English strings if localization is supported.

## 6. Layout and spacing

Reference-aligned starting points:
- Max page container: 1448px.
- Desktop side padding: 24px.
- Structural grid: 12 columns, 24px gap.
- Showcase grid: 12 columns, 20px gap.
- Main vertical rhythm: 8px.
- Utility gaps: 6px, 8px, 12px.
- Standard component gaps: 16px, 20px, 24px, 32px.
- Chapter spacing: 96px–144px where content density allows.
- Marketing capsules: 40px high, 12px horizontal padding.
- Navigation actions: 32px high, 6px radius.

Use the existing responsive system where possible. Do not add arbitrary breakpoints if the codebase already has a coherent set.

## 7. Surfaces, borders and depth

Light:
- Page canvas `#fafafa`.
- White surfaces for application windows and paper-like content.
- Structural panel border `#e6e6e6`, near-square corners.
- Fine action border `#ebebeb`.
- Use shadows only to distinguish meaningful elevation.

Dark:
- Dark canvas and layered charcoal surfaces.
- Fine neutral borders.
- Restrained elevation.
- Avoid excessive card nesting and large soft shadows.

Use a contained dark trust/security inset only where the content warrants it. Do not turn the whole landing page into a dark page.

## 8. Components

Build or adapt reusable components only after auditing the existing component library:
- Site navigation and theme switcher.
- Primary and secondary actions.
- Structural panels.
- Product demonstration windows.
- Feature proof rails.
- FAQ rows.
- Release/capability tiles.
- Footer directory.
- Blueprint diagram frame.
- Accessible tooltip/popover/dialog patterns.
- Theme-aware app shell.
- Fixed-light resume paper preview.

Avoid duplicating existing components under new names without a reason.

## 9. Mandatory exception — resume/CV preview is always light

This rule overrides global theme inheritance.

### Required visual behavior

When the user switches between Light and Dark:
- The application shell, navigation, editor controls, sidebars, dialogs and surrounding workspace may change theme.
- The actual CV/resume paper preview remains white (`#ffffff`).
- Text printed on the preview remains dark (`#171717` or a deliberate document template color).
- The paper edge remains neutral and visible.
- The page's typography, spacing, section hierarchy and template colors remain document-controlled, not app-theme-controlled.
- The preview must remain visually like a printable sheet of paper.

### Implementation contract

Use a separate, explicit paper theme boundary, for example:

```css
.resume-paper,
.resume-paper[data-paper-theme="light"] {
  color-scheme: light;
  background: #ffffff;
  color: #171717;
  border-color: #e6e6e6;
}
```

The exact class/selector must match the codebase architecture. The sample is illustrative, not a command to add duplicate CSS blindly.

Do:
- Scope preview tokens locally.
- Explicitly style controls or content rendered inside the paper if any exist.
- Ensure the paper preview does not inherit dark-mode foreground/background variables.
- Test every resume template, every preview page and thumbnail.
- Test when the entire app is in Dark Mode.
- Keep print and PDF rendering deterministic.

Do not:
- Apply `filter: invert()` or broad theme filters to the preview.
- Use global `*` selectors that recolor the paper.
- Let `color-scheme: dark` leak into the preview.
- Change the actual CV document to a dark background.
- Make exported PDF/DOCX depend on the app theme.
- Confuse the dark editor workspace with the document paper.

### Required theme test

1. Open a resume in Light Mode: paper is white, text is readable.
2. Switch to Dark Mode without reloading: app chrome changes, paper remains white.
3. Navigate between editor sections: paper remains white.
4. Open another resume template: paper remains white.
5. Refresh in Dark Mode: paper remains white from first stable render.
6. Export PDF and DOCX from both app themes: document output remains consistent.
7. Check mobile and multi-page previews.

## 10. Responsive and accessibility rules

- Mobile layout must preserve task order and avoid shrinking desktop compositions.
- Stack hero promise, geometric object and utility proof on small screens.
- Collapse media/proof columns into a logical reading sequence.
- Keep buttons touch-friendly and controls visibly focusable.
- Support keyboard navigation, screen readers and high zoom.
- Use semantic HTML and correct dialog/popover focus management.
- Provide sufficient contrast in both themes.
- Provide text alternatives for meaningful illustrations; mark purely decorative SVGs as hidden from assistive technology.
- Respect reduced-motion preferences.
- Avoid relying on color alone to communicate status.

## 11. Visual QA

Review at minimum:
- Wide desktop.
- Standard laptop.
- Tablet.
- Narrow mobile.
- Light theme.
- Dark theme.
- Dark theme with resume preview open.
- Long resume with multiple pages.
- Empty/loading/error states.
- Keyboard-only interaction.

Capture before/after screenshots where the environment supports it. Compare actual rendered pages against the design reference's principles, not pixel-for-pixel copying.
