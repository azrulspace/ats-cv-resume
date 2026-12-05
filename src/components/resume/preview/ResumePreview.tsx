'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ZoomInIcon, ZoomOutIcon, RotateCcwIcon } from 'lucide-react';
import DocumentRenderer, { pageSizeOf } from './DocumentRenderer';
import type { Resume } from '@/types/resume';

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.5;
const PADDING_PX = 24; // p-6 around the pages

export default function ResumePreview({ resume }: { resume: Resume }) {
  // null = fit the page to the panel width (default); a number = the user's own zoom.
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [panelWidth, setPanelWidth] = useState(0);
  const [pages, setPages] = useState(1);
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
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-border bg-background sticky top-0 z-10">
        <Button variant="ghost" size="icon-sm" onClick={() => step(-0.1)} aria-label="Zoom out">
          <ZoomOutIcon />
        </Button>
        <span className="text-xs text-muted-foreground w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon-sm" onClick={() => step(0.1)} aria-label="Zoom in">
          <ZoomInIcon />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={() => setManualZoom(null)} title="Fit to width" aria-label="Fit to width">
          <RotateCcwIcon />
        </Button>
        <span className="ml-auto pr-2 text-xs text-muted-foreground" data-testid="page-count" aria-live="polite">
          {pages} {pages === 1 ? 'page' : 'pages'} · {resume.page_size === 'A4' ? 'A4' : 'US Letter'}
        </span>
      </div>
      <div ref={panelRef} className="flex-1 overflow-auto bg-muted/40 p-6">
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
