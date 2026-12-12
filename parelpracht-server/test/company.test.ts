import { describe, it, expect } from 'vitest';
import { loginAs, anonAgent } from './agent';
import { getDataSource } from './db';
import { createCompany } from './factories/company';
import { createContact } from './factories/contact';
import { addContractStatus, addProductInstance, addProductInstanceStatus, createContract } from './factories/contract';
import { createInvoice } from './factories/invoice';
import { createProduct } from './factories/product';
import type { Company } from '../src/entity/Company';
import type { ProductInstance } from '../src/entity/ProductInstance';
import { ContractActivity } from '../src/entity/activity/ContractActivity';
import { ProductInstanceActivity } from '../src/entity/activity/ProductInstanceActivity';
import { ActivityType } from '../src/entity/enums/ActivityType';
import { Roles } from '../src/entity/enums/Roles';
import { CompanyStatus } from '../src/entity/enums/CompanyStatus';
import { ContractStatus } from '../src/entity/enums/ContractStatus';
import { ProductInstanceStatus } from '../src/entity/enums/ProductActivityStatus';
import type { ListOrFilter } from '../src/controllers/ListParams';
import { dateToFinancialYear } from '../src/helpers/timestamp';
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

async function createInsightsContract(
  company: Company,
  statuses: ContractStatus[] = [ContractStatus.CREATED],
  productOverrides: Partial<ProductInstance> = {},
  title?: string,
) {
  const { contract, user } = await createContract({ company, overrides: title ? { title } : {} });
  const product = await addProductInstance(contract.id, productOverrides);
  for (const status of statuses) {
    await addContractStatus(contract.id, user.id, status);
  }
  await addProductInstanceStatus(product.id, user.id);
}

