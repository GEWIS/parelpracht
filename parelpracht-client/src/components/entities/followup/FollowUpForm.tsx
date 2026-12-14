import { ChangeEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Form, Input, Segment } from 'semantic-ui-react';
import { FollowUpEntry, FollowUpParams, Roles, TimelineCompany } from '../../../clients/server.generated';
import { dayInDays, dayInOneMonth } from '../../../helpers/timestamp';
import TextArea from '../../TextArea';
import CompanySelector from '../company/CompanySelector';
import ContactSelector from '../contact/ContactSelector';
import UserSelector from '../user/UserSelector';

interface Props {
  /** Company of the follow-up. Leave out to let the user choose one */
  company?: TimelineCompany;
  /** Contact person to fill in for a new follow-up */
  initialContactId?: number;
  /** Follow-up to edit. Leave out to write a new one */
  followUp?: FollowUpEntry;
  onSave: (companyId: number, params: FollowUpParams) => Promise<void>;
  onCancel: () => void;
}

function FollowUpForm({ company, initialContactId, followUp, onSave, onCancel }: Props) {
  const { t } = useTranslation();

  const [companyId, setCompanyId] = useState(company?.id);
  const [contactId, setContactId] = useState(followUp ? followUp.contactId : initialContactId);
  const [date, setDate] = useState(followUp?.date ?? '');
  const [description, setDescription] = useState(followUp?.description ?? '');
  const [assignedToId, setAssignedToId] = useState(followUp?.assignedTo?.id);
  const [saving, setSaving] = useState(false);

  const canSave = companyId !== undefined && date !== '' && description.trim() !== '';

  const save = () => {
    if (!canSave) return;
    setSaving(true);
    onSave(companyId, new FollowUpParams({ date, description, contactId, assignedToId }))
      .finally(() => setSaving(false))
      .catch(console.error);
  };

  const quickDates = [
    { label: t('entities.followUp.quickDates.oneWeek'), value: dayInDays(7) },
    { label: t('entities.followUp.quickDates.twoWeeks'), value: dayInDays(14) },
    { label: t('entities.followUp.quickDates.oneMonth'), value: dayInOneMonth() },
  ];

  return (
    <Segment secondary clearing>
      <Form>
        <Form.Group widths="equal">
          <Form.Field required>
            <label htmlFor="form-follow-up-company">{t('entity.company')}</label>
            {company ? (
              <Input id="form-follow-up-company" fluid readOnly value={company.name} />
            ) : (
              <CompanySelector
                id="form-follow-up-company"
                optional
                includeInactive
                value={companyId ?? -1}
                onChange={(id: number) => {
                  setCompanyId(id > 0 ? id : undefined);
                  setContactId(undefined);
                }}
                placeholder={t('entity.company')}
              />
            )}
          </Form.Field>
          <Form.Field>
            <label htmlFor="form-follow-up-contact">{t('entity.contact')}</label>
            <ContactSelector
              id="form-follow-up-contact"
              optional
              disabled={companyId === undefined}
              companyId={companyId ?? -1}
              value={contactId ?? -1}
              onChange={(id: number) => setContactId(id > 0 ? id : undefined)}
              placeholder={t('entity.contact')}
            />
          </Form.Field>
        </Form.Group>
        <Form.Field required>
          <label htmlFor="form-follow-up-date">{t('entities.followUp.props.date')}</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5em' }}>
            <Input
              id="form-follow-up-date"
              type="date"
              style={{ width: 'auto', flexGrow: 1 }}
              value={date}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setDate(e.target.value)}
            />
            {quickDates.map(({ label, value }) => (
              <Button key={label} type="button" basic active={date === value} onClick={() => setDate(value)}>
                {label}
              </Button>
            ))}
          </div>
        </Form.Field>
        <Form.Field required>
          <label htmlFor="form-follow-up-description">{t('entities.followUp.props.description')}</label>
          <TextArea
            id="form-follow-up-description"
            rows={3}
            value={description}
            placeholder={t('entities.followUp.props.descriptionPlaceholder')}
            onChange={(_, data) => setDescription(data.value as string)}
          />
        </Form.Field>
        <Form.Field>
          <label htmlFor="form-follow-up-assignee">{t('entities.followUp.props.assignedTo')}</label>
          <UserSelector
            id="form-follow-up-assignee"
            optional
            role={Roles.GENERAL}
            current={followUp?.assignedTo}
            value={assignedToId ?? -1}
            onChange={(id: number) => setAssignedToId(id > 0 ? id : undefined)}
            placeholder={t('entities.followUp.props.nobody')}
          />
        </Form.Field>
      </Form>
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

export default FollowUpForm;
