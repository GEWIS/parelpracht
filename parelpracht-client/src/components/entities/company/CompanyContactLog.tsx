import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import { Button, Feed, Icon, Loader, Message } from 'semantic-ui-react';
import { Client, Company, ContactLogEntry, ContactLogParams, Roles } from '../../../clients/server.generated';
import { showTransientAlert } from '../../../stores/alerts/actionCreators';
import { authedUserHasOneOfRoles, authedUserHasRole } from '../../../stores/auth/selectors';
import { getErrorMessage } from '../../../stores/errorHandling';
import { RootState } from '../../../stores/store';
import CompanyContactLogEntry from './CompanyContactLogEntry';
import CompanyContactLogForm from './CompanyContactLogForm';

interface Props {
  company: Company;
}

function CompanyContactLog({ company }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const userId = useSelector((state: RootState) => state.auth.profile?.id);
  const isAdmin = useSelector((state: RootState) => authedUserHasRole(state, Roles.ADMIN));
  const canAdd = useSelector((state: RootState) => authedUserHasOneOfRoles(state, [Roles.GENERAL, Roles.ADMIN]));

  const [entries, setEntries] = useState<ContactLogEntry[]>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [openForm, setOpenForm] = useState<number | 'new'>();

  const fetchEntries = useCallback(async () => {
    try {
      setEntries(await new Client().getContactLog(company.id));
      setLoadFailed(false);
    } catch (e) {
      console.error(e);
      setLoadFailed(true);
    }
  }, [company.id]);

  useEffect(() => {
    fetchEntries().catch(console.error);
  }, [fetchEntries]);

  /**
   * Run a change on the server, show a toast with the result, and reload the log if it succeeded
   */
  const change = async (request: Promise<unknown>, successMessage: string): Promise<boolean> => {
    try {
      await request;
    } catch (e) {
      dispatch(
        showTransientAlert({
          title: t('entities.contactLog.alerts.error'),
          message: getErrorMessage(e),
          type: 'error',
        }),
      );
      return false;
    }
    dispatch(
      showTransientAlert({
        title: t('entities.contactLog.alerts.success'),
        message: successMessage,
        type: 'success',
        displayTimeInMs: 3000,
      }),
    );
    await fetchEntries();
    return true;
  };

  const save = async (params: ContactLogParams, entryId?: number) => {
    const client = new Client();
    const saved =
      entryId === undefined
        ? await change(client.addContactLogEntry(company.id, params), t('entities.contactLog.alerts.added'))
        : await change(
            client.updateContactLogEntry(company.id, entryId, params),
            t('entities.contactLog.alerts.updated'),
          );
    if (saved) setOpenForm(undefined);
  };

  const remove = async (entryId: number) => {
    await change(new Client().deleteContactLogEntry(company.id, entryId), t('entities.contactLog.alerts.deleted'));
  };

  if (loadFailed) {
    return <Message negative>{t('entities.contactLog.loadError')}</Message>;
  }
  if (entries === undefined) {
    return <Loader content="Loading" active inline="centered" />;
  }

  return (
    <>
      <h3>
        {t('entities.contactLog.header')}
        {canAdd && (
          <Button
            icon
            labelPosition="left"
            floated="right"
            style={{ marginTop: '-0.5em' }}
            basic
            disabled={openForm !== undefined}
            onClick={() => setOpenForm('new')}
          >
            <Icon name="plus" />
            {t('entities.contactLog.add')}
          </Button>
        )}
      </h3>
      {openForm === 'new' && (
        <CompanyContactLogForm
          companyId={company.id}
          onSave={(params) => save(params)}
          onCancel={() => setOpenForm(undefined)}
        />
      )}
      {entries.length === 0 && openForm === undefined && <h4>{t('entities.contactLog.noEntries')}</h4>}
      <Feed>
        {entries.map((entry) =>
          openForm === entry.id ? (
            <CompanyContactLogForm
              key={entry.id}
              companyId={company.id}
              entry={entry}
              onSave={(params) => save(params, entry.id)}
              onCancel={() => setOpenForm(undefined)}
            />
          ) : (
            <CompanyContactLogEntry
              key={entry.id}
              entry={entry}
              contact={company.contacts.find((c) => c.id === entry.contactId)}
              canEdit={canAdd && (isAdmin || entry.createdBy.id === userId)}
              editDisabled={openForm !== undefined}
              onEdit={() => setOpenForm(entry.id)}
              onDelete={() => remove(entry.id)}
            />
          ),
        )}
      </Feed>
    </>
  );
}

export default CompanyContactLog;
