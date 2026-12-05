// Page breaks in the live preview: lines are never cut, headings move with the line after them.
import { describe, it, expect } from 'vitest';
import { computePageStarts } from '@/components/resume/preview/DocumentRenderer';

const b = (top: number, height: number, keep = false) => ({ top, bottom: top + height, keep });

describe('preview page breaks', () => {
  it('one page when everything fits', () => {
    expect(computePageStarts([b(0, 100), b(100, 100)], 500)).toEqual([0]);
    expect(computePageStarts([], 500)).toEqual([0]);
  });
  it('a line that does not fit starts the next page (never cut in half)', () => {
    expect(computePageStarts([b(0, 200), b(200, 200), b(400, 200)], 500)).toEqual([0, 400]);
  });
  it('a section heading and entry title move to the next page with their first line', () => {
    const blocks = [b(0, 300), b(310, 20, true), b(330, 20, true), b(350, 30, true), b(380, 200)];
    expect(computePageStarts(blocks, 500)).toEqual([0, 310]);
  });
  it('fills several pages', () => {
    const blocks = Array.from({ length: 30 }, (_, i) => b(i * 100, 90));
    const starts = computePageStarts(blocks, 500);
    expect(starts).toEqual([0, 500, 1000, 1500, 2000, 2500]);
  });
  it('a block taller than a page is cut at the page end instead of looping', () => {
    expect(computePageStarts([b(0, 1200)], 500)).toEqual([0, 500, 1000]);
  });
  it('a heading at the top of a page stays there even if its content is huge', () => {
    expect(computePageStarts([b(0, 20, true), b(20, 1000)], 500)).toEqual([0, 500, 1000]);
  });
});
