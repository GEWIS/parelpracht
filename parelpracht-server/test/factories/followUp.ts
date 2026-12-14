import { faker } from '@faker-js/faker';
import { getDataSource } from '../db';
import { FollowUp } from '../../src/entity/FollowUp';
import { createCompany } from './company';
import { createUser } from './user';

export async function createFollowUp(overrides: Partial<FollowUp> = {}): Promise<FollowUp> {
  const ds = await getDataSource();
  const repo = ds.getRepository(FollowUp);
  return repo.save(
    repo.create({
      date: '2026-03-01',
      description: faker.lorem.sentence(),
      ...overrides,
      companyId: overrides.companyId ?? (await createCompany()).id,
      createdById: overrides.createdById ?? (await createUser()).user.id,
    }),
  );
}
