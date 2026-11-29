import type { drizzle } from 'drizzle-orm/node-postgres';

export const DB = 'DB';
export type Database = ReturnType<typeof drizzle>;
