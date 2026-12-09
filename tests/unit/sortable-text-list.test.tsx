// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { render } from './i18n-test-utils';
import { useState } from 'react';
import SortableTextList from '@/components/resume/dnd/SortableTextList';
import { keyboardMove, stubLayout } from './dnd-test-utils';

let latest: string[] = [];
function Harness({ initial, minItems = 1 }: { initial: string[]; minItems?: number }) {
  const [values, setValues] = useState(initial);
  const change = (next: string[]) => { latest = next; setValues(next); };
  return (
    <SortableTextList label="Responsibilities" values={values} onChange={change} itemName="bullet" placeholder="..." minItems={minItems} />
  );
}
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });
const inputs = () => screen.getAllByRole('textbox') as HTMLInputElement[];

let restore: () => void;
beforeEach(() => { restore = stubLayout(); });
afterEach(() => { cleanup(); restore(); });

describe('bullet list (level 3 drag and drop)', () => {
  it('moves a bullet with the keyboard and keeps storage a plain string[]', async () => {
    latest = ['A', 'B', 'C'];
    render(<Harness initial={['A', 'B', 'C']} />);
    await keyboardMove(screen.getByRole('button', { name: 'Reorder bullet 3' }), -2, settle);
    expect(latest).toEqual(['C', 'A', 'B']);
    expect(inputs().map(i => i.value)).toEqual(['C', 'A', 'B']);
  });

  it('Escape cancels a keyboard move', async () => {
    latest = ['A', 'B', 'C'];
    render(<Harness initial={['A', 'B', 'C']} />);
    const handle = screen.getByRole('button', { name: 'Reorder bullet 1' });
    handle.focus();
    fireEvent.keyDown(handle, { code: 'Space', key: ' ' });
    await settle();
    fireEvent.keyDown(document.activeElement ?? handle, { code: 'ArrowDown', key: 'ArrowDown' });
    await settle();
    fireEvent.keyDown(document.activeElement ?? handle, { code: 'Escape', key: 'Escape' });
    await settle();
    expect(latest).toEqual(['A', 'B', 'C']);
  });

  it('after a move, typing edits the line you typed in (stable identity)', async () => {
    latest = ['A', 'B', 'C'];
    render(<Harness initial={['A', 'B', 'C']} />);
    await keyboardMove(screen.getByRole('button', { name: 'Reorder bullet 1' }), 2, settle);
    expect(latest).toEqual(['B', 'C', 'A']);
    fireEvent.change(screen.getByRole('textbox', { name: 'Bullet 3' }), { target: { value: 'A edited' } });
    expect(latest).toEqual(['B', 'C', 'A edited']);
  });

  it('deleting removes exactly that line, and the last line cannot be deleted', () => {
    latest = ['A', 'B', 'C'];
    render(<Harness initial={['A', 'B', 'C']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete bullet 2' }));
    expect(latest).toEqual(['A', 'C']);
    expect(inputs().map(i => i.value)).toEqual(['A', 'C']);
    fireEvent.click(screen.getByRole('button', { name: 'Delete bullet 1' }));
    expect(latest).toEqual(['C']);
    expect(screen.getByRole('button', { name: 'Delete bullet 1' })).toHaveProperty('disabled', true);
  });

  it('adding a line appends it and focuses it', async () => {
    latest = ['A'];
    render(<Harness initial={['A']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add bullet' }));
    await settle();
    expect(latest).toEqual(['A', '']);
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Bullet 2' }));
  });

  it('a single line has no drag handle; existing data loads unchanged', () => {
    latest = ['Only one'];
    render(<Harness initial={['Only one']} />);
    expect(screen.queryByRole('button', { name: /Reorder/ })).toBeNull();
    expect(inputs().map(i => i.value)).toEqual(['Only one']);
  });

  it('Enter adds a line right below and focuses it; a line never holds a line break', async () => {
    latest = ['A', 'B'];
    render(<Harness initial={['A', 'B']} />);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Bullet 1' }), { key: 'Enter' });
    await settle();
    expect(latest).toEqual(['A', '', 'B']);
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Bullet 2' }));

    fireEvent.change(screen.getByRole('textbox', { name: 'Bullet 2' }), { target: { value: 'Led a team\n of five' } });
    expect(latest).toEqual(['A', 'Led a team of five', 'B']);
  });

  it('Backspace in an empty line removes it and returns to the previous line', async () => {
    latest = ['A', '', 'B'];
    render(<Harness initial={['A', '', 'B']} />);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Bullet 2' }), { key: 'Backspace' });
    await settle();
    expect(latest).toEqual(['A', 'B']);
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Bullet 1' }));
  });
});
