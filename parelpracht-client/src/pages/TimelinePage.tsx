import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { Button, Checkbox, Container, Grid, Header, Icon, Loader, Message, Modal, Segment } from 'semantic-ui-react';
import {
  Client,
  ContactLogParams,
  CreateFollowUpParams,
  FollowUpParams,
  Roles,
  TimelineItem,
  TimelinePage as TimelinePageResponse,
} from '../clients/server.generated';
import CompanyContactLogForm from '../components/entities/company/CompanyContactLogForm';
import CompanySelector from '../components/entities/company/CompanySelector';
import FollowUpForm from '../components/entities/followup/FollowUpForm';
import TablePagination from '../components/TablePagination';
import TimelineFeed, { TimelineActions } from '../components/timeline/TimelineFeed';
import { useTitle } from '../components/TitleContext';
import { useAlertedRequest } from '../helpers/useAlertedRequest';
import { authedUserHasOneOfRoles } from '../stores/auth/selectors';
import { RootState } from '../stores/store';

const HISTORY_PAGE_SIZE = 25;

/** The form that is open. The item is what it was opened from, if anything */
type OpenForm =
  | { form: 'addFollowUp'; item?: TimelineItem }
  | { form: 'editFollowUp'; item: TimelineItem }
  | { form: 'logContact'; item: TimelineItem };

