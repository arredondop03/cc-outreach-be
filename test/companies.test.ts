import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCompany, deleteCompany, needsDb, useApp } from './helpers.js';

const { request, asUser } = useApp();
const id = crypto.randomUUID();

test('company routes require a session', async () => {
  for (const [method, path] of [
    ['GET', '/companies'],
    ['POST', '/companies'],
    ['GET', `/companies/${id}`],
    ['PATCH', `/companies/${id}`],
    ['POST', `/companies/${id}/archive`],
  ] as const) {
    assert.equal((await request(path, { method })).status, 401, `${method} ${path}`);
  }
});

test('an empty company PATCH changes nothing', async () => {
  const { UpdateCompany } = await import('../src/routes/companies.js');
  assert.deepEqual(UpdateCompany.parse({}), {});
});

test('invalid input is a 400', async () => {
  assert.equal((await asUser('POST', '/companies', { name: '' })).status, 400);
  assert.equal((await asUser('GET', '/companies/not-a-uuid')).status, 400);
  const companyWithoutStatus = { name: 'x', domain: 'x', role: 'fe', linkedinUrl: 'https://example.com/x' };
  assert.equal((await asUser('POST', '/companies', companyWithoutStatus)).status, 400);
});

test('unknown company is a 404, duplicate is a 409', needsDb, async () => {
  const company = await createCompany();
  try {
    assert.equal((await asUser('GET', `/companies/${id}`)).status, 404);
    const { name, domain, role, status, linkedinUrl } = company;
    assert.equal((await asUser('POST', '/companies', { name, domain, role, status, linkedinUrl })).status, 409);
  } finally {
    await deleteCompany(company.id);
  }
});
