import { ChangeEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dropdown, Form, Input, Message, Segment } from 'semantic-ui-react';
import { ContactLogEntry, ContactLogParams, ContactLogType } from '../../../clients/server.generated';
import { formatContactLogType } from '../../../helpers/contact';
import { formatDateToString } from '../../../helpers/timestamp';
import { getErrorMessage } from '../../../stores/errorHandling';
import TextArea from '../../TextArea';
import ContactSelector from '../contact/ContactSelector';

interface Props {
  companyId: number;
  /** Entry to edit. Leave out to write a new one */
  entry?: ContactLogEntry;
  onSave: (params: ContactLogParams) => Promise<void>;
  onCancel: () => void;
}

function CompanyContactLogForm({ companyId, entry, onSave, onCancel }: Props) {
  const { t } = useTranslation();
  const today = formatDateToString(new Date());

  const [contactDate, setContactDate] = useState(entry?.contactDate ?? today);
  const [type, setType] = useState(entry?.type);
  const [contactId, setContactId] = useState(entry?.contactId);
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const inFuture = contactDate > today;
  const canSave = contactDate !== '' && !inFuture && type !== undefined && notes.trim() !== '';

  const save = () => {
    if (!canSave) return;
    setSaving(true);
    setError(undefined);
    onSave(new ContactLogParams({ contactDate, type, contactId, notes }))
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setSaving(false));
  };

  return (
    <Segment secondary clearing>
      <Form>
        <Form.Group widths="equal">
          <Form.Field
            required
            id="form-input-contact-date"
            control={Input}
            type="date"
            fluid
            label={t('entities.contactLog.props.date')}
            value={contactDate}
            max={today}
            error={inFuture ? { content: t('entities.contactLog.props.futureDate') } : contactDate === ''}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setContactDate(e.target.value)}
          />
          <Form.Field required>
            <label htmlFor="form-input-contact-type">{t('entities.contactLog.props.type')}</label>
            <Dropdown
              id="form-input-contact-type"
              selection
              fluid
              placeholder={t('entities.contactLog.props.type')}
              value={type}
              options={Object.values(ContactLogType).map((x) => ({ key: x, value: x, text: formatContactLogType(x) }))}
              onChange={(_, data) => setType(data.value as ContactLogType)}
            />
          </Form.Field>
        </Form.Group>
        <Form.Field>
          <label htmlFor="form-contact-selector">{t('entity.contact')}</label>
          <ContactSelector
            id="form-contact-selector"
            optional
            companyId={companyId}
            value={contactId ?? -1}
            onChange={(id: number) => setContactId(id > 0 ? id : undefined)}
            placeholder={t('entity.contact')}
          />
        </Form.Field>
        <Form.Field required>
          <label htmlFor="form-input-contact-notes">{t('entities.contactLog.props.notes')}</label>
          <TextArea
            id="form-input-contact-notes"
            rows={4}
            value={notes}
            placeholder={t('entities.contactLog.props.notes')}
            onChange={(_, data) => setNotes(data.value as string)}
          />
        </Form.Field>
      </Form>
      {error && <Message negative>{error}</Message>}
      <div style={{ marginTop: '1em', textAlign: 'right' }}>
        <Button onClick={onCancel} disabled={saving}>
          {t('buttons.cancel')}
        </Button>
        <Button positive onClick={save} loading={saving} disabled={!canSave || saving}>
          {t('buttons.save')}
        </Button>
      </div>
    </Segment>
  );
}

export default CompanyContactLogForm;
