import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Table } from 'semantic-ui-react';
import { Client, Partial_RoleParams_, Role } from '../../clients/server.generated';

interface Props {
  role: Role;

  updateTable: (role: Role) => void;
}

function RoleTableRow({ role, updateTable }: Props) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<boolean>(false);
  const [ldapGroup, setLdapGroup] = useState<string>(role.ldapGroup);
  const [saving, setSaving] = useState<boolean>(false);

  const save = () => {
    setSaving(true);
    const client = new Client();
    client
      .updateRole(role.name, new Partial_RoleParams_({ ldapGroup }))
      .then((newRole) => {
        updateTable(newRole);
        setSaving(false);
        setEditing(false);
      })
      .catch((e) => console.error(e));
  };

  const cancel = () => {
    setEditing(false);
    setLdapGroup(role.ldapGroup);
  };

  if (!editing) {
    return (
      <Table.Row>
        <Table.Cell>{t(`entities.user.props.roles.${role.name.toLowerCase()}`)}</Table.Cell>
        <Table.Cell>
          <span title={role.ldapGroup}>{role.ldapGroup}</span>
        </Table.Cell>
        <Table.Cell>
          <Button icon="pencil" primary onClick={() => setEditing(true)} title={t('buttons.files.edit')} />
        </Table.Cell>
      </Table.Row>
    );
  }
  return (
    <Table.Row>
      <Table.Cell>{t(`entities.user.props.roles.${role.name.toLowerCase()}`)}</Table.Cell>
      <Table.Cell>
        <Input
          id={`form-role-${role.name}-ldap-group-name`}
          // fluid={false}
          fluid
          placeholder="LDAP group name"
          value={ldapGroup}
          onChange={(event) => setLdapGroup(event.target.value)}
        />
      </Table.Cell>
      <Table.Cell>
        <Button icon="x" negative onClick={cancel} title={t('buttons.files.cancel')} />
        <Button icon="save" positive onClick={save} loading={saving} title={t('buttons.files.save')} />
      </Table.Cell>
    </Table.Row>
  );
}

export default RoleTableRow;
