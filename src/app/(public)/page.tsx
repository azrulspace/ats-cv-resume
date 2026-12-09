import Link from 'next/link';
import {
  ArrowRightIcon, ChevronDownIcon, FileDownIcon, FileUpIcon, GripVerticalIcon, KeyboardIcon,
  LayoutListIcon, MonitorSmartphoneIcon, MoonIcon, RulerIcon, SaveIcon, ShieldCheckIcon,
} from 'lucide-react';
import { LinkButton } from '@/components/ui/link-button';
import Logo from '@/components/brand/Logo';
import ThemeToggle from '@/components/theme/ThemeToggle';
import { StructuredPage, FileLifecycle } from '@/components/landing/Illustrations';
import { Dissolve, ImportDemo, ReorderDemo, WritingDemo } from '@/components/landing/Demos';
import { cn } from '@/lib/utils';
import pkg from '../../../package.json';

// Copy: docs/version 1.2.2/02-LANDING-PAGE-CONTENT-V1.2.md, adjusted so every claim matches shipped behavior.

const NAV = [
  { href: '#product', label: 'Product' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#faq', label: 'FAQ' },
];

const capsule = 'h-10 rounded-full px-4 text-base font-medium';
const chapterHeading = 'text-[32px] leading-[1.05] sm:text-[44px] lg:text-[56px] lg:leading-none font-[450] tracking-[-0.06em] text-balance';

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm">
        Skip to content
      </a>

      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/70">
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1448px] items-center gap-6 px-4 sm:px-6">
          <Link href="/" aria-label="Ordalincv home" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Logo />
          </Link>
          <ul className="hidden items-center gap-1 md:flex">
            {NAV.map(item => (
              <li key={item.href}>
                <a href={item.href} className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle className="hidden sm:inline-flex" />
            <LinkButton href="/login" variant="outline" className="h-8 rounded-md px-2.5 text-sm">Log in</LinkButton>
            <LinkButton href="/login" className="h-8 rounded-md px-2.5 text-sm">Create your CV</LinkButton>
          </div>
        </nav>
      </header>

      <main id="main">
        {/* Hero: promise · paper object · utility rail */}
        <section className="mx-auto grid max-w-[1448px] items-center gap-10 px-4 pb-16 pt-14 sm:px-6 lg:min-h-[760px] lg:grid-cols-[minmax(0,444px)_minmax(0,1fr)_220px] lg:gap-8 lg:py-0">
          <div>
            <p className="mb-5 text-sm text-muted-foreground">A clearer way to build your CV/Resume</p>
            <h1 className="text-[44px] leading-none font-normal tracking-[-0.06em] text-balance sm:text-[56px] lg:text-[64px]">
              Build a CV/Resume that moves you forward.
            </h1>
            <p className="mt-6 text-lg leading-7 text-muted-foreground">
              Create a structured, professional CV/Resume from a blank page or bring in the experience you already have.
              Edit every detail and keep your story in your hands.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton href="/login" className={capsule}>Create your CV/Resume</LinkButton>
              <LinkButton href="#how-it-works" variant="outline" className={cn(capsule, 'bg-card')}>Explore how it works</LinkButton>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[420px] lg:max-w-[480px]">
            <StructuredPage className="h-auto w-full" />
          </div>

          <ul className="grid gap-5 border-t border-border pt-6 text-base sm:grid-cols-3 lg:grid-cols-1 lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0">
            {['Start fresh or import an existing CV.', 'Shape every section around your experience.', 'Export a document ready for your next step.'].map((line, i) => (
              <li key={line} className="flex gap-3">
                <span className="font-mono text-xs leading-6 text-numbering">0{i + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Capability showcases: demonstration + proof rail, alternating */}
        <div id="product" className="scroll-mt-20">
          <Showcase
            heading="Start with the experience you already have."
            body="Bring an existing PDF or Word (.docx) file into your workspace, up to 10 MB and 10 pages. Or start with a blank CV and build it one section at a time."
            points={['Import an existing document.', 'Review every imported detail in the editor.', 'Nothing is invented: what isn’t in your file stays empty.']}
            demo={<ImportDemo />}
          />
          <Showcase
            reverse
            heading="Shape your experience, section by section."
            body="Organize your professional summary, work history, education, skills and other details in a structure that is easy to review and edit."
            points={['Reorder sections to fit your story.', 'Arrange entries within each section.', 'Refine bullet points without losing their context.']}
            demo={<ReorderDemo />}
          />
          <Showcase
            id="writing-tips"
            heading="Know what to write next."
            body="Focused writing tips beside Professional Summary and Work Experience help you say clearly what you did. They never write into your CV."
            points={['Build a summary around identity, expertise and impact.', 'Describe work through problem, responsibility, action and result.', 'Keep every statement grounded in your real experience.']}
            demo={<WritingDemo />}
          />
        </div>

        {/* Workflow */}
        <section id="how-it-works" className="scroll-mt-20 mx-auto max-w-[1448px] px-4 py-24 sm:px-6 lg:py-36">
          <p className="mb-4 text-sm text-muted-foreground">A simple workflow</p>
          <h2 className={chapterHeading}>From your experience to a finished CV/Resume.</h2>
          <ol className="relative mt-14 grid gap-px overflow-hidden rounded-[2px] border border-panel-edge bg-panel-edge sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Choose your starting point', 'Start from blank or upload an existing PDF or DOCX.', FileUpIcon],
              ['Review your information', 'Check imported details and correct anything that needs attention.', LayoutListIcon],
              ['Make it yours', 'Edit content, organize sections and refine each bullet.', GripVerticalIcon],
              ['Export your CV', 'Download a PDF or Word file and review the final result.', FileDownIcon],
            ].map(([title, text, Icon], i) => {
              const StepIcon = Icon as typeof FileUpIcon;
              return (
                <li key={title as string} className="flex flex-col gap-10 bg-background p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-numbering">0{i + 1}</span>
                    <StepIcon className="size-4 text-muted-foreground" aria-hidden />
                  </div>
                  <div>
                    <h3 className="text-xl font-[450] tracking-[-0.03em]">{title as string}</h3>
                    <p className="mt-2 text-sm leading-5 text-muted-foreground">{text as string}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 mx-auto max-w-[1448px] px-4 pb-24 sm:px-6 lg:pb-36">
          <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
            <h2 className={chapterHeading}>Everything a clear CV/Resume needs.</h2>
            <p className="text-lg leading-7 text-muted-foreground lg:max-w-md lg:justify-self-end">
              A single-column document that reads cleanly for people and applicant tracking systems, with the tools to keep it tidy.
            </p>
          </div>
          <ul className="mt-12 grid gap-px overflow-hidden rounded-[2px] border border-panel-edge bg-panel-edge sm:grid-cols-2 lg:grid-cols-4">
            {[
              [LayoutListIcon, '14 section types', 'From Personal Information to Publications, References and a custom section. Show or hide any of them.'],
              [GripVerticalIcon, 'Drag and drop', 'Sections, entries and bullets, with a mouse, touch or the keyboard.'],
              [SaveIcon, 'Autosave', 'Saves only what changed, retries on its own and tells you when something wasn’t saved.'],
              [RulerIcon, 'Real pages', 'The preview splits into A4 or US Letter sheets with the same margins as the PDF.'],
              [FileDownIcon, 'PDF and DOCX', 'Both files show the same sections, in the same order, as the preview.'],
              [ShieldCheckIcon, 'Resume checks', 'A completion score with errors, warnings and tips as you type.'],
              [MonitorSmartphoneIcon, 'Desktop and phone', 'Three columns on a computer; one full-width view with a bottom bar on a phone.'],
              [MoonIcon, 'Light and dark', 'Choose a theme for the app. Your CV stays a white page either way.'],
            ].map(([Icon, title, text]) => {
              const FeatureIcon = Icon as typeof SaveIcon;
              return (
                <li key={title as string} className="bg-background p-6">
                  <FeatureIcon className="size-4" aria-hidden />
                  <h3 className="mt-6 text-base font-medium">{title as string}</h3>
                  <p className="mt-1.5 text-sm leading-5 text-muted-foreground">{text as string}</p>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <KeyboardIcon className="size-3.5" aria-hidden /> Keyboard reordering: focus a handle, press Space, move with the arrow keys, press Space to drop.
          </p>
        </section>

        {/* Trust: contained dark inset (claims verified: RLS, private bucket, verified deletion, AI opt-in) */}
        <section className="mx-auto max-w-[1448px] px-4 sm:px-6">
          <div className="grid gap-12 rounded-[2px] border border-[#2e2e2e] bg-[#0a0a0a] px-6 py-16 text-[#ededed] sm:px-12 lg:grid-cols-[1fr_1fr] lg:px-16 lg:py-28">
            <div>
              <p className="mb-4 text-sm text-[#a1a1a1]">Your information matters</p>
              <h2 className="text-[40px] leading-none font-[450] tracking-[-0.06em] sm:text-[56px] lg:text-[64px]">Your CV/Resume stays yours.</h2>
              <FileLifecycle className="mt-10 h-auto w-full max-w-[320px]" />
            </div>
            <ul className="space-y-10 self-center">
              {[
                ['Private to your account', 'Database rules let only your signed-in account open or change your CVs.'],
                ['Temporary source files', 'An uploaded original is kept in private storage only while it is read. Then it is deleted, and the deletion is checked.'],
                ['AI only when you ask', 'Basic reading runs on our server. Your file goes to an AI reader only if you tick “Use AI to read my resume”. CV content is never written to logs.'],
                ['Clear processing states', 'The import shows the step it is really on, and says plainly when a file can’t be read.'],
              ].map(([title, text]) => (
                <li key={title}>
                  <h3 className="text-lg font-[450] text-[#ededed]">{title}</h3>
                  <p className="mt-2 text-base leading-6 text-[#a1a1a1]">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 mx-auto grid max-w-[1448px] gap-10 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_2fr] lg:py-36">
          <h2 className={chapterHeading}>Questions</h2>
          <div className="divide-y divide-border border-y border-border">
            {FAQ.map(([q, a], i) => (
              <details key={q} open={i === 0} className="group">
                <summary className="grid cursor-pointer list-none grid-cols-[2.5rem_1fr_auto] items-start gap-4 px-1 py-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <span className="font-mono text-sm leading-8 text-numbering">{String(i + 1).padStart(2, '0')}</span>
                  <span className="text-lg leading-8 sm:text-xl">{q}</span>
                  <ChevronDownIcon className="mt-2 size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="pb-6 pl-[3.5rem] pr-8 text-base leading-6 text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing call */}
        <section className="mx-auto max-w-[1448px] px-4 py-28 text-center sm:px-6 lg:py-[200px]">
          <h2 className={cn(chapterHeading, 'mx-auto max-w-3xl')}>Make your next CV/Resume a clearer one.</h2>
          <p className="mx-auto mt-6 max-w-md text-lg leading-7 text-muted-foreground">
            Start with a blank page or bring your current CV/Resume. The next edit is yours.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <LinkButton href="/login" className={capsule}>Create your CV/Resume</LinkButton>
            <LinkButton href="#main" variant="outline" className={cn(capsule, 'bg-card')}>Back to product</LinkButton>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto grid max-w-[1448px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">Build a CV/Resume that moves you forward.</p>
            <ThemeToggle className="mt-6 sm:hidden" />
          </div>
          {FOOTER.map(([group, links]) => (
            <nav key={group} aria-label={group}>
              <h2 className="text-sm font-medium">{group}</h2>
              <ul className="mt-3 space-y-2">
                {links.map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">{label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mx-auto flex max-w-[1448px] flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-6 text-xs text-muted-foreground sm:px-6">
          <span>© 2026 Ordalincv created by <a href="https://azrulspace.com">azrulspace.com</a></span>
          <span className="flex items-center gap-2 font-mono text-status">
            <span className="size-1.5 rounded-full bg-status" aria-hidden /> Ordalincv v{pkg.version}
          </span>
        </div>
      </footer>
    </div>
  );
}

function Showcase({ id, heading, body, points, demo, reverse = false }: {
  id?: string; heading: string; body: string; points: string[]; demo: React.ReactNode; reverse?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-20 mx-auto max-w-[1448px] px-4 py-20 sm:px-6 lg:py-28">
      <h2 className={cn(chapterHeading, 'max-w-3xl')}>{heading}</h2>
      <div className={cn('mt-11 grid items-center gap-10 lg:grid-cols-[minmax(0,2.75fr)_minmax(0,1fr)]', reverse && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,2.75fr)]')}>
        <div className={cn('relative rounded-[2px] border border-panel-edge bg-background p-4 sm:p-8', reverse && 'lg:order-2')}>
          {demo}
          <Dissolve />
        </div>
        <div className={cn(reverse && 'lg:order-1')}>
          <p className="text-2xl leading-8 font-[450] tracking-[-0.04em]">{body}</p>
          <ul className="mt-10 space-y-3">
            {points.map(point => (
              <li key={point} className="flex gap-2.5 text-sm leading-5">
                <ArrowRightIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

const FAQ: [string, string][] = [
  ['Can I start from a blank CV?', 'Yes. Choose “Start from scratch” to open an empty CV with the core sections ready to fill in.'],
  ['Can I upload an existing CV?', 'Yes. Upload a PDF or Word (.docx) file of up to 10 MB and 10 pages. Ordalincv reads it and opens the result in the editor.'],
  ['Can Ordalincv read a scanned PDF?', 'Only when AI reading is available and you tick “Use AI to read my resume”. Without it, the import tells you the scanned file can’t be read, and you can start from scratch instead.'],
  ['Can I edit information after importing?', 'Yes. Imported information opens in the resume builder with a review note, so you can check and change every section.'],
  ['Can I change the order of my CV sections?', 'Yes. You can reorder sections, entries within a section and bullet points within an entry, with a mouse, touch or the keyboard. Personal Information always stays first.'],
  ['Will my CV preview turn dark when I use Dark Mode?', 'No. The app can be light or dark, while the CV preview stays a white paper page, and the PDF and DOCX files never change with the theme.'],
  ['Does the system write achievements or metrics for me?', 'No. Import only copies what is in your file, and anything the AI returns that isn’t in the file is removed. Writing tips explain how to describe your real experience; they never insert text.'],
  ['What happens to an uploaded original file?', 'It is stored privately while it is read, then deleted as soon as the import finishes, whether it succeeds or fails, and the deletion is checked. Only the CV details are kept.'],
];

const FOOTER: [string, [string, string][]][] = [
  ['Product', [['Create your CV', '/login'], ['Import a CV', '#product'], ['Features', '#features']]],
  ['Resources', [['How it works', '#how-it-works'], ['Writing tips', '#writing-tips'], ['FAQ', '#faq']]],
  ['Account', [['Log in', '/login']]],
];
