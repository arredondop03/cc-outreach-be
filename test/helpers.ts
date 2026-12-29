import type { AddressInfo } from 'node:net';
import { after, before } from 'node:test';

// Must be set before the app (and src/env.ts) is imported.
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
// Always overridden, so tests never write to the database in .env. Without TEST_DATABASE_URL nothing connects.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://u:p@localhost:5432/test';
process.env.BETTER_AUTH_SECRET ??= 'test-secret-test-secret-test-secret-123';

export const needsDb = { skip: !process.env.TEST_DATABASE_URL && 'set TEST_DATABASE_URL to run' };

/** Starts the app for the current test file and returns request helpers. */
export function useApp() {
  let server: import('node:http').Server;
  let base: string;

  before(async () => {
    const { auth } = await import('../src/lib/auth.js');
    const getSession = auth.api.getSession;
    // Requests with x-test-user skip login; all others go through the real session check.
    auth.api.getSession = (async (input: { headers: Headers }) =>
      input.headers.has('x-test-user') ? { user: {}, session: {} } : getSession(input)) as typeof getSession;

    const { createApp } = await import('../src/app.js');
    server = createApp().listen(0);
    base = `http://localhost:${(server.address() as AddressInfo).port}`;
  });
  after(async () => {
    server.close();
    const { prisma } = await import('../src/lib/prisma.js');
    await prisma.$disconnect();
  });

  const request = (path: string, init?: RequestInit) => fetch(`${base}${path}`, init);
  const asUser = (method: string, path: string, body?: object) =>
    request(path, {
      method,
      headers: { 'x-test-user': '1', 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  return { request, asUser };
}

/** A company with unique values; the caller deletes it with deleteCompany. */
export async function createCompany() {
  const { prisma } = await import('../src/lib/prisma.js');
  const tag = `test-${crypto.randomUUID()}`;
  return prisma.company.create({
    data: { name: tag, domain: tag, role: 'fe', status: 'active', linkedinUrl: `https://example.com/${tag}` },
  });
}

export async function deleteCompany(id: string) {
  const { prisma } = await import('../src/lib/prisma.js');
  await prisma.contact.deleteMany({ where: { companyId: id } });
  await prisma.company.delete({ where: { id } });
}
