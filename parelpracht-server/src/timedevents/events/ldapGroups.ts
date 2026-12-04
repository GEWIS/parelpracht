import { Client, createClient, SearchCallbackResponse, SearchEntry } from 'ldapjs';
import { IdentityLDAP } from '../../entity/IdentityLDAP';
import { LDAP_TIMEOUT_MS, LDAPUser, updateUserInformation } from '../../auth';
import AppDataSource from '../../database';

function connect(): Promise<Client> {
  const client = createClient({
    url: process.env.LDAP_URL || '',
    bindDN: process.env.LDAP_BINDDN || '',
    bindCredentials: process.env.LDAP_BINDCREDENTIALS || '',
    connectTimeout: LDAP_TIMEOUT_MS,
    timeout: LDAP_TIMEOUT_MS,
    // Without a queue, requests after a dropped connection fail instead of waiting forever.
    queueDisable: true,
  });

  return new Promise((resolve, reject) => {
    let connected = false;
    // ldapjs re-throws unhandled 'error' events, crashing the server; keep this for the client's lifetime.
    client.on('error', (err: Error) => {
      if (connected) {
        console.error('LDAP connection error during role sync:', err);
        return;
      }
      client.destroy();
      reject(err);
    });
    client.once('connect', () => {
      connected = true;
      resolve(client);
    });
  });
}

// Mirrors ldapjs 2's `SearchEntry.object` (what the login strategy receives): single values as strings.
function toLdapUser(entry: SearchEntry): LDAPUser {
  const user: Record<string, string | string[]> = {};
  entry.attributes.forEach((attribute) => {
    const values = attribute.buffers.map((buffer) => buffer.toString());
    user[attribute.type] = values.length === 1 ? values[0] : values;
  });
  return user as unknown as LDAPUser;
}

function findUser(client: Client, username: string): Promise<LDAPUser | undefined> {
  return new Promise((resolve, reject) => {
    client.search(
      process.env.LDAP_SEARCHBASE || '',
      {
        scope: 'one',
        filter: (process.env.LDAP_SEARCHFILTER || '').replace('{{username}}', username),
      },
      (err: Error | null, res: SearchCallbackResponse) => {
        if (err) {
          reject(err);
          return;
        }

        let user: LDAPUser | undefined;
        res.on('searchEntry', (entry: SearchEntry) => {
          user ??= toLdapUser(entry);
        });
        res.on('error', reject);
        res.on('end', () => resolve(user));
      },
    );
  });
}

export default async function ldapGroups() {
  const identities = await AppDataSource.getRepository(IdentityLDAP).find({
    relations: ['user', 'user.identityLdap'],
  });

  const client = await connect();
  try {
    for (const identity of identities) {
      try {
        const ldapUser = await findUser(client, identity.username);
        if (ldapUser) await updateUserInformation(identity.user, ldapUser);
      } catch (err) {
        console.error(`Could not update LDAP information of ${identity.username}:`, err);
      }
    }
  } finally {
    client.destroy();
  }

  console.info('Updated user roles based on LDAP');
}
