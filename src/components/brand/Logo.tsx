import { cn } from '@/lib/utils';

/**
 * Ordalincv mark: an ink sheet with three text lines and a folded corner that reveals
 * a small blueprint-blue layer. Original artwork (no third-party marks).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-6 shrink-0', className)} aria-hidden="true">
      <path d="M5 2h10l5 5v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" className="fill-foreground" />
      <path d="M15 2v3a2 2 0 0 0 2 2h3Z" fill="var(--blueprint-deep)" />
      <rect x="6.5" y="9.5" width="9" height="1.6" rx=".8" className="fill-background" />
      <rect x="6.5" y="13" width="11" height="1.6" rx=".8" className="fill-background" opacity=".75" />
      <rect x="6.5" y="16.5" width="6.5" height="1.6" rx=".8" className="fill-background" opacity=".5" />
    </svg>
  );
}

export default function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-[15px] font-medium tracking-[-0.02em] text-foreground', className)}>
      <LogoMark />
      Ordalincv
    </span>
  );
}
