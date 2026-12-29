import { Router } from 'express';
import { z } from 'zod';

import { ContactStatus } from '../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { registry } from '../openapi.js';

const Contact = z
  .object({
    id: z.uuid(),
    companyId: z.uuid(),
    createdAt: z.iso.datetime(),
    name: z.string(),
    role: z.string().nullable(),
    email: z.string().nullable(),
    linkedinUrl: z.string().nullable(),
    status: z.enum(ContactStatus).nullable(),
    doNotContact: z.boolean(),
    location: z.string().nullable(),
    profileImageUrl: z.string().nullable(),
  })
  .openapi('Contact');

const ContactFields = z.object({
  name: z.string().trim().min(1),
  role: z.string().nullish(),
  email: z.email().nullish(),
  linkedinUrl: z.httpUrl().nullish(),
  status: z.enum(ContactStatus).nullish(),
  doNotContact: z.boolean().optional(),
  location: z.string().nullish(),
  profileImageUrl: z.httpUrl().nullish(),
});

const CreateContact = ContactFields.openapi('CreateContact');
export const UpdateContact = ContactFields.partial().openapi('UpdateContact');
const CompanyParams = z.object({ companyId: z.uuid() });
const ContactParams = CompanyParams.extend({ id: z.uuid() });

const json = (schema: z.ZodType) => ({ 'application/json': { schema } });
const errors = {
  400: { description: 'Validation failed' },
  401: { description: 'Unauthorized' },
  404: { description: 'Company or contact not found' },
  409: { description: 'Email or LinkedIn URL already exists, or the company already has a contact in sequence' },
};
const readErrors = { 400: errors[400], 401: errors[401], 404: errors[404] };

const collection = '/companies/{companyId}/contacts';
const item = `${collection}/{id}`;

registry.registerPath({
  method: 'get', path: collection, summary: 'List contacts of a company',
  request: { params: CompanyParams },
  responses: { 200: { description: 'Contacts', content: json(z.array(Contact)) }, ...readErrors },
});

registry.registerPath({
  method: 'post', path: collection, summary: 'Create a contact',
  request: { params: CompanyParams, body: { content: json(CreateContact) } },
  responses: { 201: { description: 'Created', content: json(Contact) }, ...errors },
});

registry.registerPath({
  method: 'get', path: item, summary: 'Get a contact',
  request: { params: ContactParams },
  responses: { 200: { description: 'Contact', content: json(Contact) }, ...readErrors },
});

registry.registerPath({
  method: 'patch', path: item, summary: 'Update a contact',
  request: { params: ContactParams, body: { content: json(UpdateContact) } },
  responses: { 200: { description: 'Updated', content: json(Contact) }, ...errors },
});

registry.registerPath({
  method: 'post', path: `${item}/archive`, summary: 'Archive a contact',
  request: { params: ContactParams },
  responses: { 200: { description: 'Archived', content: json(Contact) }, ...readErrors },
});

export const contactsRouter = Router();
const collectionRoute = '/companies/:companyId/contacts';
const itemRoute = `${collectionRoute}/:id`;
contactsRouter.use(collectionRoute, requireAuth);

// Get company's contacts, newest first.
contactsRouter.get(collectionRoute, async (req, res) => {
  const { companyId } = CompanyParams.parse(req.params);
  const { contacts } = await prisma.company.findUniqueOrThrow({
    where: { id: companyId },
    select: { contacts: { orderBy: { createdAt: 'desc' } } },
  });
  res.json(contacts);
});

// Create a contact for the company.
contactsRouter.post(collectionRoute, async (req, res) => {
  const { companyId } = CompanyParams.parse(req.params);
  const data = CreateContact.parse(req.body);
  const contact = await prisma.contact.create({
    data: { ...data, company: { connect: { id: companyId } } },
  });
  res.status(201).json(contact);
});

// Get single contact
contactsRouter.get(itemRoute, async (req, res) => {
  const contactInCompany = ContactParams.parse(req.params);
  res.json(await prisma.contact.findUniqueOrThrow({ where: contactInCompany }));
});

// Update contact
contactsRouter.patch(itemRoute, async (req, res) => {
  const contactInCompany = ContactParams.parse(req.params);
  const data = UpdateContact.parse(req.body);
  res.json(await prisma.contact.update({ where: contactInCompany, data }));
});

// Archive contact
contactsRouter.post(`${itemRoute}/archive`, async (req, res) => {
  const contactInCompany = ContactParams.parse(req.params);
  const [_done, _neverContacted, _followUps, contact] = await prisma.$transaction([
    prisma.contact.updateMany({ where: { ...contactInCompany, status: { in: ['in_sequence', 'engaged'] } }, data: { status: 'done' } }),
    prisma.contact.updateMany({ where: { ...contactInCompany, status: 'new' }, data: { status: null } }),
    prisma.followUp.updateMany({ where: { status: 'pending', contact: contactInCompany }, data: { status: 'wont_do' } }),
    prisma.contact.findUniqueOrThrow({ where: contactInCompany }),
  ]);
  res.json(contact);
});
