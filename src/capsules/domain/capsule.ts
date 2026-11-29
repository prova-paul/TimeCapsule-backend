export const CATEGORIES = ['personal', 'celebration', 'relationship', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Columns an Owner may write on a Draft (spec: Client-writable columns are limited). */
export interface DraftFields {
  title?: string | null;
  category?: Category | null;
  customLabel?: string | null;
  openingDate?: string | null;
}
