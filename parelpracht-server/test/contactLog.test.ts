import { describe, it, expect } from 'vitest';
import { loginAs, anonAgent } from './agent';
import { getDataSource } from './db';
import { createCompany } from './factories/company';
import { createContact } from './factories/contact';
import { createContactLogEntry } from './factories/contactLog';
import { createUser } from './factories/user';
import { CompanyContactLog } from '../src/entity/CompanyContactLog';
import { ContactLogType } from '../src/entity/enums/ContactLogType';
import { Roles } from '../src/entity/enums/Roles';
import { timeToYearDayTime } from '../src/helpers/timestamp';
import type { ContactLogParams } from '../src/services/ContactLogService';

function entryPayload(overrides: Record<string, unknown> = {}) {
  const params: ContactLogParams = {
    contactDate: '2026-02-03',
    type: ContactLogType.PHONE,
    notes: 'Called about the career fair',
  };
  return { ...params, ...overrides };
}

function dayFromNow(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return timeToYearDayTime(date);
}

async function findEntry(id: number) {
  const ds = await getDataSource();
  return ds.getRepository(CompanyContactLog).findOneBy({ id });
}

describe('Contact log: roles', () => {
  it.each([
    [Roles.GENERAL, 200, 200, 204],
    [Roles.ADMIN, 200, 200, 204],
    [Roles.AUDIT, 200, 401, 401],
    [Roles.FINANCIAL, 401, 401, 401],
    [Roles.SIGNEE, 401, 401, 401],
  ])('%s: read %i, add and edit %i, delete %i', async (role, read, write, remove) => {
    const { agent, user } = await loginAs([role]);
    const { id, companyId } = await createContactLogEntry({ createdById: user.id });
    const url = `/api/company/${companyId}/contact-log`;

    await agent.get(url).expect(read);
    await agent.post(url).send(entryPayload()).expect(write);
    await agent.put(`${url}/${id}`).send(entryPayload()).expect(write);
    await agent.delete(`${url}/${id}`).expect(remove);
  });

  it('rejects an anonymous caller (401)', async () => {
    const { id, companyId } = await createContactLogEntry();
    const anon = await anonAgent();
    const url = `/api/company/${companyId}/contact-log`;

    await anon.get(url).expect(401);
    await anon.post(url).send(entryPayload()).expect(401);
    await anon.put(`${url}/${id}`).send(entryPayload()).expect(401);
    await anon.delete(`${url}/${id}`).expect(401);
  });
});

describe('Contact log: read (GET /company/{id}/contact-log)', () => {
  it('sorts by contact date and then by creation time, newest first', async () => {
    const { id: companyId } = await createCompany();
    const add = (notes: string, contactDate: string, createdAt: string) =>
      createContactLogEntry({ companyId, notes, contactDate, createdAt: new Date(createdAt) });
    await add('same day, written first', '2026-03-10', '2026-03-10T10:00:00Z');
    await add('backdated', '2025-11-01', '2026-03-12T10:00:00Z');
    await add('same day, written last', '2026-03-10', '2026-03-11T10:00:00Z');
    await add('most recent', '2026-03-11', '2026-03-11T09:00:00Z');
    const { agent } = await loginAs([Roles.GENERAL]);

    const res = await agent.get(`/api/company/${companyId}/contact-log`).expect(200);

    expect(res.body.map((entry: { notes: string }) => entry.notes)).toEqual([
      'most recent',
      'same day, written last',
      'same day, written first',
      'backdated',
    ]);
  });

  it('only returns the entries of the given company', async () => {
    const entry = await createContactLogEntry();
    await createContactLogEntry();
    const { agent } = await loginAs([Roles.GENERAL]);

    const res = await agent.get(`/api/company/${entry.companyId}/contact-log`).expect(200);

    expect(res.body.map(({ id }: { id: number }) => id)).toEqual([entry.id]);
  });

  it('returns only the id and name of the author', async () => {
    const { user } = await createUser({ firstName: 'Jan', lastNamePreposition: 'van', lastName: 'Dijk' });
    const { companyId } = await createContactLogEntry({ createdById: user.id });
    const { agent } = await loginAs([Roles.GENERAL]);

    const res = await agent.get(`/api/company/${companyId}/contact-log`).expect(200);

    expect(res.body[0].createdBy).toEqual({ id: user.id, name: 'Jan van Dijk' });
  });

  it('returns 404 for an unknown company', async () => {
    const { agent } = await loginAs([Roles.GENERAL]);
    await agent.get('/api/company/999999/contact-log').expect(404);
  });

  it('is not part of the company itself', async () => {
    const { companyId, notes } = await createContactLogEntry();
    const { agent } = await loginAs([Roles.FINANCIAL]);

    const res = await agent.get(`/api/company/${companyId}`).expect(200);

    expect(JSON.stringify(res.body)).not.toContain(notes);
  });
});

