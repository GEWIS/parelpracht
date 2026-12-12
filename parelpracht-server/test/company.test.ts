import { describe, it, expect } from 'vitest';
import { loginAs, anonAgent } from './agent';
import { getDataSource } from './db';
import { createCompany } from './factories/company';
import { createContact } from './factories/contact';
import { addContractStatus, addProductInstance, addProductInstanceStatus, createContract } from './factories/contract';
import { createInvoice } from './factories/invoice';
import type { Company } from '../src/entity/Company';
import { ContractActivity } from '../src/entity/activity/ContractActivity';
import { ProductInstanceActivity } from '../src/entity/activity/ProductInstanceActivity';
import { ActivityType } from '../src/entity/enums/ActivityType';
import { Roles } from '../src/entity/enums/Roles';
import { CompanyStatus } from '../src/entity/enums/CompanyStatus';
import { ContractStatus } from '../src/entity/enums/ContractStatus';
import { ProductInstanceStatus } from '../src/entity/enums/ProductActivityStatus';
import type { CompanyParams } from '../src/services/CompanyService';

function companyPayload(overrides: Partial<CompanyParams> = {}): CompanyParams {
  return {
    name: 'Test Company BV',
    addressStreet: 'Teststraat 1',
    addressPostalCode: '5612AZ',
    addressCity: 'Eindhoven',
    addressCountry: 'Netherlands',
    ...overrides,
  };
}

async function createCompanyWithContract(name: string, statuses?: ContractStatus[]) {
  await createInsightsContract(await createCompany({ name }), statuses);
}

async function createInsightsContract(company: Company, statuses: ContractStatus[] = [ContractStatus.CREATED]) {
  const { contract, user } = await createContract({ company });
  const product = await addProductInstance(contract.id);
  for (const status of statuses) {
    await addContractStatus(contract.id, user.id, status);
  }
  await addProductInstanceStatus(product.id, user.id);
}

