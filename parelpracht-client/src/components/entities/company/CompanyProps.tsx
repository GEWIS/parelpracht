import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Checkbox, Form, Input } from 'semantic-ui-react';
import * as validator from 'validator';
import { useTranslation } from 'react-i18next';
import { Company, CompanyParams, CompanyStatus, Roles } from '../../../clients/server.generated';
import { createSingle, deleteSingle, saveSingle } from '../../../stores/single/actionCreators';
import ResourceStatus from '../../../stores/resourceStatus';
import { RootState } from '../../../stores/store';
import PropsButtons from '../../PropsButtons';
import { getSingle } from '../../../stores/single/selectors';
import { SingleEntities } from '../../../stores/single/single';
import AuthorizationComponent from '../../AuthorizationComponent';
import TextArea from '../../TextArea';
import { authedUserHasRole } from '../../../stores/auth/selectors';
import CountrySelector from './CountrySelector';

const emailHasError = (value: string) => {
  const email = value.trim();
  return !validator.isEmpty(email) && !validator.isEmail(email);
};

const vatNumberHasError = (value: string) => {
  const vatNumber = value.replace(/\s/g, '').toUpperCase();
  return !validator.isEmpty(vatNumber) && !validator.isVAT(vatNumber, 'NL');
};

interface Props {
  create?: boolean;
  onCancel?: () => void;

  company: Company;

  canEdit: Roles[];
  canDelete: Roles[];
}

interface FormState {
  name: string;
  comments: string | undefined;
  email: string;
  vatNumber: string;
  phoneNumber: string | undefined;
  status: CompanyStatus;
  addressStreet: string;
  addressPostalCode: string;
  addressCity: string;
  addressCountry: string;
  invoiceAddressStreet: string;
  invoiceAddressPostalCode: string;
  invoiceAddressCity: string;
  invoiceAddressCountry: string;
}

const extractFormState = (company: Company): FormState => ({
  name: company.name,
  comments: company.comments,
  email: company.email,
  vatNumber: company.vatNumber,
  phoneNumber: company.phoneNumber,
  status: company.status,
  addressStreet: company.addressStreet,
  addressPostalCode: company.addressPostalCode,
  addressCity: company.addressCity,
  addressCountry: company.addressCountry,
  invoiceAddressStreet: company.invoiceAddressStreet,
  invoiceAddressPostalCode: company.invoiceAddressPostalCode,
  invoiceAddressCity: company.invoiceAddressCity,
  invoiceAddressCountry: company.invoiceAddressCountry,
});

