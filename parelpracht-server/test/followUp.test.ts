import { describe, it, expect } from 'vitest';
import { loginAs, anonAgent } from './agent';
import { getDataSource } from './db';
import { createCompany } from './factories/company';
import { createContact } from './factories/contact';
import { createContactLogEntry } from './factories/contactLog';
import { createContract } from './factories/contract';
import { createFollowUp } from './factories/followUp';
import { createUser } from './factories/user';
import { Contract } from '../src/entity/Contract';
import { FollowUp } from '../src/entity/FollowUp';
import { Roles } from '../src/entity/enums/Roles';
import type { FollowUpParams } from '../src/services/FollowUpService';

function followUpPayload(overrides: Record<string, unknown> = {}) {
  const params: FollowUpParams = { date: '2026-09-01', description: 'Send the career fair brochure' };
  return { ...params, ...overrides };
}

async function findFollowUp(id: number) {
  const ds = await getDataSource();
  return ds.getRepository(FollowUp).findOneBy({ id });
}

describe('Follow-up: roles', () => {
  it.each([
    [Roles.GENERAL, 200, 204],
    [Roles.ADMIN, 200, 204],
    [Roles.AUDIT, 401, 401],
    [Roles.FINANCIAL, 401, 401],
    [Roles.SIGNEE, 401, 401],
  ])('%s: add, edit, complete and reopen %i, delete %i', async (role, write, remove) => {
    const { agent, user } = await loginAs([role]);
    const { id, companyId } = await createFollowUp({ createdById: user.id });
    const url = `/api/follow-up/${id}`;

    await agent.post('/api/follow-up').send(followUpPayload({ companyId })).expect(write);
    await agent.put(url).send(followUpPayload()).expect(write);
    await agent.post(`${url}/complete`).expect(write);
    await agent.post(`${url}/reopen`).expect(write);
    await agent.delete(url).expect(remove);
  });

  it('rejects an anonymous caller (401)', async () => {
    const { id, companyId } = await createFollowUp();
    const anon = await anonAgent();
    const url = `/api/follow-up/${id}`;

    await anon.post('/api/follow-up').send(followUpPayload({ companyId })).expect(401);
    await anon.put(url).send(followUpPayload()).expect(401);
    await anon.post(`${url}/complete`).expect(401);
    await anon.post(`${url}/reopen`).expect(401);
    await anon.delete(url).expect(401);
  });
});

