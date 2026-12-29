import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCompany, deleteCompany, needsDb, useApp } from './helpers.js';

const { request, asUser } = useApp();
const id = crypto.randomUUID();
const contacts = (companyId: string) => `/companies/${companyId}/contacts`;

test('contact routes require a session', async () => {
  for (const [method, path] of [
    ['GET', contacts(id)],
    ['POST', contacts(id)],
    ['GET', `${contacts(id)}/${id}`],
    ['PATCH', `${contacts(id)}/${id}`],
    ['POST', `${contacts(id)}/${id}/archive`],
  ] as const) {
    assert.equal((await request(path, { method })).status, 401, `${method} ${path}`);
  }
});

test('an empty contact PATCH changes nothing', async () => {
  const { UpdateContact } = await import('../src/routes/contacts.js');
  assert.deepEqual(UpdateContact.parse({}), {});
});

test('invalid input is a 400', async () => {
  assert.equal((await asUser('POST', contacts(id), { name: '' })).status, 400);
  assert.equal((await asUser('POST', contacts(id), { name: 'x', linkedinUrl: 'javascript:alert(1)' })).status, 400);
});

test('wrong company is a 404, duplicates are a 409', needsDb, async () => {
  const company = await createCompany();
  try {
    const email = `${crypto.randomUUID()}@example.com`;
    const created = await asUser('POST', contacts(company.id), { name: 'a', email, status: 'in_sequence' });
    assert.equal(created.status, 201);
    const contact = (await created.json()) as { id: string };

    assert.equal((await asUser('GET', `${contacts(id)}/${contact.id}`)).status, 404);
    assert.equal((await asUser('POST', `${contacts(id)}/${contact.id}/archive`)).status, 404);
    assert.equal((await asUser('POST', contacts(id), { name: 'b' })).status, 404);
    assert.equal((await asUser('POST', contacts(company.id), { name: 'b', email })).status, 409);
    assert.equal((await asUser('POST', contacts(company.id), { name: 'b', status: 'in_sequence' })).status, 409);
  } finally {
    await deleteCompany(company.id);
  }
});

test('archive sets the contact status and cancels only pending follow-ups', needsDb, async () => {
  const { prisma } = await import('../src/lib/prisma.js');
  const company = await createCompany();
  try {
    for (const [before, expected] of [
      ['new', null],
      [null, null],
      ['in_sequence', 'done'],
      ['engaged', 'done'],
      ['done', 'done'],
    ] as const) {
      const followUp = { stepNumber: 1, channel: 'email', dueDate: new Date() } as const;
      const contact = await prisma.contact.create({
        data: {
          name: 'x',
          status: before,
          companyId: company.id,
          followUps: { create: [{ ...followUp, status: 'pending' }, { ...followUp, status: 'completed' }] },
        },
      });

      const res = await asUser('POST', `${contacts(company.id)}/${contact.id}/archive`);
      assert.equal(res.status, 200);
      assert.equal(((await res.json()) as { status: string | null }).status, expected, `from ${before}`);
      const followUps = await prisma.followUp.findMany({ where: { contactId: contact.id } });
      assert.deepEqual(followUps.map((f) => f.status).sort(), ['completed', 'wont_do']);
    }
  } finally {
    await deleteCompany(company.id);
  }
});