describe('Contact log: add (POST /company/{id}/contact-log)', () => {
  it('stores the entry with the logged-in user as author', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const contact = await createContact();
    const url = `/api/company/${contact.companyId}/contact-log`;

    const res = await agent
      .post(url)
      .send(entryPayload({ notes: '  First line\nSecond line \n', contactId: contact.id }))
      .expect(200);

    expect(res.body).toMatchObject({
      contactDate: '2026-02-03',
      type: ContactLogType.PHONE,
      notes: 'First line\nSecond line',
      contactId: contact.id,
      createdBy: { id: user.id, name: user.fullName() },
    });
    expect((await agent.get(url).expect(200)).body).toEqual([res.body]);
  });

  it('accepts an entry of today without a contact person', async () => {
    const { id } = await createCompany();
    const { agent } = await loginAs([Roles.GENERAL]);
    const today = dayFromNow(0);

    const res = await agent
      .post(`/api/company/${id}/contact-log`)
      .send(entryPayload({ contactDate: today }))
      .expect(200);

    expect(res.body.contactDate).toBe(today);
    expect(res.body).not.toHaveProperty('contactId');
  });

  it('rejects a future date (400)', async () => {
    const { id } = await createCompany();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent
      .post(`/api/company/${id}/contact-log`)
      .send(entryPayload({ contactDate: dayFromNow(1) }))
      .expect(400);
  });

  it.each([
    ['a date that does not exist', { contactDate: '2026-02-30' }],
    ['a date with a time', { contactDate: '2026-02-03T12:00:00Z' }],
    ['a missing date', { contactDate: undefined }],
    ['an unknown type', { type: 'PIGEON' }],
    ['blank notes', { notes: ' \n ' }],
    ['an author', { createdById: 1 }],
    ['an unknown contact', { contactId: 999999 }],
  ])('rejects %s (400)', async (_, overrides) => {
    const { id } = await createCompany();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.post(`/api/company/${id}/contact-log`).send(entryPayload(overrides)).expect(400);
  });

  it('rejects a contact of another company (400)', async () => {
    const { id } = await createCompany();
    const contact = await createContact();
    const { agent } = await loginAs([Roles.GENERAL]);

    await agent
      .post(`/api/company/${id}/contact-log`)
      .send(entryPayload({ contactId: contact.id }))
      .expect(400);
  });

  it('returns 404 for an unknown company', async () => {
    const { agent } = await loginAs([Roles.GENERAL]);
    await agent.post('/api/company/999999/contact-log').send(entryPayload()).expect(404);
  });
});

describe('Contact log: edit (PUT /company/{id}/contact-log/{entryId})', () => {
  it('replaces all fields, and removes the contact person when it is left out', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const contact = await createContact();
    const { id, companyId } = await createContactLogEntry({
      companyId: contact.companyId,
      contactId: contact.id,
      createdById: user.id,
    });

    const res = await agent.put(`/api/company/${companyId}/contact-log/${id}`).send(entryPayload()).expect(200);

    expect(res.body).toMatchObject({ id, ...entryPayload() });
    expect(await findEntry(id)).toMatchObject({ ...entryPayload(), contactId: null });
  });

  it('sets and changes the contact person', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { id: companyId } = await createCompany();
    const first = await createContact({ companyId });
    const second = await createContact({ companyId });
    const { id } = await createContactLogEntry({ companyId, createdById: user.id });
    const url = `/api/company/${companyId}/contact-log/${id}`;

    const setRes = await agent
      .put(url)
      .send(entryPayload({ contactId: first.id }))
      .expect(200);
    expect(setRes.body.contactId).toBe(first.id);

    const changeRes = await agent
      .put(url)
      .send(entryPayload({ contactId: second.id }))
      .expect(200);
    expect(changeRes.body.contactId).toBe(second.id);
    expect((await findEntry(id))!.contactId).toBe(second.id);
  });

  it('rejects someone who is not the author (403)', async () => {
    const entry = await createContactLogEntry();
    const { agent } = await loginAs([Roles.GENERAL]);

    await agent.put(`/api/company/${entry.companyId}/contact-log/${entry.id}`).send(entryPayload()).expect(403);

    expect((await findEntry(entry.id))!.notes).toBe(entry.notes);
  });

  it('keeps the original author when an admin edits the entry', async () => {
    const { user: author } = await createUser({}, [Roles.GENERAL]);
    const { id, companyId } = await createContactLogEntry({ createdById: author.id });
    const { agent } = await loginAs([Roles.ADMIN]);

    const res = await agent.put(`/api/company/${companyId}/contact-log/${id}`).send(entryPayload()).expect(200);

    expect(res.body.notes).toBe(entryPayload().notes);
    expect(res.body.createdBy.id).toBe(author.id);
  });

  it('rejects a future date and a contact of another company (400)', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { id, companyId } = await createContactLogEntry({ createdById: user.id });
    const contact = await createContact();
    const url = `/api/company/${companyId}/contact-log/${id}`;

    await agent
      .put(url)
      .send(entryPayload({ contactDate: dayFromNow(1) }))
      .expect(400);
    await agent
      .put(url)
      .send(entryPayload({ contactId: contact.id }))
      .expect(400);
  });

  it('returns 404 for an entry of another company', async () => {
    const { id } = await createContactLogEntry();
    const { id: otherCompanyId } = await createCompany();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.put(`/api/company/${otherCompanyId}/contact-log/${id}`).send(entryPayload()).expect(404);
  });

  it('returns 404 for an unknown entry', async () => {
    const { id: companyId } = await createCompany();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.put(`/api/company/${companyId}/contact-log/999999`).send(entryPayload()).expect(404);
  });
});

