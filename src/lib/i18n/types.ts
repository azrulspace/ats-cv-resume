/**
 * Shape of a translation: same keys as the English source, any string values.
 * Annotating the Indonesian object with `Messages<typeof en>` makes a missing or extra key
 * a TypeScript error, so a translation can't silently fall behind.
 */
export type Messages<T> = {
  [K in keyof T]: T[K] extends string ? string : T[K] extends readonly string[] ? readonly string[] : Messages<T[K]>;
};
