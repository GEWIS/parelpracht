import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Feed, Icon, Message, Popup, Segment, SemanticICONS } from 'semantic-ui-react';
import { Contact, ContactLogEntry, ContactLogType } from '../../../clients/server.generated';
import { formatContactLogType, formatContactName } from '../../../helpers/contact';
import { formatDay } from '../../../helpers/timestamp';
import { getErrorMessage } from '../../../stores/errorHandling';

const typeIcons: Record<ContactLogType, SemanticICONS> = {
  [ContactLogType.EMAIL]: 'mail',
  [ContactLogType.PHONE]: 'phone',
  [ContactLogType.MEETING]: 'handshake',
  [ContactLogType.EVENT]: 'calendar alternate',
  [ContactLogType.OTHER]: 'comment',
};

interface Props {
  entry: ContactLogEntry;
  contact?: Contact;
  canEdit: boolean;
  editDisabled: boolean;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}

function CompanyContactLogEntry({ entry, contact, canEdit, editDisabled, onEdit, onDelete }: Props) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string>();

  const remove = () => {
    setDeleting(true);
    setError(undefined);
    onDelete()
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setDeleting(false));
  };

  return (
    <Feed.Event>
      <Feed.Label>
        <Icon name={typeIcons[entry.type]} />
      </Feed.Label>
      <Feed.Content style={{ marginBottom: '1em' }}>
        <Feed.Date>{formatDay(entry.contactDate)}</Feed.Date>
        <Feed.Summary>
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
          {canEdit && (
            <>
              <Button
                basic
                size="mini"
                icon="pencil"
                style={{ marginLeft: '1em' }}
                title={t('buttons.edit')}
                aria-label={t('buttons.edit')}
                disabled={editDisabled}
                onClick={onEdit}
              />
              <Popup
                trigger={
                  <Button
                    basic
                    size="mini"
                    icon="trash"
                    title={t('buttons.delete.short')}
                    aria-label={t('buttons.delete.short')}
                  />
                }
                on="click"
                hideOnScroll
                header={t('buttons.delete.confirm')}
                onClose={() => setError(undefined)}
                content={
                  <>
                    {error && <Message negative>{error}</Message>}
                    <Button
                      color="red"
                      onClick={remove}
                      loading={deleting}
                      disabled={deleting}
                      style={{ marginTop: '0.5em' }}
                    >
                      {t('buttons.delete.short')}
                    </Button>
                  </>
                }
              />
            </>
          )}
        </Feed.Meta>
      </Feed.Content>
    </Feed.Event>
  );
}

export default CompanyContactLogEntry;
