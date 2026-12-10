'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useResumeStore } from '@/lib/store/resumeStore';
import { Button } from '@/components/ui/button';
import { ZoomInIcon, ZoomOutIcon, MoveHorizontalIcon, TriangleAlertIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import DocumentRenderer, { pageSizeOf } from './DocumentRenderer';
import type { Resume } from '@/types/resume';
import { useI18n } from '@/components/i18n/I18nProvider';

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.5;
const PADDING_PX = 24; // p-6 around the pages

export default function ResumePreview({ resume }: { resume: Resume }) {
  const { t, f, plural } = useI18n();
  const pp = t.editor.previewPanel;
  // null = fit the page to the panel width (default); a number = the user's own zoom.
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [panelWidth, setPanelWidth] = useState(0);
  const [pages, setLocalPages] = useState(1);
  const setPreviewPages = useResumeStore(s => s.setPreviewPages);
  const setPages = useCallback((n: number) => { setLocalPages(n); setPreviewPages(n); }, [setPreviewPages]);
  const [docSize, setDocSize] = useState({ width: 0, height: 0 });
  const panelRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);

  const page = pageSizeOf(resume);
  const fitZoom = panelWidth > 0
    ? Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (panelWidth - 2 * PADDING_PX) / page.width))
    : 0.65;
  const zoom = manualZoom ?? fitZoom;
  const step = (delta: number) =>
    setManualZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, parseFloat((zoom + delta).toFixed(1)))));

  // Panel width (for "fit") and the unscaled size of the pages (so the scroll area matches the zoom).
  useEffect(() => {
    const panel = panelRef.current;
    const doc = docRef.current;
    if (!panel || !doc || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      setPanelWidth(panel.clientWidth);
      setDocSize({ width: doc.offsetWidth, height: doc.offsetHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(panel);
    ro.observe(doc);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="flex flex-col h-full">
      <div className="sticky top-0 z-10 flex items-center gap-1 border-b border-border bg-background px-2 py-1.5">
        <Button variant="ghost" size="icon-sm" onClick={() => step(-0.1)} aria-label={pp.zoomOut}>
          <ZoomOutIcon />
        </Button>
        <button
          type="button"
          onClick={() => setManualZoom(null)}
          title={pp.reset}
          aria-label={f(pp.zoomLabel, { zoom: Math.round(zoom * 100) })}
          className="w-12 rounded-md py-1 text-center text-xs tabular-nums text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {Math.round(zoom * 100)}%
        </button>
        <Button variant="ghost" size="icon-sm" onClick={() => step(0.1)} aria-label={pp.zoomIn}>
          <ZoomInIcon />
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setManualZoom(null)} aria-label={pp.fit} aria-pressed={manualZoom === null} className="ml-1 gap-1.5 text-muted-foreground">
          <MoveHorizontalIcon className="size-3.5" /> {pp.fitShort}
        </Button>
        <span
          className={cn('ml-auto flex items-center gap-1.5 pr-2 text-xs', pages > 2 ? 'text-warning' : 'text-text-tertiary')}
          data-testid="page-count"
          aria-live="polite"
        >
          {pages > 2 && <TriangleAlertIcon className="size-3.5" aria-hidden />}
          {plural(pages, pp.pages)} · {resume.page_size === 'A4' ? 'A4' : t.editor.usLetter}
          {pages > 2 && <span> · {pp.recommended}</span>}
        </span>
      </div>
      <div ref={panelRef} className="flex-1 overflow-auto bg-preview-canvas p-6">
        <div
          className="relative mx-auto"
          style={{ width: docSize.width * zoom || undefined, height: docSize.height * zoom || undefined }}
        >
          <div
            ref={docRef}
            className="absolute top-0 left-0"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
          >
            <DocumentRenderer resume={resume} onPageCount={setPages} />
          </div>
        </div>
      </div>
    </div>
  );
}
