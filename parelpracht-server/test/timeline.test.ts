import { describe, it, expect } from 'vitest';
import { loginAs, anonAgent } from './agent';
import { createCompany } from './factories/company';
import { createContactLogEntry } from './factories/contactLog';
import { createFollowUp } from './factories/followUp';
import { createUser } from './factories/user';
import { ContactLogType } from '../src/entity/enums/ContactLogType';
import { Roles } from '../src/entity/enums/Roles';
import { TimelineItemKind } from '../src/entity/enums/TimelineItemKind';
import { timeToYearDayTime } from '../src/helpers/timestamp';
import type { TimelineItem } from '../src/services/TimelineService';

const UPCOMING = '/api/timeline/upcoming';
const PAST = '/api/timeline/past';

const textOf = (item: TimelineItem) => item.followUp?.description ?? item.contactLogEntry?.notes;

describe('Timeline: roles', () => {
  it.each([
    [Roles.GENERAL, 200],
    [Roles.ADMIN, 200],
    [Roles.AUDIT, 200],
    [Roles.FINANCIAL, 401],
    [Roles.SIGNEE, 401],
  ])('%s: %i', async (role, status) => {
    const { agent } = await loginAs([role]);

    await agent.get(UPCOMING).expect(status);
    await agent.get(PAST).expect(status);
  });

  it('rejects an anonymous caller (401)', async () => {
    const anon = await anonAgent();

    await anon.get(UPCOMING).expect(401);
    await anon.get(PAST).expect(401);
  });
});

describe('Timeline: upcoming (GET /timeline/upcoming)', () => {
  it('returns all open follow-ups, overdue and future, earliest first', async () => {
    const { user } = await createUser();
    const add = (description: string, date: string, completedAt: Date | null = null) =>
      createFollowUp({ description, date, completedAt, completedById: completedAt && user.id });
    await add('future', '2099-01-01');
    await add('overdue', '2020-01-01');
    await add('completed', '2020-01-01', new Date('2026-01-01T12:00:00Z'));
    await add('also future', '2098-01-01');
    await createContactLogEntry();
    const { agent } = await loginAs([Roles.GENERAL]);

    const res = await agent.get(UPCOMING).expect(200);

    expect(res.body.map(textOf)).toEqual(['overdue', 'also future', 'future']);
  });

  it('returns the company by id and name', async () => {
    const company = await createCompany({ name: 'Timeline BV' });
    const { id } = await createFollowUp({ companyId: company.id, date: '2026-05-06' });
    const { agent } = await loginAs([Roles.AUDIT]);

    const res = await agent.get(UPCOMING).expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ kind: TimelineItemKind.FOLLOW_UP, date: '2026-05-06', followUp: { id } });
    expect(res.body[0].company).toEqual({ id: company.id, name: 'Timeline BV' });
    expect(res.body[0]).not.toHaveProperty('contactLogEntry');
  });

  it('filters on company and assignee', async () => {
    const { agent, user } = await loginAs([Roles.GENERAL]);
    const { id: companyId } = await createCompany();
    const both = await createFollowUp({ companyId, assignedToId: user.id, date: '2026-01-01' });
    const company = await createFollowUp({ companyId, date: '2026-01-02' });
    const assignee = await createFollowUp({ assignedToId: user.id, date: '2026-01-03' });
    await createFollowUp();
    const get = async (query: object) =>
      (await agent.get(UPCOMING).query(query).expect(200)).body.map((item: TimelineItem) => item.followUp!.id);

    expect(await get({ companyId })).toEqual([both.id, company.id]);
    expect(await get({ assignedToId: user.id })).toEqual([both.id, assignee.id]);
    expect(await get({ companyId, assignedToId: user.id })).toEqual([both.id]);
  });
});