async function createInvoicedContract(name: string, startDate: Date) {
  const company = await createCompany({ name });
  const { invoice } = await createInvoice({ company, overrides: { startDate } });
  await createInsightsContract(company, undefined, { invoiceId: invoice.id });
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
    const filteredNames = async (filters: ListOrFilter[], search?: string) => {
      const { agent } = await loginAs();
      const res = await agent.post('/api/company/extensive').send({ sorting, filters, search, skip: 0 }).expect(200);
      expect(res.body.count).toBe(res.body.list.length);
      expect(res.body.extra.nrOfProducts).toBe(res.body.list.length);
      return names(res);
    };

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

    it('filters on product category', async () => {
      const [events, online] = [await createProduct(), await createProduct()];
      await createInsightsContract(await createCompany({ name: 'Alpha Co' }), undefined, { productId: events.id });
      await createInsightsContract(await createCompany({ name: 'Beta Co' }), undefined, { productId: online.id });
      await createCompanyWithContract('Gamma Co');

      expect(await filteredNames([{ column: 'categoryId', values: [events.categoryId] }])).toEqual(['Alpha Co']);
      expect(await filteredNames([{ column: 'categoryId', values: [events.categoryId, online.categoryId] }])).toEqual([
        'Alpha Co',
        'Beta Co',
      ]);
    });

    it('filters on the date the contract was confirmed, also when it is finished since', async () => {
      const { CREATED, CONFIRMED, FINISHED } = ContractStatus;
      await createCompanyWithContract('Alpha Co', [CREATED, CONFIRMED, FINISHED]);
      await createCompanyWithContract('Beta Co', [CREATED]);
      const day = 24 * 60 * 60 * 1000;
      const [yesterday, tomorrow, later] = [-day, day, 2 * day].map((d) => new Date(Date.now() + d).toISOString());

      expect(await filteredNames([{ column: 'confirmedDate', values: [yesterday, tomorrow] }])).toEqual(['Alpha Co']);
      expect(await filteredNames([{ column: 'confirmedDate', values: [tomorrow, later] }])).toEqual([]);
    });

    it('filters on invoice date, including the start and excluding the end of the period', async () => {
      const [start, end] = [new Date(2024, 2, 1), new Date(2024, 3, 1)];
      await createInvoicedContract('Alpha Co', new Date(start.getTime() - 1000));
      await createInvoicedContract('Beta Co', start);
      await createInvoicedContract('Gamma Co', new Date(end.getTime() - 1000));
      await createInvoicedContract('Delta Co', end);
      await createCompanyWithContract('Epsilon Co');

      expect(
        await filteredNames([{ column: 'invoiceDate', values: [start.toISOString(), end.toISOString()] }]),
      ).toEqual(['Beta Co', 'Gamma Co']);
    });

    it.each([
      ['company name', 'alpha', ['Alpha Co']],
      ['contract title', 'sponsor', ['Beta Co']],
      ['English product name', 'LUNCH', ['Alpha Co']],
      ['Dutch product name', 'bedrijfs', ['Beta Co']],
      ['words from different fields', ' lecture  alpha ', ['Alpha Co']],
      ['words that never match together', 'lecture beta', []],
      ['quotes', `O'Neill "Data"`, [`O'Neill "Data" :search0`]],
      ['nothing but spaces', '  ', ['Alpha Co', 'Beta Co', `O'Neill "Data" :search0`]],
    ])('searches on %s', async (_, search, expected) => {
      const lecture = await createProduct({ nameEnglish: 'Lunch lecture', nameDutch: 'Lunchlezing' });
      const visit = await createProduct({ nameEnglish: 'Company visit', nameDutch: 'Bedrijfsbezoek' });
      const alpha = await createCompany({ name: 'Alpha Co' });
      const beta = await createCompany({ name: 'Beta Co' });
      const quoted = await createCompany({ name: `O'Neill "Data" :search0` });
      await createInsightsContract(alpha, undefined, { productId: lecture.id }, 'Career event');
      await createInsightsContract(beta, undefined, { productId: visit.id }, 'Sponsorship');
      await createInsightsContract(quoted, undefined, {}, 'Other');

      expect(await filteredNames([], search)).toEqual(expected);
    });

    it('combines search with filters', async () => {
      const [events, online] = [await createProduct(), await createProduct()];
      const company = await createCompany({ name: 'Alpha Co' });
      await createInsightsContract(company, undefined, { productId: events.id });
      await createInsightsContract(company, undefined, { productId: online.id });

      const filters = [{ column: 'categoryId', values: [events.categoryId] }];
      expect(await filteredNames(filters, 'alpha')).toEqual(['Alpha Co']);
      expect(await filteredNames(filters, 'beta')).toEqual([]);
    });

    it.each([
      ['categoryId', ["1') OR ('1' = '1"]],
      ['confirmedDate', ['not a date', '2024-01-01T00:00:00.000Z']],
      ['invoiceDate', ['2024-01-01T00:00:00.000Z']],
    ])('rejects invalid %s filter values (400)', async (column, values) => {
      const { agent } = await loginAs();

      await agent
        .post('/api/company/extensive')
        .send({ sorting, filters: [{ column, values }] })
        .expect(400);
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

  describe('GET /api/company/{id}/statistics', () => {
    it('returns one entry per category with the contracted products in their financial year', async () => {
      const company = await createCompany();
      const [events, online] = [await createProduct(), await createProduct()];
      const currentYear = dateToFinancialYear(new Date());

      const confirm = async (products: Partial<ProductInstance>[], createdAt: Date) => {
        const { contract, user } = await createContract({ company });
        for (const product of products) await addProductInstance(contract.id, product);
        await addContractStatus(contract.id, user.id, ContractStatus.CONFIRMED, createdAt);
      };
      const eventsProduct = { productId: events.id, basePrice: 50000, discount: 10000 };
      const onlineProduct = { productId: online.id, basePrice: 20000 };
      await confirm([eventsProduct], new Date(currentYear - 12, 2, 15));
      await confirm([eventsProduct, onlineProduct], new Date(currentYear - 10, 2, 15));
      await confirm([onlineProduct], new Date(currentYear - 3, 5, 15));
      await confirm([eventsProduct, onlineProduct], new Date(currentYear - 3, 6, 15));
      await confirm([eventsProduct], new Date(currentYear, 2, 15));
      await confirm([eventsProduct], new Date(currentYear - 1, 7, 15));

      const { agent } = await loginAs();
      const res = await agent.get(`/api/company/${company.id}/statistics`).expect(200);

      expect(res.body.labels).toEqual(Array.from({ length: 11 }, (_, i) => (currentYear - 10 + i).toString()));
      expect(res.body.categories).toEqual([
        {
          categoryId: events.categoryId,
          amount: [40000, 0, 0, 0, 0, 0, 0, 0, 40000, 0, 80000],
          nrOfProducts: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 2],
        },
        {
          categoryId: online.categoryId,
          amount: [20000, 0, 0, 0, 0, 0, 0, 20000, 20000, 0, 0],
          nrOfProducts: [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0],
        },
      ]);
    });

    it('counts finished contracts in the year they were confirmed and leaves out cancelled ones', async () => {
      const { CONFIRMED, FINISHED, CANCELLED } = ContractStatus;
      const company = await createCompany();
      const { id: productId, categoryId } = await createProduct();
      const currentYear = dateToFinancialYear(new Date());

      for (const endStatus of [FINISHED, CANCELLED]) {
        const { contract, user } = await createContract({ company });
        await addProductInstance(contract.id, { productId, basePrice: 50000 });
        await addContractStatus(contract.id, user.id, CONFIRMED, new Date(currentYear - 2, 2, 15));
        await addContractStatus(contract.id, user.id, endStatus, new Date(currentYear - 1, 2, 15));
      }

      const { agent } = await loginAs();
      const res = await agent.get(`/api/company/${company.id}/statistics`).expect(200);

      expect(res.body.categories).toEqual([
        {
          categoryId,
          amount: [0, 0, 0, 0, 0, 0, 0, 0, 50000, 0, 0],
          nrOfProducts: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
        },
      ]);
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