describe('Follow-up: add (POST /follow-up)', () => {
  it('stores all fields with the logged-in user as author', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { user: assignee } = await createUser({}, [Roles.GENERAL]);
    const { id: contactId, companyId } = await createContact();
    const { id: contactLogEntryId } = await createContactLogEntry({ companyId });

    const res = await agent
      .post('/api/follow-up')
      .send(
        followUpPayload({
          description: '  First line\nSecond line \n',
          companyId,
          contactId,
          contactLogEntryId,
          assignedToId: assignee.id,
        }),
      )
      .expect(200);

    expect(res.body).toMatchObject({
      date: '2026-09-01',
      description: 'First line\nSecond line',
      companyId,
      contactId,
      contactLogEntryId,
      assignedTo: { id: assignee.id, name: assignee.fullName() },
      createdBy: { id: user.id, name: user.fullName() },
    });
    expect(res.body).not.toHaveProperty('completedAt');
    expect(res.body).not.toHaveProperty('completedBy');
  });

  it.each(['2020-01-01', '2099-12-31'])('accepts only the required fields, with date %s', async (date) => {
    const { id: companyId } = await createCompany();
    const { agent } = await loginAs([Roles.GENERAL]);

    const res = await agent.post('/api/follow-up').send(followUpPayload({ companyId, date })).expect(200);

    expect(res.body.date).toBe(date);
    expect(res.body).not.toHaveProperty('contactId');
    expect(res.body).not.toHaveProperty('contactLogEntryId');
    expect(res.body).not.toHaveProperty('assignedTo');
  });

  it.each([
    ['a date that does not exist', { date: '2026-02-30' }],
    ['a date with a time', { date: '2026-02-03T12:00:00Z' }],
    ['a missing date', { date: undefined }],
    ['a blank description', { description: ' \n ' }],
    ['an author', { createdById: 1 }],
    ['a completion date', { completedAt: '2026-02-03T12:00:00Z' }],
    ['an unknown contact', { contactId: 999999 }],
    ['an unknown log entry', { contactLogEntryId: 999999 }],
    ['an unknown assignee', { assignedToId: 999999 }],
  ])('rejects %s (400)', async (_, overrides) => {
    const { id: companyId } = await createCompany();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent
      .post('/api/follow-up')
      .send(followUpPayload({ companyId, ...overrides }))
      .expect(400);
  });

  it('rejects a contact and a log entry of another company (400)', async () => {
    const { id: companyId } = await createCompany();
    const contact = await createContact();
    const entry = await createContactLogEntry();
    const { agent } = await loginAs([Roles.GENERAL]);

    await agent
      .post('/api/follow-up')
      .send(followUpPayload({ companyId, contactId: contact.id }))
      .expect(400);
    await agent
      .post('/api/follow-up')
      .send(followUpPayload({ companyId, contactLogEntryId: entry.id }))
      .expect(400);
  });

  it('rejects an assignee without the general role (400)', async () => {
    const { id: companyId } = await createCompany();
    const { user: financial } = await createUser({}, [Roles.FINANCIAL, Roles.ADMIN]);
    const { agent } = await loginAs([Roles.GENERAL]);

    await agent
      .post('/api/follow-up')
      .send(followUpPayload({ companyId, assignedToId: financial.id }))
      .expect(400);
  });

  it('rejects a deleted user as assignee (400)', async () => {
    const { id: companyId } = await createCompany();
    const { user: deleted } = await createUser({}, [Roles.GENERAL]);
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/user/${deleted.id}`).expect(204);
    await agent
      .post('/api/follow-up')
      .send(followUpPayload({ companyId, assignedToId: deleted.id }))
      .expect(400);
  });

  it('returns 404 for an unknown company', async () => {
    const { agent } = await loginAs([Roles.GENERAL]);
    await agent
      .post('/api/follow-up')
      .send(followUpPayload({ companyId: 999999 }))
      .expect(404);
  });
});

describe('Follow-up: edit (PUT /follow-up/{id})', () => {
  it('replaces all fields, but keeps the company and the log entry it came from', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { id: contactId, companyId } = await createContact();
    const { id: contactLogEntryId } = await createContactLogEntry({ companyId });
    const { id } = await createFollowUp({
      companyId,
      contactId,
      contactLogEntryId,
      assignedToId: user.id,
      createdById: user.id,
    });

    const res = await agent.put(`/api/follow-up/${id}`).send(followUpPayload()).expect(200);

    expect(res.body).toMatchObject({ id, companyId, contactLogEntryId, ...followUpPayload() });
    expect(await findFollowUp(id)).toMatchObject({
      ...followUpPayload(),
      companyId,
      contactLogEntryId,
      contactId: null,
      assignedToId: null,
    });
  });

  it('sets and changes the contact person and assignee', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { id: companyId } = await createCompany();
    const firstContact = await createContact({ companyId });
    const secondContact = await createContact({ companyId });
    const { user: firstAssignee } = await createUser({}, [Roles.GENERAL]);
    const { user: secondAssignee } = await createUser({}, [Roles.GENERAL]);
    const { id } = await createFollowUp({ companyId, createdById: user.id });
    const url = `/api/follow-up/${id}`;

    const setRes = await agent
      .put(url)
      .send(followUpPayload({ contactId: firstContact.id, assignedToId: firstAssignee.id }))
      .expect(200);
    expect(setRes.body).toMatchObject({
      contactId: firstContact.id,
      assignedTo: { id: firstAssignee.id, name: firstAssignee.fullName() },
    });

    const changeRes = await agent
      .put(url)
      .send(followUpPayload({ contactId: secondContact.id, assignedToId: secondAssignee.id }))
      .expect(200);
    expect(changeRes.body).toMatchObject({
      contactId: secondContact.id,
      assignedTo: { id: secondAssignee.id, name: secondAssignee.fullName() },
    });
    expect(await findFollowUp(id)).toMatchObject({ contactId: secondContact.id, assignedToId: secondAssignee.id });
  });

  it('rejects changing the company (400)', async () => {
    const { agent, user } = await loginAs([Roles.ADMIN]);
    const { id } = await createFollowUp({ createdById: user.id });
    const { id: companyId } = await createCompany();

    await agent.put(`/api/follow-up/${id}`).send(followUpPayload({ companyId })).expect(400);
  });

  it('rejects someone who is not the author, also when they are the assignee (403)', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const followUp = await createFollowUp({ assignedToId: user.id });

    await agent.put(`/api/follow-up/${followUp.id}`).send(followUpPayload()).expect(403);

    expect((await findFollowUp(followUp.id))!.description).toBe(followUp.description);
  });

  it('keeps the original author when an admin edits the follow-up', async () => {
    const { user: author } = await createUser({}, [Roles.GENERAL]);
    const { id } = await createFollowUp({ createdById: author.id });
    const { agent } = await loginAs([Roles.ADMIN]);

    const res = await agent.put(`/api/follow-up/${id}`).send(followUpPayload()).expect(200);

    expect(res.body.description).toBe(followUpPayload().description);
    expect(res.body.createdBy.id).toBe(author.id);
  });

  it('only checks the role of a newly chosen assignee', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { user: current } = await createUser({}, [Roles.FINANCIAL]);
    const { user: other } = await createUser({}, [Roles.FINANCIAL]);
    const { id } = await createFollowUp({ assignedToId: current.id, createdById: user.id });
    const url = `/api/follow-up/${id}`;

    await agent
      .put(url)
      .send(followUpPayload({ assignedToId: current.id }))
      .expect(200);
    await agent
      .put(url)
      .send(followUpPayload({ assignedToId: other.id }))
      .expect(400);
  });

  it('rejects a contact of another company (400)', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { id } = await createFollowUp({ createdById: user.id });
    const contact = await createContact();

    await agent
      .put(`/api/follow-up/${id}`)
      .send(followUpPayload({ contactId: contact.id }))
      .expect(400);
  });
});

describe('Follow-up: complete and reopen', () => {
  it('lets someone who is not the author complete and reopen it', async () => {
    const { id } = await createFollowUp();
    const { agent, user } = await loginAs([Roles.GENERAL]);

    const completed = await agent.post(`/api/follow-up/${id}/complete`).expect(200);
    expect(completed.body.completedBy).toEqual({ id: user.id, name: user.fullName() });
    expect(completed.body).toHaveProperty('completedAt');

    const reopened = await agent.post(`/api/follow-up/${id}/reopen`).expect(200);
    expect(reopened.body).not.toHaveProperty('completedAt');
    expect(reopened.body).not.toHaveProperty('completedBy');
    expect(await findFollowUp(id)).toMatchObject({ completedAt: null, completedById: null });
  });

  it('leaves the original date and user in place when it is already completed', async () => {
    const { user: first } = await createUser({}, [Roles.GENERAL]);
    const completedAt = new Date('2026-02-01T12:00:00Z');
    const { id } = await createFollowUp({ completedAt, completedById: first.id });
    const { agent } = await loginAs([Roles.ADMIN]);

    const res = await agent.post(`/api/follow-up/${id}/complete`).expect(200);

    expect(res.body.completedAt).toBe(completedAt.toISOString());
    expect(res.body.completedBy.id).toBe(first.id);
  });

  it('leaves an already open follow-up open when reopening it', async () => {
    const { id } = await createFollowUp();
    const { agent } = await loginAs([Roles.GENERAL]);

    const res = await agent.post(`/api/follow-up/${id}/reopen`).expect(200);

    expect(res.body.id).toBe(id);
    expect(res.body).not.toHaveProperty('completedAt');
    expect(res.body).not.toHaveProperty('completedBy');
    expect(await findFollowUp(id)).toMatchObject({ completedAt: null, completedById: null });
  });
});

describe('Follow-up: delete (DELETE /follow-up/{id})', () => {
  it('rejects someone who is not the author, also when they are the assignee (403)', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { id } = await createFollowUp({ assignedToId: user.id });

    await agent.delete(`/api/follow-up/${id}`).expect(403);

    expect(await findFollowUp(id)).not.toBeNull();
  });

  it('lets an admin delete the follow-up of someone else', async () => {
    const { id } = await createFollowUp();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/follow-up/${id}`).expect(204);

    expect(await findFollowUp(id)).toBeNull();
  });
});

