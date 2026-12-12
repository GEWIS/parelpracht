import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Form, Input, TextArea } from 'semantic-ui-react';
import * as validator from 'validator';
import { useTranslation } from 'react-i18next';
import { ActivityType, Contract, ContractParams, Roles } from '../../../clients/server.generated';
import { createSingle, deleteSingle, saveSingle } from '../../../stores/single/actionCreators';
import ResourceStatus from '../../../stores/resourceStatus';
import { RootState } from '../../../stores/store';
import CompanySelector from '../company/CompanySelector';
import ContactSelector from '../contact/ContactSelector';
import PropsButtons from '../../PropsButtons';
import { SingleEntities } from '../../../stores/single/single';
import { getSingle } from '../../../stores/single/selectors';
import UserSelector from '../user/UserSelector';
import { showTransientAlert } from '../../../stores/alerts/actionCreators';
import { formatDocumentIdTitle } from '../../../helpers/documents';
import AuthorizationComponent from '../../AuthorizationComponent';

interface Props {
  create?: boolean;
  companyPredefined?: boolean;
  onCancel?: () => void;

  contract: Contract;
}

interface FormState {
  title: string;
  comments: string;
  contactSelection: number;
  companySelection: number;
  assignedToSelection?: number;
}

const extractFormState = (contract: Contract): FormState => ({
  title: contract.title,
  companySelection: contract.companyId,
  contactSelection: contract.contactId,
  comments: contract.comments ?? '',
  assignedToSelection: contract.assignedToId,
});

function ContractProps({ create, companyPredefined, onCancel, contract }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const status = useSelector((state: RootState) => getSingle<Contract>(state, SingleEntities.Contract).status);

  const [editing, setEditing] = useState<boolean>(create ?? false);
  const [formState, setFormState] = useState<FormState>(() => extractFormState(contract));
  const prevStatusRef = useRef(status);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      setEditing(false);
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Properties of ${formatDocumentIdTitle(
            contract.id,
            contract.title,
            SingleEntities.Contract,
          )} successfully updated.`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
  }, [status, contract.id, contract.title, dispatch]);

  const updateFormState = (updatedValues: Partial<FormState>) => {
    setFormState((prev) => ({
      ...prev,
      ...updatedValues,
    }));
  };

  const toParams = (): ContractParams => {
    return new ContractParams({
      title: formState.title,
      companyId: formState.companySelection,
      contactId: formState.contactSelection,
      comments: formState.comments,
      assignedToId: formState.assignedToSelection,
    });
  };

  const edit = () => {
    setEditing(true);
    setFormState(extractFormState(contract));
  };

  const cancel = () => {
    if (!create) {
      setEditing(false);
      setFormState(extractFormState(contract));
    } else if (onCancel) {
      onCancel();
    }
  };

  const save = () => {
    if (create) {
      dispatch(createSingle(SingleEntities.Contract, toParams()));
    } else {
      dispatch(saveSingle(SingleEntities.Contract, contract.id, toParams()));
    }
  };

  const remove = () => {
    if (!create) {
      navigate('/contract');
      dispatch(deleteSingle(SingleEntities.Contract, contract.id));
    }
  };

  const { title, companySelection, contactSelection, assignedToSelection, comments } = formState;

  const propsHaveErrors = (): boolean => {
    return validator.isEmpty(title) || companySelection < 0 || contactSelection < 0;
  };

  const deleteButtonActive = () => {
    // If we create a contract, do not show the button
    if (create) {
      return undefined;
    }
    // If we violate any preconditions, disable the button
    return !(
      contract.activities.filter((a) => a.type === ActivityType.STATUS).length > 1 ||
      contract.products.length > 0 ||
      contract.files.length > 0
    );
  };

  return (
    <>
      <h2>
        {create ? t('pages.contract.newContract') : t('entities.details')}

        <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN]} notFound={false}>
          <PropsButtons
            editing={editing}
            canEdit
            canDelete={deleteButtonActive()}
            canSave={!propsHaveErrors()}
            entity={SingleEntities.Contract}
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
            required
            id="form-input-title"
            fluid
            control={Input}
            label={t('entities.contract.props.title')}
            value={title}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                title: e.target.value,
              })
            }
            error={validator.isEmpty(title)}
          />
          <Form.Field disabled={!editing}>
            <label htmlFor="form-assigned-to-selector">{t('entities.generalProps.assignedTo')}</label>
            <UserSelector
              id="form-assigned-to-selector"
              value={assignedToSelection}
              onChange={(val: number | '') =>
                updateFormState({
                  assignedToSelection: val === '' ? undefined : val,
                })
              }
              clearable
              role={Roles.GENERAL}
            />
          </Form.Field>
        </Form.Group>
        <Form.Field disabled={!create} required>
          <label htmlFor="form-company-selector">{t('entity.company')}</label>
          <CompanySelector
            id="form-company-selector"
            disabled={companyPredefined}
            value={companySelection}
            onChange={(val: number) =>
              updateFormState({
                companySelection: val,
              })
            }
          />
        </Form.Field>
        <Form.Field disabled={!editing} required>
          <label htmlFor="form-contact-selector">{t('entity.contact')}</label>
          <ContactSelector
            id="form-contact-selector"
            // disabled={editing && (companySelection === -1)}
            companyId={companySelection}
            value={contactSelection}
            onChange={(val: number) =>
              updateFormState({
                contactSelection: val,
              })
            }
            clearable
            placeholder={t('entity.contact')}
          />
        </Form.Field>
        <Form.Field disabled={!editing}>
          <label htmlFor="form-input-comments">{t('entities.generalProps.comments')}</label>
          <TextArea
            id="form-input-comments"
            value={comments}
            onChange={(e) => updateFormState({ comments: e.target.value })}
            placeholder={t('entities.generalProps.commentsDescription')}
          />
        </Form.Field>
      </Form>
    </>
  );
}

export default ContractProps;
