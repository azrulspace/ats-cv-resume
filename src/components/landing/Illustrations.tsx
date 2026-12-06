/**
 * Original Ordalincv illustrations (inline SVG, no third-party artwork).
 * The paper inside illustrations stays white in both themes, like the real resume preview.
 */

const INK = '#171717';

/** Hero: a resume sheet being structured, with alignment marks and a folded corner revealing a blueprint grid. */
export function StructuredPage({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 480" className={className} role="img" aria-labelledby="hero-art-title hero-art-desc">
      <title id="hero-art-title">A CV page taking shape</title>
      <desc id="hero-art-desc">A white sheet with a name, section headings and text lines, alignment marks around it, and a folded corner that reveals a blue engineering grid.</desc>
      <defs>
        <linearGradient id="bp-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#52aeff" />
          <stop offset="1" stopColor="#0072f5" />
        </linearGradient>
        <pattern id="bp-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0H0V12" fill="none" stroke="#ffffff" strokeOpacity=".28" strokeWidth=".8" />
        </pattern>
        <radialGradient id="halo" cx=".5" cy=".45" r=".55">
          <stop offset="0" stopColor="var(--surface)" stopOpacity=".95" />
          <stop offset="1" stopColor="var(--surface)" stopOpacity="0" />
        </radialGradient>
        <filter id="ground" x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <clipPath id="sheet-clip">
          <path d="M110 70h200v260l-60 60H110Z" />
        </clipPath>
      </defs>

      <ellipse cx="210" cy="230" rx="200" ry="210" fill="url(#halo)" />
      <ellipse cx="212" cy="418" rx="112" ry="10" fill="#000" opacity=".18" filter="url(#ground)" />

      {/* Alignment and measurement marks */}
      <g stroke="var(--numbering)" strokeWidth="1" fill="none" opacity=".7">
        <path d="M96 70h-14M110 56v-14M324 70h14M310 56v-14M96 390h-14M110 404v14" />
        <path d="M74 70v320" strokeDasharray="2 4" />
        <path d="M70 70h8M70 390h8" />
      </g>
      <text x="66" y="234" fill="var(--numbering)" fontSize="9" fontFamily="var(--font-geist-mono), monospace" textAnchor="middle" transform="rotate(-90 66 234)">A4 · 297 mm</text>

      {/* Blueprint layer under the fold */}
      <path d="M250 330h60v60h-60Z" fill="url(#bp-fill)" />
      <path d="M250 330h60v60h-60Z" fill="url(#bp-grid)" />

      {/* The sheet (paper: always white) */}
      <g clipPath="url(#sheet-clip)">
        <rect x="110" y="70" width="200" height="320" fill="#ffffff" />
        <rect x="140" y="102" width="92" height="9" rx="2" fill={INK} />
        <rect x="140" y="118" width="60" height="5" rx="2" fill={INK} opacity=".35" />
        <rect x="140" y="131" width="140" height="1.5" fill={INK} />
        {[150, 214, 290].map((y, i) => (
          <g key={y}>
            <rect x="140" y={y} width={i === 1 ? 58 : 46} height="5" rx="1.5" fill={INK} opacity=".85" />
            <rect x="140" y={y + 9} width="140" height=".8" fill={INK} opacity=".5" />
          </g>
        ))}
        {[166, 175, 184, 193, 230, 239, 248, 257, 266, 306, 315, 324].map((y, i) => (
          <rect key={y} x={i % 4 === 0 ? 140 : 146} y={y} width={[128, 118, 134, 96][i % 4]} height="3.2" rx="1.6" fill={INK} opacity=".22" />
        ))}
      </g>
      {/* Sheet edge */}
      <path d="M110 70h200v260l-60 60H110Z" fill="none" stroke="#e6e6e6" />
      {/* Folded flap */}
      <path d="M310 330 250 390l6-48Z" fill="#ebebeb" />
      <path d="M310 330l-54 12-6 48Z" fill="#ffffff" stroke="#e6e6e6" strokeWidth=".8" />

      {/* One section lifted slightly off the page: the structure being arranged */}
      <g>
        <path d="M326 214v52" stroke="var(--blueprint-deep)" strokeWidth="1.2" />
        <path d="M322 214h8M322 266h8" stroke="var(--blueprint-deep)" strokeWidth="1.2" />
        <text x="336" y="244" fill="var(--blueprint-deep)" fontSize="9" fontFamily="var(--font-geist-mono), monospace">section</text>
      </g>
    </svg>
  );
}

/** Four-stage workflow as a fine-line diagram. */
export function WorkflowLine({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1000 40" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d="M0 20H1000" stroke="var(--panel-edge)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d="M0 20H250" stroke="var(--foreground)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Trust chapter: upload → read → resume created → original deleted. Drawn for the dark inset. */
export function FileLifecycle({ className }: { className?: string }) {
  const steps = ['Upload', 'Read', 'Resume created', 'Original deleted'];
  return (
    <svg viewBox="0 0 320 300" className={className} role="img" aria-labelledby="life-title">
      <title id="life-title">An uploaded file is read, turned into your resume, and then deleted.</title>
      <path d="M40 40V256" stroke="#2e2e2e" strokeWidth="1" />
      <path d="M40 40V184" stroke="#ededed" strokeWidth="1" />
      {steps.map((label, i) => {
        const y = 40 + i * 72;
        const last = i === steps.length - 1;
        return (
          <g key={label}>
            <circle cx="40" cy={y} r="6" fill={last ? '#0a0a0a' : '#ededed'} stroke={last ? '#52aeff' : '#ededed'} strokeDasharray={last ? '2 2' : undefined} />
            <rect x="64" y={y - 16} width={last ? 176 : 150} height="32" rx="6" fill="#111111" stroke="#2e2e2e" />
            <text x="78" y={y + 4} fill={last ? '#52aeff' : '#ededed'} fontSize="13" fontFamily="var(--font-geist-sans), sans-serif">{label}</text>
          </g>
        );
      })}
    </svg>
  );
}