function CompanyProps({ create, onCancel, company, canEdit, canDelete }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const resourceStatus = useSelector((state: RootState) => getSingle<Company>(state, SingleEntities.Company).status);
  const userCanEdit = useSelector((state: RootState) => canEdit.some((role) => authedUserHasRole(state, role)));
  const userCanDelete = useSelector((state: RootState) => canDelete.some((role) => authedUserHasRole(state, role)));

  const [editing, setEditing] = useState<boolean>(create ?? false);
  const [formState, setFormState] = useState<FormState>(() => extractFormState(company));
  const prevStatusRef = useRef(resourceStatus);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && resourceStatus === ResourceStatus.FETCHED) {
      setEditing(false);
    }
    prevStatusRef.current = resourceStatus;
  }, [resourceStatus]);

  const updateFormState = (updatedValues: Partial<FormState>) => {
    setFormState((prev) => ({
      ...prev,
      ...updatedValues,
    }));
  };

  const toParams = (): CompanyParams => {
    return new CompanyParams({
      name: formState.name,
      comments: formState.comments,
      phoneNumber: formState.phoneNumber,
      email: formState.email,
      vatNumber: formState.vatNumber,
      status: formState.status,
      addressStreet: formState.addressStreet,
      addressPostalCode: formState.addressPostalCode,
      addressCity: formState.addressCity,
      addressCountry: formState.addressCountry,
      invoiceAddressStreet: formState.invoiceAddressStreet,
      invoiceAddressPostalCode: formState.invoiceAddressPostalCode,
      invoiceAddressCity: formState.invoiceAddressCity,
      invoiceAddressCountry: formState.invoiceAddressCountry,
    });
  };

  const edit = () => {
    setEditing(true);
    setFormState(extractFormState(company));
  };

  const cancel = () => {
    if (!create) {
      setEditing(false);
      setFormState(extractFormState(company));
    } else if (onCancel) {
      onCancel();
    }
  };

  const save = () => {
    if (create) {
      dispatch(createSingle(SingleEntities.Company, toParams()));
    } else {
      dispatch(saveSingle(SingleEntities.Company, company.id, toParams()));
    }
  };

  const remove = () => {
    if (!create) {
      navigate('/company');
      dispatch(deleteSingle(SingleEntities.Company, company.id));
    }
  };

  const deleteButtonActive = () => {
    if (create) {
      return undefined;
    }
    return !(company.contacts.length > 0 || company.invoices.length > 0 || company.contacts.length > 0);
  };

  const {
    name,
    comments,
    email,
    vatNumber,
    phoneNumber,
    status,
    addressStreet,
    addressPostalCode,
    addressCity,
    addressCountry,
    invoiceAddressStreet,
    invoiceAddressPostalCode,
    invoiceAddressCity,
    invoiceAddressCountry,
  } = formState;

  const propsHaveErrors = (): boolean => {
    return (
      validator.isEmpty(name) ||
      (!validator.isEmpty(phoneNumber!) && !validator.isMobilePhone(phoneNumber!)) ||
      validator.isEmpty(addressStreet) ||
      validator.isEmpty(addressCity) ||
      !validator.isPostalCode(addressPostalCode, 'any') ||
      emailHasError(email) ||
      vatNumberHasError(vatNumber)
    );
  };

  return (
    <>
      <h2>
        {create ? t('entities.company.newCompany') : t('entities.company.props.details')}
        <AuthorizationComponent roles={[Roles.ADMIN, Roles.GENERAL]} notFound={false}>
          <PropsButtons
            editing={editing}
            canEdit={userCanEdit}
            canDelete={deleteButtonActive() && userCanDelete}
            canSave={!propsHaveErrors()}
            entity={SingleEntities.Company}
            status={resourceStatus}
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
            required
            disabled={!editing}
            id="form-input-name"
            placeholder={t('entities.company.props.name')}
            fluid
            control={Input}
            label={t('entities.company.props.name')}
            value={name}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                name: e.target.value,
              })
            }
            error={validator.isEmpty(name)}
          />
          <Form.Field
            disabled={!editing}
            id="form-input-phone-number"
            fluid
            control={Input}
            label={t('entities.company.props.number')}
            placeholder={t('entities.company.props.number')}
            value={phoneNumber}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                phoneNumber: e.target.value,
              })
            }
            error={!validator.isEmpty(phoneNumber!) && !validator.isMobilePhone(phoneNumber!)}
          />
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field
            disabled={!editing}
            id="form-input-email"
            fluid
            control={Input}
            label={t('entities.company.props.email')}
            placeholder={t('entities.company.props.email')}
            value={email}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                email: e.target.value,
              })
            }
            error={emailHasError(email)}
          />
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field>
            <label htmlFor="form-check-status">{t('entities.product.props.status.header')}</label>
            <Checkbox
              disabled={!editing}
              toggle
              id="form-check-status"
              label={
                status === CompanyStatus.ACTIVE
                  ? t('entities.product.props.status.active')
                  : t('entities.product.props.status.inactive')
              }
              checked={status === CompanyStatus.ACTIVE}
              onChange={(_, data) =>
                updateFormState({
                  status: data.checked ? CompanyStatus.ACTIVE : CompanyStatus.INACTIVE,
                })
              }
            />
          </Form.Field>
          <Form.Field
            disabled={!editing}
            id="form-input-vat-number"
            fluid
            control={Input}
            label={t('entities.company.props.vatNumber')}
            placeholder={t('entities.company.props.vatNumber')}
            value={vatNumber}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                vatNumber: e.target.value,
              })
            }
            error={vatNumberHasError(vatNumber)}
          />
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input-description">{t('entities.company.props.description')}</label>
            <TextArea
              id="form-input-description"
              value={comments}
              onChange={(e) => updateFormState({ comments: e.target.value })}
              placeholder={t('entities.company.props.description')}
            />
          </Form.Field>
        </Form.Group>
        <h2>{t('entities.company.props.addressInformation')}</h2>
        <Form.Group widths="equal">
          <Form.Field disabled={!editing} required error={validator.isEmpty(addressStreet)}>
            <label htmlFor="form-input-address-street">{t('entities.company.props.street')}</label>
            <Input
              id="form-input-address-street"
              value={addressStreet}
              fluid
              onChange={(e) => updateFormState({ addressStreet: e.target.value })}
              placeholder={t('entities.company.props.street')}
            />
          </Form.Field>
          <Form.Field disabled={!editing} required error={validator.isEmpty(addressCity)}>
            <label htmlFor="form-input-address-city">{t('entities.company.props.city')}</label>
            <Input
              id="form-input-address-city"
              value={addressCity}
              fluid
              onChange={(e) => updateFormState({ addressCity: e.target.value })}
              placeholder={t('entities.company.props.city')}
            />
          </Form.Field>
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field disabled={!editing} required error={!validator.isPostalCode(addressPostalCode, 'any')}>
            <label htmlFor="form-input-address-postal-code">{t('entities.company.props.postalCode')}</label>
            <Input
              id="form-input-address-postal-code"
              value={addressPostalCode}
              fluid
              onChange={(e) => updateFormState({ addressPostalCode: e.target.value })}
              placeholder={t('entities.company.props.postalCode')}
            />
          </Form.Field>
          <CountrySelector
            editing={editing}
            country={addressCountry}
            updateValue={(_, data) =>
              updateFormState({
                addressCountry: data.value?.toString() ?? '',
              })
            }
            id="form-input-address-country"
          />
        </Form.Group>
        <h2>{t('entities.company.props.invoiceAddress')}</h2>
        <Form.Group widths="equal">
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input--invoice-address-street">{t('entities.company.props.street')}</label>
            <Input
              id="form-input-invoice-address-street"
              value={invoiceAddressStreet}
              onChange={(e) => updateFormState({ invoiceAddressStreet: e.target.value })}
              placeholder={t('entities.company.props.street')}
              fluid
            />
          </Form.Field>
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input-invoice-address-city">{t('entities.company.props.city')}</label>
            <Input
              id="form-input-invoice-address-city"
              value={invoiceAddressCity}
              onChange={(e) => updateFormState({ invoiceAddressCity: e.target.value })}
              placeholder={t('entities.company.props.city')}
              fluid
            />
          </Form.Field>
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input-invoice-address-postal-code">{t('entities.company.props.postalCode')}</label>
            <Input
              id="form-input-invoice-address-postal-code"
              value={invoiceAddressPostalCode}
              onChange={(e) => updateFormState({ invoiceAddressPostalCode: e.target.value })}
              placeholder={t('entities.company.props.postalCode')}
              fluid
            />
          </Form.Field>
          <CountrySelector
            editing={editing}
            country={invoiceAddressCountry}
            updateValue={(_, data) =>
              updateFormState({
                invoiceAddressCountry: data.value?.toString() ?? '',
              })
            }
            id="form-input-invoice-address-country"
          />
        </Form.Group>
      </Form>
    </>
  );
}

export default CompanyProps;
