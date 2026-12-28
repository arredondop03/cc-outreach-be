import { prisma } from './prisma.js';

// Raw SQL because the table is copied from Supabase and not managed by Prisma (see README).
// shortcut: columns are untyped, type them when contact search (5.5) needs specific fields.
export function listUnsavedContacts(limit = 50) {
  return prisma.$queryRaw<Record<string, unknown>[]>`
    SELECT * FROM legacy.all_contacts WHERE saved_at IS NULL LIMIT ${limit}`;
}
