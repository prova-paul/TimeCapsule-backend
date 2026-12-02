export const CATEGORIES = ['personal', 'celebration', 'relationship', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Columns an Owner may write on a Draft (spec: Client-writable columns are limited). */
export interface DraftFields {
  title?: string | null;
  category?: Category | null;
  customLabel?: string | null;
  openingDate?: string | null;
  /** HH:MM on the Opening Date in the Owner's Home Time Zone; null = midnight (ADR-0017). */
  openingTime?: string | null;
}
