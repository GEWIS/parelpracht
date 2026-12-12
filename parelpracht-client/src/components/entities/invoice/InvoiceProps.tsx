import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Form, Input, TextArea } from 'semantic-ui-react';
import * as validator from 'validator';
import { useTranslation } from 'react-i18next';
import DatePicker from 'react-datepicker';
import { ActivityType, Invoice, InvoiceStatus, Partial_InvoiceParams_, Roles } from '../../../clients/server.generated';
import { getCompanyName } from '../../../stores/company/selectors';
import ResourceStatus from '../../../stores/resourceStatus';
import { deleteSingle, saveSingle } from '../../../stores/single/actionCreators';
import { getSingle } from '../../../stores/single/selectors';
import { SingleEntities } from '../../../stores/single/single';
import { RootState } from '../../../stores/store';
import PropsButtons from '../../PropsButtons';
import { isInvalidDate } from '../../../helpers/timestamp';
import UserSelector from '../user/UserSelector';
import { formatDocumentIdTitle } from '../../../helpers/documents';
import { showTransientAlert } from '../../../stores/alerts/actionCreators';
import AuthorizationComponent from '../../AuthorizationComponent';
import 'react-datepicker/dist/react-datepicker.css';

interface Props {
  create?: boolean;
  onCancel?: () => void;

  invoice: Invoice;
}

interface FormState {
  title: string;
  comments: string | undefined;
  assignedToId: number | undefined;
  poNumber: string;
  startDate: Date;
}

const extractFormState = (invoice: Invoice): FormState => ({
  title: invoice.title,
  comments: invoice.comments,
  assignedToId: invoice.assignedToId,
  poNumber: invoice.poNumber ?? '',
  startDate: invoice.startDate,
});

function InvoiceProps({ create, onCancel, invoice }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const status = useSelector((state: RootState) => getSingle<Invoice>(state, SingleEntities.Invoice).status);
  const companyName = useSelector((state: RootState) => getCompanyName(state, invoice.companyId));

  const [editing, setEditing] = useState<boolean>(create ?? false);
  const [formState, setFormState] = useState<FormState>(() => extractFormState(invoice));
  const prevStatusRef = useRef(status);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      setEditing(false);
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Properties of ${formatDocumentIdTitle(
            invoice.id,
            invoice.title,
            SingleEntities.Invoice,
          )} successfully updated.`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
  }, [status, invoice.id, invoice.title, dispatch]);

  const updateFormState = (updatedValues: Partial<FormState>) => {
    setFormState((prev) => ({
      ...prev,
      ...updatedValues,
    }));
  };

  const toParams = (): Partial_InvoiceParams_ => {
    return new Partial_InvoiceParams_({
      title: formState.title,
      comments: formState.comments,
      assignedToId: formState.assignedToId,
      poNumber: formState.poNumber,
      startDate: formState.startDate,
    });
  };

  const edit = () => {
    setEditing(true);
    setFormState(extractFormState(invoice));
  };

  const cancel = () => {
    if (!create) {
      setEditing(false);
      setFormState(extractFormState(invoice));
    } else if (onCancel) {
      onCancel();
    }
  };

  const save = () => {
    if (!create) {
      dispatch(saveSingle(SingleEntities.Invoice, invoice.id, toParams()));
    }
  };

  const remove = () => {
    if (!create) {
      navigate('/invoice');
      dispatch(deleteSingle(SingleEntities.Invoice, invoice.id));
    }
  };

  const { comments, title, poNumber, startDate, assignedToId } = formState;

  const propsHaveErrors = (): boolean => {
    const statusActivities = invoice.activities.filter((a) => a.type === ActivityType.STATUS);
    return (
      validator.isEmpty(title) ||
      startDate.toString() === 'Invalid Date' ||
      (startDate.setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0) &&
        startDate.setHours(0, 0, 0, 0) < invoice.startDate.setHours(0, 0, 0, 0)) ||
      statusActivities[statusActivities.length - 1].subType === InvoiceStatus.PAID
    );
  };

  const deleteButtonActive = () => {
    if (create) {
      return undefined;
    }
    return !(
      invoice.products.length > 0 ||
      invoice.files.length > 0 ||
      invoice.activities.filter((a) => a.type === ActivityType.STATUS).length > 1
    );
  };

  return (
    <>
      <h2>
        {create ? t('pages.invoice.newInvoice') : t('entities.details')}

        <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN]} notFound={false}>
          <PropsButtons
            editing={editing}
            canEdit
            canDelete={deleteButtonActive()}
            canSave={!propsHaveErrors()}
            entity={SingleEntities.Invoice}
            status={status}
            cancel={cancel}
            edit={edit}
            save={save}
            remove={remove}
          />
        </AuthorizationComponent>
      </h2>
      <Form style={{ marginTop: '2em' }}>
        <Form.Group widths="equal">
          <Form.Field
            disabled={!editing}
            id="form-input-title"
            fluid
            control={Input}
            label={t('entities.invoice.props.title')}
            value={title}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              updateFormState({ title: e.target.value });
            }}
            error={validator.isEmpty(title)}
          />
          <Form.Field disabled={!editing}>
            <label htmlFor="form-assigned-to-selector">{t('entities.generalProps.assignedTo')}</label>
            <UserSelector
              id="form-assigned-to-selector"
              value={assignedToId}
              onChange={(val: number) =>
                updateFormState({
                  assignedToId: val,
                })
              }
              role={Roles.GENERAL}
            />
          </Form.Field>
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field
            disabled
            id="form-input-company"
            fluid
            control={Input}
            label={t('entity.company')}
            value={companyName}
          />
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field
            disabled={!editing}
            id="form-input-ponumber"
            fluid
            control={Input}
            label={t('entities.invoice.props.poNumber')}
            value={poNumber}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              updateFormState({ poNumber: e.target.value });
            }}
          />
          <Form.Field
            disabled={!editing}
            error={
              (startDate.setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0) &&
                startDate.setHours(0, 0, 0, 0) < invoice.startDate.setHours(0, 0, 0, 0)) ||
              isInvalidDate(startDate)
            }
          >
            <label htmlFor="form-input-startdate">{t('entities.invoice.props.invoiceDate')}</label>
            <DatePicker
              onChange={(date) => {
                if (date) updateFormState({ startDate: date });
              }}
              selected={startDate}
              minDate={new Date(new Date().setHours(0, 0, 0, 0))}
              onChangeRaw={(e) => e?.preventDefault()}
              id="form-input-startdate"
            />
          </Form.Field>
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input-comments">{t('entities.generalProps.comments')}</label>
            <TextArea
              id="form-input-comments"
              value={comments}
              onChange={(e) => updateFormState({ comments: e.target.value })}
              placeholder={t('entities.generalProps.commentsDescription')}
            />
          </Form.Field>
        </Form.Group>
      </Form>
    </>
  );
}

export default InvoiceProps;