describe('CompanyController', () => {
  describe('POST /api/company/table (list)', () => {
    it('returns { list, count } and respects pagination', async () => {
      await createCompany({ name: 'Alpha Co' });
      await createCompany({ name: 'Beta Co' });
      await createCompany({ name: 'Gamma Co' });
      const { agent } = await loginAs();

      const res = await agent.post('/api/company/table').send({ skip: 0, take: 2 }).expect(200);

      expect(res.body).toHaveProperty('list');
      expect(res.body).toHaveProperty('count');
      expect(Array.isArray(res.body.list)).toBe(true);
      expect(res.body.count).toBe(3);
      expect(res.body.list).toHaveLength(2);
    });

    it('filters with a search term', async () => {
      await createCompany({ name: 'Searchable Unique Name' });
      await createCompany({ name: 'Something Else' });
      const { agent } = await loginAs();

      const res = await agent.post('/api/company/table').send({ search: 'Searchable' }).expect(200);

      expect(res.body.count).toBe(1);
      expect(res.body.list[0].name).toBe('Searchable Unique Name');
    });
  });

  describe('POST /api/company/extensive (insights)', () => {
    const sorting = { column: 'companyName', direction: 'ASC' };
    const names = (res: { body: { list: { name: string }[] } }) => res.body.list.map(({ name }) => name);

    async function createInstance(startDate?: string) {
      const ds = await getDataSource();
      const { contract, company, user } = await createContract();
      const invoiceId = startDate
        ? (await createInvoice({ company, createdBy: user, overrides: { startDate: new Date(startDate) } })).invoice.id
        : undefined;
      const instance = await addProductInstance(contract.id, { invoiceId });
      const status = { type: ActivityType.STATUS, descriptionDutch: '', descriptionEnglish: '', createdById: user.id };
      await ds
        .getRepository(ContractActivity)
        .save({ ...status, contractId: contract.id, subType: ContractStatus.CONFIRMED });
      await ds
        .getRepository(ProductInstanceActivity)
        .save({ ...status, productInstanceId: instance.id, subType: ProductInstanceStatus.DELIVERED });
      return company.id;
    }

    it('returns every company exactly once across pages', async () => {
      await createCompanyWithContract('Alpha Co');
      await createCompanyWithContract('Beta Co');
      await createCompanyWithContract('Gamma Co');
      const { agent } = await loginAs();

      const first = await agent.post('/api/company/extensive').send({ sorting, skip: 0, take: 2 }).expect(200);
      const second = await agent.post('/api/company/extensive').send({ sorting, skip: 2, take: 2 }).expect(200);

      expect(first.body.count).toBe(3);
      expect(names(first)).toEqual(['Alpha Co', 'Beta Co']);
      expect(names(second)).toEqual(['Gamma Co']);
    });

    it.each([
      ['ASC', ['Alpha Co', 'Beta Co'], ['Gamma Co']],
      ['DESC', ['Gamma Co', 'Beta Co'], ['Alpha Co']],
    ])('sorts by name across pages (%s)', async (direction, firstPage, secondPage) => {
      await createCompanyWithContract('Gamma Co');
      await createCompanyWithContract('Alpha Co');
      await createCompanyWithContract('Beta Co');
      const { agent } = await loginAs();
      const params = { sorting: { column: 'companyName', direction }, take: 2 };

      const first = await agent
        .post('/api/company/extensive')
        .send({ ...params, skip: 0 })
        .expect(200);
      const second = await agent
        .post('/api/company/extensive')
        .send({ ...params, skip: 2 })
        .expect(200);

      expect(names(first)).toEqual(firstPage);
      expect(names(second)).toEqual(secondPage);
    });

    it('keeps the contracts of companies with the same name together', async () => {
      const [one, two] = [await createCompany({ name: 'Same Co' }), await createCompany({ name: 'Same Co' })];
      for (const company of [one, two, one]) {
        await createInsightsContract(company);
      }
      const { agent } = await loginAs();

      const res = await agent.post('/api/company/extensive').send({ sorting, skip: 0, take: 10 }).expect(200);

      expect(res.body.list.map(({ id }: { id: number }) => id)).toEqual([one.id, two.id]);
      expect(res.body.list[0].contracts).toHaveLength(2);
    });

    it('returns all companies when take is omitted', async () => {
      await createCompanyWithContract('Alpha Co');
      await createCompanyWithContract('Beta Co');
      const { agent } = await loginAs();

      const res = await agent.post('/api/company/extensive').send({ sorting, skip: 0 }).expect(200);

      expect(names(res)).toEqual(['Alpha Co', 'Beta Co']);
    });

    it('fills pages with companies whose current contract status matches the filter', async () => {
      await createCompanyWithContract('Alpha Co', [ContractStatus.CREATED, ContractStatus.PROPOSED]);
      await createCompanyWithContract('Beta Co');
      const { agent } = await loginAs();

      const res = await agent
        .post('/api/company/extensive')
        .send({ sorting, filters: [{ column: 'status2', values: [ContractStatus.CREATED] }], skip: 0, take: 1 })
        .expect(200);

      expect(res.body.count).toBe(1);
      expect(names(res)).toEqual(['Beta Co']);
    });

    it.each([
      { name: 'one financial year', values: [2025], expected: ['2025'] },
      { name: 'multiple financial years', values: [2025, 2026], expected: ['2025', '2026'] },
      { name: 'not invoiced', values: [-1], expected: ['none'] },
      { name: 'not invoiced or a financial year', values: [-1, 2025], expected: ['2025', 'none'] },
    ])('filters on $name', async ({ values, expected }) => {
      const companies: Record<string, number> = {
        '2025': await createInstance('2025-03-01'),
        '2026': await createInstance('2025-09-01'),
        none: await createInstance(),
      };
      const { agent } = await loginAs();

      const res = await agent
        .post('/api/company/extensive')
        .send({
          sorting: { column: 'companyName', direction: 'ASC' },
          skip: 0,
          take: 100,
          filters: [{ column: 'invoiced', values }],
        })
        .expect(200);

      const expectedIds = expected.map((key) => companies[key]).sort();
      expect(res.body.list.map((c: { id: number }) => c.id).sort()).toEqual(expectedIds);
      expect(res.body.count).toBe(expected.length);
      expect(res.body.extra.nrOfProducts).toBe(expected.length);
    });

    it.each(['invoiced', 'companyId', 'productId'])('rejects non-numeric values for %s', async (column) => {
      const { agent } = await loginAs();

      await agent
        .post('/api/company/extensive')
        .send({
          sorting: { column: 'companyName', direction: 'ASC' },
          skip: 0,
          take: 100,
          filters: [{ column, values: ["2025') OR ('1' = '1"] }],
        })
        .expect(400);
    });
  });

  describe('GET /api/company/{id}', () => {
    it('returns a single company with its relations', async () => {
      const company = await createCompany({ name: 'Get Me BV' });
      const { agent } = await loginAs();

      const res = await agent.get(`/api/company/${company.id}`).expect(200);

      expect(res.body.id).toBe(company.id);
      expect(res.body.name).toBe('Get Me BV');
      expect(Array.isArray(res.body.contacts)).toBe(true);
      expect(Array.isArray(res.body.invoices)).toBe(true);
    });

    it('returns 404 for an unknown id', async () => {
      const { agent } = await loginAs();

      const res = await agent.get('/api/company/999999').expect(404);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('POST /api/company (create)', () => {
    it('creates a company and returns it', async () => {
      const { agent } = await loginAs();

      const res = await agent
        .post('/api/company')
        .send(companyPayload({ name: 'Created Co', status: CompanyStatus.ACTIVE }))
        .expect(200);

      expect(res.body.id).toBeGreaterThan(0);
      expect(res.body.name).toBe('Created Co');
      expect(res.body.addressCity).toBe('Eindhoven');
      expect(res.body.status).toBe(CompanyStatus.ACTIVE);
    });

    it('rejects a payload missing the required name (400)', async () => {
      const { agent } = await loginAs();

      const { name, ...withoutName } = companyPayload();
      const res = await agent.post('/api/company').send(withoutName).expect(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('PUT /api/company/{id} (update)', () => {
    it('updates a company (full valid body) and returns the new values', async () => {
      const company = await createCompany({ name: 'Before Name' });
      const { agent } = await loginAs();

      const res = await agent
        .put(`/api/company/${company.id}`)
        .send(companyPayload({ name: 'After Name', addressCity: 'Amsterdam' }))
        .expect(200);

      expect(res.body.id).toBe(company.id);
      expect(res.body.name).toBe('After Name');
      expect(res.body.addressCity).toBe('Amsterdam');
    });
  });

  describe('email and vatNumber', () => {
    it('persists both fields on create', async () => {
      const { agent } = await loginAs();

      const res = await agent
        .post('/api/company')
        .send(companyPayload({ email: 'info@testcompany.nl', vatNumber: 'NL123456789B01' }))
        .expect(200);

      expect(res.body.email).toBe('info@testcompany.nl');
      expect(res.body.vatNumber).toBe('NL123456789B01');
    });

    it('defaults both fields to an empty string when omitted', async () => {
      const { agent } = await loginAs();

      const res = await agent.post('/api/company').send(companyPayload()).expect(200);

      expect(res.body.email).toBe('');
      expect(res.body.vatNumber).toBe('');
    });

    it('updates both fields', async () => {
      const company = await createCompany({ email: 'old@testcompany.nl', vatNumber: 'NL123456789B01' });
      const { agent } = await loginAs();

      const res = await agent
        .put(`/api/company/${company.id}`)
        .send(companyPayload({ email: 'new@testcompany.nl', vatNumber: 'NL987654321B01' }))
        .expect(200);

      expect(res.body.email).toBe('new@testcompany.nl');
      expect(res.body.vatNumber).toBe('NL987654321B01');
    });

    it('rejects a malformed email address (400)', async () => {
      const { agent } = await loginAs();

      const res = await agent
        .post('/api/company')
        .send(companyPayload({ email: 'not-an-email' }))
        .expect(400);
      expect(res.body).toHaveProperty('error');
    });

    it('rejects a VAT number that is not Dutch (400)', async () => {
      const { agent } = await loginAs();

      const res = await agent
        .post('/api/company')
        .send(companyPayload({ vatNumber: 'DE123456789' }))
        .expect(400);
      expect(res.body).toHaveProperty('error');
    });

    it('normalizes a padded email and a spaced, lowercase VAT number', async () => {
      const { agent } = await loginAs();

      const res = await agent
        .post('/api/company')
        .send(companyPayload({ email: '  info@testcompany.nl  ', vatNumber: 'nl 123456789 b01' }))
        .expect(200);

      expect(res.body.email).toBe('info@testcompany.nl');
      expect(res.body.vatNumber).toBe('NL123456789B01');
    });
  });

  describe('DELETE /api/company/{id}', () => {
    it('deletes an empty company and returns 204', async () => {
      const company = await createCompany();
      const { agent } = await loginAs();

      await agent.delete(`/api/company/${company.id}`).expect(204);

      await agent.get(`/api/company/${company.id}`).expect(404);
    });

    it('refuses to delete a company that still has contacts (400)', async () => {
      const company = await createCompany();
      await createContact({ companyId: company.id });
      const { agent } = await loginAs();

      const res = await agent.delete(`/api/company/${company.id}`).expect(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('permissions', () => {
    it('rejects anonymous access to the company table (401)', async () => {
      const anon = await anonAgent();
      await anon.post('/api/company/table').send({}).expect(401);
    });

    it('rejects create for a user without the ADMIN role (401)', async () => {
      const { agent } = await loginAs([Roles.GENERAL]);

      await agent.post('/api/company').send(companyPayload()).expect(401);
    });

    it('allows an ADMIN to create a company', async () => {
      const { agent } = await loginAs([Roles.ADMIN]);

      await agent
        .post('/api/company')
        .send(companyPayload({ name: 'Admin Made' }))
        .expect(200);
    });

    it('rejects the table for a user lacking all required roles (401)', async () => {
      const { agent } = await loginAs([Roles.SIGNEE]);

      await agent.post('/api/company/table').send({}).expect(401);
    });
  });
});
