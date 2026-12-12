import { useEffect, useState } from 'react';
import { Loader, Table } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { Client, Role } from '../../clients/server.generated';
import RoleTableRow from './RoleTableRow';

function RoleTable() {
  const { t } = useTranslation();
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    const client = new Client();
    client
      .getAllRoles()
      .then((result) => {
        if (!cancelled) {
          setRoles(result);
          setLoading(false);
        }
      })
      .catch(console.error);

    return () => {
      cancelled = true;
    };
  }, []);

  const updateTable = (role: Role) => {
    setRoles((prev) => prev.map((r) => (r.name === role.name ? role : r)));
  };

  const contractList = (
    <Table compact>
      <Table.Header>
        <Table.Row>
          <Table.HeaderCell style={{ width: '150px' }}>{t('pages.settings.roles.header.roleName')}</Table.HeaderCell>
          <Table.HeaderCell>{t('pages.settings.roles.header.ldapGroup')}</Table.HeaderCell>
          <Table.HeaderCell style={{ width: '110px' }} />
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {roles.map((r) => (
          <RoleTableRow role={r} updateTable={updateTable} key={`${r.name}`} />
        ))}
      </Table.Body>
    </Table>
  );

  return (
    <>
      <h3>Roles</h3>
      <Loader active={loading} />
      {contractList}
    </>
  );
}

export default RoleTable;
