'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { getResumeFontCSS } from '@/lib/fonts';
import { DOC } from '@/lib/export/documentLayout';
import { DocumentBody, pageSizeOf } from './DocumentRenderer';
import type { Resume } from '@/types/resume';

const MARGIN_PX = Math.round((DOC.margin * 96) / 72);

/**
 * The real first page of a resume, scaled to the card width (dashboard). Paper stays white in
 * every theme; decorative for screen readers (the card title says which resume it is).
 */
export default function DocumentThumbnail({ resume }: { resume: Resume }) {
  const page = pageSizeOf(resume);
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const update = () => setScale(box.clientWidth / page.width);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(box);
    return () => ro.disconnect();
  }, [page.width]);

  return (
    <div ref={boxRef} aria-hidden className="relative w-full overflow-hidden" style={{ aspectRatio: `${page.width} / ${page.height}` }}>
      {scale > 0 && (
        <div
          className="resume-paper pointer-events-none absolute left-0 top-0 origin-top-left select-none"
          style={{
            width: page.width,
            height: page.height,
            padding: MARGIN_PX,
            transform: `scale(${scale})`,
            fontFamily: getResumeFontCSS(resume.font),
            fontSize: '10pt',
            lineHeight: DOC.body.lineHeight,
            color: '#000',
            overflow: 'hidden',
          }}
        >
          <DocumentBody resume={resume} />
        </div>
      )}
    </div>
  );
}