it('Follow-up: returns 404 for an unknown follow-up', async () => {
  const { agent } = await loginAs([Roles.ADMIN]);
  const url = '/api/follow-up/999999';

  await agent.put(url).send(followUpPayload()).expect(404);
  await agent.post(`${url}/complete`).expect(404);
  await agent.post(`${url}/reopen`).expect(404);
  await agent.delete(url).expect(404);
});

describe('Follow-up: transferring assignments', () => {
  it('moves only the open follow-ups of the user, and keeps their author', async () => {
    const { user: from } = await createUser({}, [Roles.GENERAL]);
    const { user: to } = await createUser({}, [Roles.GENERAL]);
    const { user: other } = await createUser({}, [Roles.GENERAL]);
    const open = await createFollowUp({ assignedToId: from.id, createdById: from.id });
    const completed = await createFollowUp({
      assignedToId: from.id,
      completedAt: new Date('2026-02-01T12:00:00Z'),
      completedById: from.id,
    });
    const unrelated = await createFollowUp({ assignedToId: other.id });
    const unassigned = await createFollowUp();
    const { contract } = await createContract({ assignedTo: from });
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.post(`/api/user/${from.id}/assignments`).send({ toUserId: to.id }).expect(204);

    expect(await findFollowUp(open.id)).toMatchObject({ assignedToId: to.id, createdById: from.id });
    expect((await findFollowUp(completed.id))!.assignedToId).toBe(from.id);
    expect((await findFollowUp(unrelated.id))!.assignedToId).toBe(other.id);
    expect((await findFollowUp(unassigned.id))!.assignedToId).toBeNull();
    const ds = await getDataSource();
    expect((await ds.getRepository(Contract).findOneByOrFail({ id: contract.id })).assignedToId).toBe(to.id);
  });
});

