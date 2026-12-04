import { describe, it, expect } from 'vitest';
import { moveItem, pinFirst, removeAt, replaceAt } from '@/lib/listOps';

describe('listOps', () => {
  const list = ['A', 'B', 'C', 'D'];
  it('moves an item down and up', () => {
    expect(moveItem(list, 0, 2)).toEqual(['B', 'C', 'A', 'D']);
    expect(moveItem(list, 3, 0)).toEqual(['D', 'A', 'B', 'C']);
  });
  it('ignores out-of-range or no-op moves and never mutates', () => {
    expect(moveItem(list, 1, 1)).toEqual(list);
    expect(moveItem(list, -1, 2)).toEqual(list);
    expect(moveItem(list, 0, 9)).toEqual(list);
    expect(list).toEqual(['A', 'B', 'C', 'D']);
  });
  it('removes and replaces by index', () => {
    expect(removeAt(list, 1)).toEqual(['A', 'C', 'D']);
    expect(replaceAt(list, 2, 'X')).toEqual(['A', 'B', 'X', 'D']);
  });
  it('pins matching items first, keeping the order of the rest', () => {
    expect(pinFirst(['B', 'P', 'C'], x => x === 'P')).toEqual(['P', 'B', 'C']);
  });
});
