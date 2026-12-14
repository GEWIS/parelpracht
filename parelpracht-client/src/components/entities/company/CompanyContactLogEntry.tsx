import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { Feed, Icon, Segment, SemanticICONS } from 'semantic-ui-react';
import { ContactLogEntry, ContactLogType, ContactSummary, TimelineCompany } from '../../../clients/server.generated';
import { formatContactLogType, formatContactName } from '../../../helpers/contact';
import { formatDay } from '../../../helpers/timestamp';

const typeIcons: Record<ContactLogType, SemanticICONS> = {
  [ContactLogType.EMAIL]: 'mail',
  [ContactLogType.PHONE]: 'phone',
  [ContactLogType.MEETING]: 'handshake',
  [ContactLogType.EVENT]: 'calendar alternate',
  [ContactLogType.OTHER]: 'comment',
};

interface Props {
  entry: ContactLogEntry;
  contact?: Pick<ContactSummary, 'firstName' | 'lastNamePreposition' | 'lastName'>;
  /** Company to show a link to. Leave out on the page of the company itself */
  company?: TimelineCompany;
  actions?: ReactNode;
}

function CompanyContactLogEntry({ entry, contact, company, actions }: Props) {
  const { t } = useTranslation();

  return (
    <Feed.Event>
      <Feed.Label>
        <Icon name={typeIcons[entry.type]} />
      </Feed.Label>
      <Feed.Content style={{ marginBottom: '1em' }}>
        <Feed.Date>{formatDay(entry.contactDate)}</Feed.Date>
        <Feed.Summary>
          {company && (
            <>
              <NavLink to={`/company/${company.id}#${t('entity.contactLog').toLowerCase()}`}>{company.name}</NavLink>
              {' · '}
            </>
          )}
          {formatContactLogType(entry.type)}
          {contact && ` · ${formatContactName(contact.firstName, contact.lastNamePreposition, contact.lastName)}`}
        </Feed.Summary>
        <Feed.Extra style={{ maxWidth: 'none' }}>
          <Segment raised style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {entry.notes}
          </Segment>
        </Feed.Extra>
        <Feed.Meta>
          <span>{t('entities.contactLog.writtenBy', { name: entry.createdBy.name })}</span>
          {actions}
        </Feed.Meta>
      </Feed.Content>
    </Feed.Event>
  );
}

export default CompanyContactLogEntry;
