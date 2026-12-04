/** Pure list helpers shared by every sortable list. They never mutate their input. */

export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function removeAt<T>(list: readonly T[], index: number): T[] {
  return list.filter((_, i) => i !== index);
}

export function replaceAt<T>(list: readonly T[], index: number, value: T): T[] {
  return list.map((item, i) => (i === index ? value : item));
}

/** Moves every item that matches `isPinned` to the front, keeping the relative order of the rest. */
export function pinFirst<T>(list: readonly T[], isPinned: (item: T) => boolean): T[] {
  return [...list.filter(isPinned), ...list.filter(item => !isPinned(item))];
}
