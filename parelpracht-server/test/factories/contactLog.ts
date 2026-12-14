import { faker } from '@faker-js/faker';
import { getDataSource } from '../db';
import { CompanyContactLog } from '../../src/entity/CompanyContactLog';
import { ContactLogType } from '../../src/entity/enums/ContactLogType';
import { createCompany } from './company';
import { createUser } from './user';

export async function createContactLogEntry(overrides: Partial<CompanyContactLog> = {}): Promise<CompanyContactLog> {
  const ds = await getDataSource();
  const repo = ds.getRepository(CompanyContactLog);
  return repo.save(
    repo.create({
      contactDate: '2026-01-15',
      type: ContactLogType.EMAIL,
      notes: faker.lorem.sentence(),
      ...overrides,
      companyId: overrides.companyId ?? (await createCompany()).id,
      createdById: overrides.createdById ?? (await createUser()).user.id,
    }),
  );
}
