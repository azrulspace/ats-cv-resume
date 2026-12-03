'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ZoomInIcon, ZoomOutIcon, RotateCcwIcon } from 'lucide-react';
import DocumentRenderer from './DocumentRenderer';
import type { Resume } from '@/types/resume';

export default function ResumePreview({ resume }: { resume: Resume }) {
  const [zoom, setZoom] = useState(0.65);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-border bg-background sticky top-0 z-10">
        <Button variant="ghost" size="icon-sm" onClick={() => setZoom(z => Math.max(0.3, parseFloat((z - 0.1).toFixed(1))))}>
          <ZoomOutIcon />
        </Button>
        <span className="text-xs text-muted-foreground w-10 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon-sm" onClick={() => setZoom(z => Math.min(1.5, parseFloat((z + 0.1).toFixed(1))))}>
          <ZoomInIcon />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={() => setZoom(0.65)} title="Reset zoom">
          <RotateCcwIcon />
        </Button>
      </div>
      <div className="flex-1 overflow-auto bg-muted/40 p-6">
        <div className="flex justify-center">
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease',
              marginBottom: `${(1 - zoom) * -1123}px`,
            }}
          >
            <DocumentRenderer resume={resume} />
          </div>
        </div>
      </div>
    </div>
  );
}
