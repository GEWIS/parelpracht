import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Pool } from 'mysql2';
import { anonAgent, loginAs } from './agent';
import { getDataSource } from './db';
import { LDAPStrategy } from '../src/auth';
import type { LDAPUser } from '../src/auth/LDAPStrategy';

async function breakDatabaseConnection() {
  const { pool } = (await getDataSource()).driver as unknown as { pool: Pool };
  return vi.spyOn(pool, 'getConnection').mockImplementation((callback) => {
    callback(Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }), undefined as never);
  });
}

describe('database connection loss', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('recovers once the database is available again', async () => {
    const { agent } = await loginAs();
    const anon = await anonAgent();

    const outage = await breakDatabaseConnection();
    await agent.get('/api/profile').expect(500);
    await anon.get('/api/getPublicGeneralInfo').expect(500);
    outage.mockRestore();

    await anon.get('/api/getPublicGeneralInfo').expect(200);
    const res = await agent.get('/api/authStatus').expect(200);
    expect(res.body).toEqual({ authenticated: true });
    await agent.get('/api/profile').expect(200);
    await loginAs();
  });

  it('returns an error for a local login during an outage', async () => {
    const anon = await anonAgent();
    await breakDatabaseConnection();
    await anon.post('/api/login/local').send({ email: 'user@example.org', password: 'Password123!' }).expect(500);
  });

  it('returns an error for an LDAP login during an outage', async () => {
    vi.spyOn(LDAPStrategy, 'authenticate').mockImplementation(function (this: {
      success: (user: Partial<LDAPUser>) => void;
    }) {
      this.success({ sAMAccountName: 'user', memberOfFlattened: [] });
    });
    const anon = await anonAgent();
    await breakDatabaseConnection();
    await anon.post('/api/login/ldap').send({ username: 'user', password: 'Password123!' }).expect(500);
  });
});
