import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { Button, Feed, Icon, Label, Segment } from 'semantic-ui-react';
import { ContactSummary, FollowUpEntry, TimelineCompany } from '../../../clients/server.generated';
import { formatContactName } from '../../../helpers/contact';
import { formatDateToString, formatDay } from '../../../helpers/timestamp';
import EditDeleteButtons from '../../EditDeleteButtons';

interface Props {
  followUp: FollowUpEntry;
  /** Day to show the follow-up on: the planned day, or the day it was completed */
  date: string;
  company: TimelineCompany;
  contact?: ContactSummary;
  canComplete: boolean;
  canEdit: boolean;
  onComplete: () => Promise<void>;
  onReopen: () => Promise<void>;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}

function FollowUpItem({
  followUp,
  date,
  company,
  contact,
  canComplete,
  canEdit,
  onComplete,
  onReopen,
  onEdit,
  onDelete,
}: Props) {
  const { t } = useTranslation();
  const [changing, setChanging] = useState(false);

  const completed = followUp.completedAt !== undefined;
  const overdue = !completed && followUp.date < formatDateToString(new Date());

  const toggleCompleted = () => {
    setChanging(true);
    (completed ? onReopen() : onComplete()).finally(() => setChanging(false)).catch(console.error);
  };

  return (
    <Feed.Event>
      <Feed.Label>
        <Icon name={completed ? 'check circle' : 'clock outline'} color={overdue ? 'red' : undefined} />
      </Feed.Label>
      <Feed.Content style={{ marginBottom: '1em' }}>
        <Feed.Date>
          {formatDay(date)}
          {overdue && (
            <Label color="red" size="mini" style={{ marginLeft: '0.75em' }}>
              {t('entities.followUp.overdue')}
            </Label>
          )}
        </Feed.Date>
        <Feed.Summary>
          <NavLink to={`/company/${company.id}`}>{company.name}</NavLink>
          {` · ${t('entity.followUp')}`}
          {contact && ` · ${formatContactName(contact.firstName, contact.lastNamePreposition, contact.lastName)}`}
        </Feed.Summary>
        <Feed.Extra style={{ maxWidth: 'none' }}>
          <Segment raised style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {followUp.description}
          </Segment>
        </Feed.Extra>
        <Feed.Meta>
          <span>
            {[
              completed && t('entities.followUp.plannedFor', { date: formatDay(followUp.date) }),
              followUp.completedBy && t('entities.followUp.completedBy', { name: followUp.completedBy.name }),
              followUp.assignedTo && t('entities.followUp.assignedTo', { name: followUp.assignedTo.name }),
              t('entities.followUp.writtenBy', { name: followUp.createdBy.name }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          {followUp.contactLogEntryId !== undefined && (
            <>
              {' · '}
              <NavLink to={`/company/${company.id}#${t('entity.contactLog').toLowerCase()}`}>
                {t('entities.followUp.fromContactLog')}
              </NavLink>
            </>
          )}
          {canComplete && (
            <Button
              basic
              size="mini"
              icon
              labelPosition="left"
              style={{ marginLeft: '1em' }}
              loading={changing}
              disabled={changing}
              onClick={toggleCompleted}
            >
              <Icon name={completed ? 'undo' : 'check'} />
              {completed ? t('entities.followUp.reopen') : t('entities.followUp.complete')}
            </Button>
          )}
          {canEdit && <EditDeleteButtons onEdit={onEdit} onDelete={onDelete} />}
        </Feed.Meta>
      </Feed.Content>
    </Feed.Event>
  );
}

export default FollowUpItem;
