import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { Button, Feed, Icon } from 'semantic-ui-react';
import { ContactSummary, Roles, TimelineItem, TimelineItemKind } from '../../clients/server.generated';
import { authedUserHasOneOfRoles, authedUserHasRole } from '../../stores/auth/selectors';
import { RootState } from '../../stores/store';
import { SummaryCollections } from '../../stores/summaries/summaries';
import { getSummaryCollection } from '../../stores/summaries/selectors';
import CompanyContactLogEntry from '../entities/company/CompanyContactLogEntry';
import FollowUpItem from '../entities/followup/FollowUpItem';

export interface TimelineActions {
  onAddFollowUp: (item: TimelineItem) => void;
  onEditFollowUp: (item: TimelineItem) => void;
  onDeleteFollowUp: (item: TimelineItem) => Promise<void>;
  onCompleteFollowUp: (item: TimelineItem) => Promise<void>;
  onReopenFollowUp: (item: TimelineItem) => Promise<void>;
}

interface Props {
  items: TimelineItem[];
  actions: TimelineActions;
}

function TimelineFeed({ items, actions }: Props) {
  const { t } = useTranslation();
  const userId = useSelector((state: RootState) => state.auth.profile?.id);
  const isAdmin = useSelector((state: RootState) => authedUserHasRole(state, Roles.ADMIN));
  const canAdd = useSelector((state: RootState) => authedUserHasOneOfRoles(state, [Roles.GENERAL, Roles.ADMIN]));
  const contacts = useSelector(
    (state: RootState) => getSummaryCollection<ContactSummary>(state, SummaryCollections.Contacts).lookup,
  );
  const findContact = (id?: number) => (id === undefined ? undefined : contacts[id]);

  const renderItem = (item: TimelineItem) => {
    const { kind, company, date, followUp, contactLogEntry } = item;

    if (kind === TimelineItemKind.FOLLOW_UP && followUp) {
      return (
        <FollowUpItem
          key={`${kind}-${followUp.id}`}
          followUp={followUp}
          date={date}
          company={company}
          contact={findContact(followUp.contactId)}
          canComplete={canAdd}
          canEdit={canAdd && (isAdmin || followUp.createdBy.id === userId)}
          onComplete={() => actions.onCompleteFollowUp(item)}
          onReopen={() => actions.onReopenFollowUp(item)}
          onEdit={() => actions.onEditFollowUp(item)}
          onDelete={() => actions.onDeleteFollowUp(item)}
        />
      );
    }
    if (kind === TimelineItemKind.CONTACT_LOG && contactLogEntry) {
      return (
        <CompanyContactLogEntry
          key={`${kind}-${contactLogEntry.id}`}
          entry={contactLogEntry}
          company={company}
          contact={findContact(contactLogEntry.contactId)}
          actions={
            canAdd && (
              <Button
                basic
                size="mini"
                icon
                labelPosition="left"
                style={{ marginLeft: '1em' }}
                onClick={() => actions.onAddFollowUp(item)}
              >
                <Icon name="plus" />
                {t('entities.followUp.add')}
              </Button>
            )
          }
        />
      );
    }
    return null;
  };

  return <Feed>{items.map(renderItem)}</Feed>;
}

export default TimelineFeed;
