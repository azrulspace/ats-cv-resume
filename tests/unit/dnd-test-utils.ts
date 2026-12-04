import { fireEvent } from '@testing-library/react';

/**
 * jsdom has no layout, so dnd-kit can't measure anything. Give every sortable item
 * (any element with data-testid) a 40px-tall box based on its position among its siblings.
 */
export function stubLayout() {
  const original = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const item = this.closest('[data-testid]') as HTMLElement | null;
    if (!item?.parentElement) {
      // Containers (the list itself, the page): big enough to hold every item.
      return { x: 0, y: 0, top: 0, left: 0, right: 300, bottom: 1000, width: 300, height: 1000, toJSON: () => ({}) } as DOMRect;
    }
    const index = [...item.parentElement.children].indexOf(item);
    const top = index * 40;
    return { x: 0, y: top, top, left: 0, right: 300, bottom: top + 36, width: 300, height: 36, toJSON: () => ({}) } as DOMRect;
  };
  return () => { Element.prototype.getBoundingClientRect = original; };
}

/** Keyboard drag exactly as a user does it: Space on the handle, arrows, Space to drop. */
export async function keyboardMove(handle: HTMLElement, steps: number, settle: () => Promise<void>) {
  handle.focus();
  fireEvent.keyDown(handle, { code: 'Space', key: ' ' });
  await settle();
  const code = steps < 0 ? 'ArrowUp' : 'ArrowDown';
  for (let i = 0; i < Math.abs(steps); i++) {
    fireEvent.keyDown(document.activeElement ?? handle, { code, key: code });
    await settle();
  }
  fireEvent.keyDown(document.activeElement ?? handle, { code: 'Space', key: ' ' });
  await settle();
}