describe('Contact log: delete (DELETE /company/{id}/contact-log/{entryId})', () => {
  it('rejects someone who is not the author (403)', async () => {
    const { id, companyId } = await createContactLogEntry();
    const { agent } = await loginAs([Roles.GENERAL]);

    await agent.delete(`/api/company/${companyId}/contact-log/${id}`).expect(403);

    expect(await findEntry(id)).not.toBeNull();
  });

  it('lets an admin delete the entry of someone else', async () => {
    const { id, companyId } = await createContactLogEntry();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/company/${companyId}/contact-log/${id}`).expect(204);

    expect(await findEntry(id)).toBeNull();
  });

  it('returns 404 for an entry of another company', async () => {
    const { id } = await createContactLogEntry();
    const { id: otherCompanyId } = await createCompany();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/company/${otherCompanyId}/contact-log/${id}`).expect(404);

    expect(await findEntry(id)).not.toBeNull();
  });

  it('returns 404 for an unknown entry', async () => {
    const { id: companyId } = await createCompany();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/company/${companyId}/contact-log/999999`).expect(404);
  });
});

describe('Contact log: deleting related entities', () => {
  it('keeps the entry without a contact person when the contact is deleted', async () => {
    const contact = await createContact();
    const { id, companyId } = await createContactLogEntry({ companyId: contact.companyId, contactId: contact.id });
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/contact/${contact.id}`).expect(204);

    const res = await agent.get(`/api/company/${companyId}/contact-log`).expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].id).toBe(id);
    expect(res.body[0]).not.toHaveProperty('contactId');
  });

  it('still shows the name of a deleted author, and lets an admin edit the entry', async () => {
    const { user: author } = await createUser({}, [Roles.GENERAL]);
    const { id, companyId } = await createContactLogEntry({ createdById: author.id });
    const { agent } = await loginAs([Roles.ADMIN]);
    const createdBy = { id: author.id, name: author.fullName() };

    await agent.delete(`/api/user/${author.id}`).expect(204);

    const list = await agent.get(`/api/company/${companyId}/contact-log`).expect(200);
    expect(list.body[0].createdBy).toEqual(createdBy);
    const edited = await agent.put(`/api/company/${companyId}/contact-log/${id}`).send(entryPayload()).expect(200);
    expect(edited.body.createdBy).toEqual(createdBy);
  });

  it('deletes the entries together with the company', async () => {
    const { id, companyId } = await createContactLogEntry();
    const other = await createContactLogEntry();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/company/${companyId}`).expect(204);

    expect(await findEntry(id)).toBeNull();
    expect(await findEntry(other.id)).not.toBeNull();
  });
});

describe('Contact log: GDPR export', () => {
  it('contains only the entries of the user, also for companies without other activity', async () => {
    const { agent, user } = await loginAs([Roles.ADMIN]);
    const company = await createCompany({ name: 'Logged Only BV' });
    const { notes } = await createContactLogEntry({ companyId: company.id, createdById: user.id });
    await createContactLogEntry({ companyId: company.id });
    await createContactLogEntry();

    const res = await agent.get(`/api/user/${user.id}/dump`).expect(200);

    expect(res.body.companies).toHaveLength(1);
    expect(res.body.companies[0].name).toBe('Logged Only BV');
    expect(res.body.companies[0].contactLog).toHaveLength(1);
    expect(res.body.companies[0].contactLog[0]).toMatchObject({
      contactDate: '2026-01-15',
      type: ContactLogType.EMAIL,
      notes,
    });
  });
});