describe('Follow-up: deleting related entities', () => {
  it('keeps the follow-up without its contact person and log entry when those are deleted', async () => {
    const { id: contactId, companyId } = await createContact();
    const { id: contactLogEntryId } = await createContactLogEntry({ companyId });
    const { id } = await createFollowUp({ companyId, contactId, contactLogEntryId });
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/company/${companyId}/contact-log/${contactLogEntryId}`).expect(204);
    expect(await findFollowUp(id)).toMatchObject({ contactId, contactLogEntryId: null });

    await agent.delete(`/api/contact/${contactId}`).expect(204);
    expect(await findFollowUp(id)).toMatchObject({ contactId: null });
  });

  it('still shows the names of deleted users', async () => {
    const { user } = await createUser({}, [Roles.GENERAL]);
    const { id } = await createFollowUp({ createdById: user.id, assignedToId: user.id });
    const { agent } = await loginAs([Roles.ADMIN]);
    const name = { id: user.id, name: user.fullName() };

    await agent.delete(`/api/user/${user.id}`).expect(204);

    const open = await agent.get('/api/timeline/upcoming').expect(200);
    expect(open.body[0].followUp).toMatchObject({ id, createdBy: name, assignedTo: name });
    const edited = await agent
      .put(`/api/follow-up/${id}`)
      .send(followUpPayload({ assignedToId: user.id }))
      .expect(200);
    expect(edited.body).toMatchObject({ createdBy: name, assignedTo: name });
  });

  it('deletes the follow-ups together with the company', async () => {
    const { id, companyId } = await createFollowUp();
    const other = await createFollowUp();
    const { agent } = await loginAs([Roles.ADMIN]);

    await agent.delete(`/api/company/${companyId}`).expect(204);

    expect(await findFollowUp(id)).toBeNull();
    expect(await findFollowUp(other.id)).not.toBeNull();
  });
});

describe('Follow-up: GDPR export', () => {
  it('contains follow-ups the user wrote, completed or is assigned to', async () => {
    const { agent, user } = await loginAs([Roles.ADMIN]);
    const company = await createCompany({ name: 'Follow-up Only BV' });
    const completedAt = new Date('2026-02-01T12:00:00Z');
    const add = (date: string, overrides: Partial<FollowUp>) =>
      createFollowUp({ companyId: company.id, date, ...overrides });
    await add('2026-01-01', { createdById: user.id });
    await add('2026-01-02', { assignedToId: user.id });
    await add('2026-01-03', { completedAt, completedById: user.id });
    await add('2026-01-04', {});
    await createFollowUp();

    const res = await agent.get(`/api/user/${user.id}/dump`).expect(200);

    expect(res.body.companies).toHaveLength(1);
    expect(res.body.companies[0].name).toBe('Follow-up Only BV');
    expect(res.body.companies[0].followUps).toMatchObject([
      { date: '2026-01-01', createdByYou: true, assignedToYou: false, completedByYou: false },
      { date: '2026-01-02', createdByYou: false, assignedToYou: true, completedByYou: false },
      { date: '2026-01-03', createdByYou: false, assignedToYou: false, completedByYou: true },
    ]);
    expect(res.body.companies[0].followUps[2].completedAt).toBe(completedAt.toISOString());
  });
});
