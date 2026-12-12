import { useTranslation } from 'react-i18next';
import { Header, Label, Segment } from 'semantic-ui-react';
import { useDispatch } from 'react-redux';
import ConfirmationDialog from '../../ConfirmationDialog';
import { Client, LdapIdentityParams, User } from '../../../clients/server.generated';
import ConfirmationDialogWithParameter from '../../tablefilters/ConfirmDialogWithParameter';
import { fetchSingle } from '../../../stores/single/actionCreators';
import { SingleEntities } from '../../../stores/single/single';

interface Props {
  user: User;
}

function UserAuthSettings({ user }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  const fetchUser = (id: number) => dispatch(fetchSingle(SingleEntities.User, id));

  const createLocalIdentity = async () => {
    await new Client().createLocalIdentity(user.id);
    fetchUser(user.id);
  };

  const removeLocalIdentity = async () => {
    await new Client().deleteLocalIdentity(user.id);
    fetchUser(user.id);
  };

  const createLdapIdentity = async (username?: string) => {
    await new Client().createLdapIdentity(user.id, new LdapIdentityParams({ username: username! }));
    fetchUser(user.id);
  };

  const updateLdapIdentity = async (username?: string) => {
    await new Client().updateLdapIdentity(user.id, new LdapIdentityParams({ username: username! }));
    fetchUser(user.id);
  };

  const removeLdapIdentity = async () => {
    await new Client().deleteLdapIdentity(user.id);
    fetchUser(user.id);
  };

  return (
    <Segment>
      <Header as="h3">{t('entities.user.auth.segmentHeader')}</Header>
      <div style={{ marginBottom: '0.5rem' }}>
        <Label color={user.identityLocal ? 'green' : 'red'}>{t('entities.user.auth.loginLocal')}</Label>
        <Label color={user.identityLdap ? 'green' : 'red'}>{t('entities.user.auth.loginLdap')}</Label>
      </div>
      <p>
        <b>{t('entities.user.auth.segmentDescription')}</b>
      </p>
      <ConfirmationDialog
        header={t('entities.user.auth.segmentHeader')}
        description={t('entities.user.auth.addPassword.description')}
        button={t('entities.user.auth.addPassword.button')}
        onApprove={createLocalIdentity}
        disabled={user.identityLocal !== undefined}
      />
      <ConfirmationDialog
        header={t('entities.user.auth.segmentHeader')}
        description={t('entities.user.auth.removePassword.description')}
        button={t('entities.user.auth.removePassword.button')}
        onApprove={removeLocalIdentity}
        disabled={user.identityLocal === undefined}
      />
      <br />
      <br />
      <ConfirmationDialogWithParameter
        header={t('entities.user.auth.segmentHeader')}
        description={t('entities.user.auth.addLdap.description')}
        button={t('entities.user.auth.addLdap.button')}
        inputField="LDAP Username"
        onApprove={createLdapIdentity}
        disabled={user.identityLdap !== undefined}
      />
      <ConfirmationDialogWithParameter
        header={t('entities.user.auth.segmentHeader')}
        description={t('entities.user.auth.updateLdap.description')}
        button={t('entities.user.auth.updateLdap.button')}
        inputField="LDAP Username"
        onApprove={updateLdapIdentity}
        defaultInput={user.identityLdap?.username}
        disabled={user.identityLdap === undefined}
      />
      <ConfirmationDialog
        header={t('entities.user.auth.segmentHeader')}
        description={t('entities.user.auth.removeLdap.description')}
        button={t('entities.user.auth.removeLdap.button')}
        onApprove={removeLdapIdentity}
        disabled={user.identityLdap === undefined}
      />
    </Segment>
  );
}

export default UserAuthSettings;