function TimelinePage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const alertedRequest = useAlertedRequest();
  const userId = useSelector((state: RootState) => state.auth.profile?.id);
  const canAdd = useSelector((state: RootState) => authedUserHasOneOfRoles(state, [Roles.GENERAL, Roles.ADMIN]));

  const [companyId, setCompanyId] = useState<number>();
  const [onlyMine, setOnlyMine] = useState(false);
  const [skip, setSkip] = useState(0);
  const [upcoming, setUpcoming] = useState<TimelineItem[]>();
  const [past, setPast] = useState<TimelinePageResponse>();
  const [upcomingFailed, setUpcomingFailed] = useState(false);
  const [pastFailed, setPastFailed] = useState(false);
  const [reloads, setReloads] = useState(0);
  const [openForm, setOpenForm] = useState<OpenForm>();

  useEffect(() => {
    setTitle(t('entity.timeline'));
  }, [setTitle, t]);

  const assignedToId = onlyMine ? userId : undefined;
  useEffect(() => {
    let outdated = false;
    new Client()
      .getUpcoming(companyId, assignedToId)
      .then((items) => {
        if (outdated) return;
        setUpcoming(items);
        setUpcomingFailed(false);
      })
      .catch((e) => {
        console.error(e);
        if (!outdated) setUpcomingFailed(true);
      });
    return () => {
      outdated = true;
    };
  }, [companyId, assignedToId, reloads]);

  useEffect(() => {
    let outdated = false;
    new Client()
      .getPast(skip, HISTORY_PAGE_SIZE, companyId)
      .then((page) => {
        if (outdated) return;
        // The last item on the last page may have been reopened or deleted
        if (page.list.length === 0 && skip > 0) {
          setSkip(Math.max(0, skip - HISTORY_PAGE_SIZE));
          return;
        }
        setPast(page);
        setPastFailed(false);
      })
      .catch((e) => {
        console.error(e);
        if (!outdated) setPastFailed(true);
      });
    return () => {
      outdated = true;
    };
  }, [companyId, skip, reloads]);

  const change = async (request: Promise<unknown>, successMessage: string): Promise<boolean> => {
    const succeeded = await alertedRequest(request, successMessage);
    if (succeeded) setReloads((n) => n + 1);
    return succeeded;
  };

  const closeForm = () => setOpenForm(undefined);

  const addFollowUp = async (id: number, params: FollowUpParams, contactLogEntryId?: number) => {
    const added = await change(
      new Client().createFollowUp(new CreateFollowUpParams({ ...params, companyId: id, contactLogEntryId })),
      t('entities.followUp.alerts.added'),
    );
    if (added) closeForm();
  };

  const updateFollowUp = async (id: number, params: FollowUpParams) => {
    if (await change(new Client().updateFollowUp(id, params), t('entities.followUp.alerts.updated'))) closeForm();
  };

  const logContact = async (id: number, params: ContactLogParams) => {
    if (await change(new Client().addContactLogEntry(id, params), t('entities.contactLog.alerts.added'))) closeForm();
  };

  const actions: TimelineActions = {
    onAddFollowUp: (item) => setOpenForm({ form: 'addFollowUp', item }),
    onEditFollowUp: (item) => setOpenForm({ form: 'editFollowUp', item }),
    onDeleteFollowUp: async (item) => {
      await change(new Client().deleteFollowUp(item.followUp!.id), t('entities.followUp.alerts.deleted'));
    },
    onCompleteFollowUp: async (item) => {
      if (await change(new Client().completeFollowUp(item.followUp!.id), t('entities.followUp.alerts.completed'))) {
        setOpenForm({ form: 'logContact', item });
      }
    },
    onReopenFollowUp: async (item) => {
      await change(new Client().reopenFollowUp(item.followUp!.id), t('entities.followUp.alerts.reopened'));
    },
  };

  const renderForm = () => {
    if (openForm === undefined) return null;
    const { form, item } = openForm;

    switch (form) {
      case 'addFollowUp':
        return (
          <>
            <Modal.Header>{t('entities.followUp.add')}</Modal.Header>
            <Modal.Content>
              <FollowUpForm
                key={`add-${item?.contactLogEntry?.id ?? 'new'}`}
                company={item?.company}
                initialContactId={item?.contactLogEntry?.contactId}
                onSave={(id, params) => addFollowUp(id, params, item?.contactLogEntry?.id)}
                onCancel={closeForm}
              />
            </Modal.Content>
          </>
        );
      case 'editFollowUp':
        return (
          <>
            <Modal.Header>{t('entities.followUp.edit')}</Modal.Header>
            <Modal.Content>
              <FollowUpForm
                key={`edit-${item.followUp!.id}`}
                company={item.company}
                followUp={item.followUp}
                onSave={(_, params) => updateFollowUp(item.followUp!.id, params)}
                onCancel={closeForm}
              />
            </Modal.Content>
          </>
        );
      case 'logContact':
        return (
          <>
            <Modal.Header>{t('pages.timeline.logContact.header', { company: item.company.name })}</Modal.Header>
            <Modal.Content>
              <p>{t('pages.timeline.logContact.description')}</p>
              <CompanyContactLogForm
                key={item.followUp!.id}
                companyId={item.company.id}
                initialContactId={item.followUp?.contactId}
                onSave={(params) => logContact(item.company.id, params)}
                onCancel={closeForm}
              />
            </Modal.Content>
          </>
        );
    }
  };

  const renderUpcoming = () => {
    if (upcomingFailed) return <Message negative>{t('pages.timeline.loadError')}</Message>;
    if (upcoming === undefined) return <Loader active inline="centered" />;
    if (upcoming.length === 0) return <p>{t('pages.timeline.noUpcoming')}</p>;
    return <TimelineFeed items={upcoming} actions={actions} />;
  };

  const renderPast = () => {
    if (pastFailed) return <Message negative>{t('pages.timeline.loadError')}</Message>;
    if (past === undefined) return <Loader active inline="centered" />;
    if (past.count === 0) return <p>{t('pages.timeline.noPast')}</p>;
    return (
      <>
        <TimelineFeed items={past.list} actions={actions} />
        <TablePagination
          countTotal={past.count}
          countFetched={past.list.length}
          skip={skip}
          take={HISTORY_PAGE_SIZE}
          nextPage={() => setSkip(skip + HISTORY_PAGE_SIZE)}
          prevPage={() => setSkip(Math.max(0, skip - HISTORY_PAGE_SIZE))}
        />
      </>
    );
  };

  return (
    <>
      <Segment style={{ backgroundColor: 'rgba(237, 237, 237, 0.98)' }} vertical basic>
        <Container style={{ paddingTop: '1em' }}>
          <Grid columns={2}>
            <Grid.Column>
              <Header as="h1">
                <Icon name="clock outline" />
                <Header.Content>
                  <Header.Subheader>{t('pages.timeline.header')}</Header.Subheader>
                  {t('pages.timeline.subheader')}
                </Header.Content>
              </Header>
            </Grid.Column>
            <Grid.Column>
              {canAdd && (
                <Button
                  icon
                  labelPosition="left"
                  primary
                  floated="right"
                  onClick={() => setOpenForm({ form: 'addFollowUp' })}
                >
                  <Icon name="plus" />
                  {t('entities.followUp.add')}
                </Button>
              )}
            </Grid.Column>
          </Grid>
          <div style={{ maxWidth: '25em', marginTop: '1em' }}>
            <CompanySelector
              optional
              includeInactive
              fluid
              value={companyId ?? -1}
              onChange={(id: number) => {
                setCompanyId(id > 0 ? id : undefined);
                setSkip(0);
              }}
              placeholder={t('pages.timeline.allCompanies')}
            />
          </div>
        </Container>
      </Segment>
      <Container style={{ marginTop: '20px' }}>
        <Segment>
          <Header as="h2" floated="left">
            {t('pages.timeline.upcoming')}
          </Header>
          {canAdd && (
            <Checkbox
              toggle
              style={{ float: 'right', marginTop: '0.4em' }}
              label={t('pages.timeline.assignedToMe')}
              checked={onlyMine}
              onChange={(_, data) => setOnlyMine(data.checked ?? false)}
            />
          )}
          <div style={{ clear: 'both' }}>{renderUpcoming()}</div>
        </Segment>
        <Segment>
          <Header as="h2">{t('pages.timeline.past')}</Header>
          {renderPast()}
        </Segment>
      </Container>
      <Modal open={openForm !== undefined} onClose={closeForm} closeIcon size="small" closeOnDimmerClick={false}>
        {renderForm()}
      </Modal>
    </>
  );
}

export default TimelinePage;