describe('Timeline: past (GET /timeline/past)', () => {
  async function createHistory(companyId: number) {
    const { user } = await createUser();
    const log = (notes: string, contactDate: string, createdAt: string) =>
      createContactLogEntry({ companyId, notes, contactDate, createdAt: new Date(createdAt) });
    const complete = (description: string, completedAt: string) =>
      createFollowUp({ companyId, description, completedAt: new Date(completedAt), completedById: user.id });

    await log('1 March', '2026-03-01', '2026-03-01T10:00:00Z');
    await complete('2 March', '2026-03-02T10:00:00Z');
    await log('3 March, logged first', '2026-03-03', '2026-03-03T10:00:00Z');
    await complete('3 March, completed second', '2026-03-03T11:00:00Z');
    await log('3 March, logged last', '2026-03-03', '2026-03-03T12:00:00Z');
    await log('28 February, logged late', '2026-02-28', '2026-03-05T10:00:00Z');
    await complete('4 March', '2026-03-04T10:00:00Z');
  }

  const newestFirst = [
    '4 March',
    '3 March, logged last',
    '3 March, completed second',
    '3 March, logged first',
    '2 March',
    '1 March',
    '28 February, logged late',
  ];

  it('merges log entries and completed follow-ups, newest first', async () => {
    const { id: companyId } = await createCompany({ name: 'Timeline BV' });
    await createHistory(companyId);
    await createFollowUp({ companyId });
    const { agent } = await loginAs([Roles.AUDIT]);

    const { body } = await agent.get(PAST).expect(200);

    expect(body.list.map(textOf)).toEqual(newestFirst);
    expect(body.count).toBe(7);
    expect(body.list[0]).toMatchObject({
      kind: TimelineItemKind.FOLLOW_UP,
      date: '2026-03-04',
      company: { id: companyId, name: 'Timeline BV' },
    });
    expect(body.list[1]).toMatchObject({
      kind: TimelineItemKind.CONTACT_LOG,
      date: '2026-03-03',
      company: { id: companyId, name: 'Timeline BV' },
    });
  });

  it.each([1, 2, 3, 5])('returns every item exactly once in pages of %i', async (take) => {
    await createHistory((await createCompany()).id);
    const { agent } = await loginAs([Roles.GENERAL]);

    const texts: unknown[] = [];
    for (let skip = 0; skip < newestFirst.length; skip += take) {
      const { body } = await agent.get(PAST).query({ skip, take }).expect(200);
      expect(body.count).toBe(newestFirst.length);
      texts.push(...body.list.map(textOf));
    }

    expect(texts).toEqual(newestFirst);
  });

  it('puts a log entry that is written after completing a follow-up above it', async () => {
    const { id, companyId } = await createFollowUp();
    const { agent } = await loginAs([Roles.GENERAL]);

    const { body: completed } = await agent.post(`/api/follow-up/${id}/complete`).expect(200);
    await agent
      .post(`/api/company/${companyId}/contact-log`)
      .send({
        contactDate: timeToYearDayTime(new Date(completed.completedAt)),
        type: ContactLogType.EMAIL,
        notes: 'Sent the brochure',
      })
      .expect(200);

    const { body } = await agent.get(PAST).expect(200);
    expect(body.list.map((item: TimelineItem) => item.kind)).toEqual([
      TimelineItemKind.CONTACT_LOG,
      TimelineItemKind.FOLLOW_UP,
    ]);
  });

  it('filters on company', async () => {
    const { id: companyId } = await createCompany();
    await createHistory(companyId);
    const other = await createContactLogEntry();
    const { agent } = await loginAs([Roles.GENERAL]);

    const { body } = await agent.get(PAST).query({ companyId: other.companyId }).expect(200);

    expect(body.list.map(textOf)).toEqual([other.notes]);
    expect(body.count).toBe(1);
  });

  it('still shows the names of deleted users', async () => {
    const { user } = await createUser({}, [Roles.GENERAL]);
    const { companyId } = await createContactLogEntry({ createdById: user.id });
    await createFollowUp({
      companyId,
      createdById: user.id,
      completedAt: new Date('2026-03-01T12:00:00Z'),
      completedById: user.id,
    });
    const { agent } = await loginAs([Roles.ADMIN]);
    const name = { id: user.id, name: user.fullName() };

    await agent.delete(`/api/user/${user.id}`).expect(204);

    const { body } = await agent.get(PAST).expect(200);
    expect(body.list[0].followUp).toMatchObject({ createdBy: name, completedBy: name });
    expect(body.list[1].contactLogEntry.createdBy).toEqual(name);
  });

  it.each([{ skip: -1 }, { take: 0 }, { take: 101 }, { take: 'all' }])('rejects %o (400)', async (query) => {
    const { agent } = await loginAs([Roles.GENERAL]);
    await agent.get(PAST).query(query).expect(400);
  });
});
