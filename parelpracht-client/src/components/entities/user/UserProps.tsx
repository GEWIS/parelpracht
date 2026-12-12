import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Checkbox, Dropdown, Form, Icon, Input, Popup, Segment } from 'semantic-ui-react';
import * as validator from 'validator';
import _ from 'lodash';
import { useTranslation } from 'react-i18next';
import { Gender, LoginMethods, Partial_UserParams_, Roles, User, UserParams } from '../../../clients/server.generated';
import { createSingle, deleteSingle, saveSingle } from '../../../stores/single/actionCreators';
import ResourceStatus from '../../../stores/resourceStatus';
import { RootState } from '../../../stores/store';
import PropsButtons from '../../PropsButtons';
import { SingleEntities } from '../../../stores/single/single';
import { getSingle } from '../../../stores/single/selectors';
import TextArea from '../../TextArea';
import { authedUserHasRole } from '../../../stores/auth/selectors';

interface Props {
  create?: boolean;
  onCancel?: () => void;

  user: User;

  canEdit: Roles[];
}

interface FormState {
  firstName: string;
  lastNamePreposition: string;
  lastName: string;
  gender: Gender;
  email: string;
  comment: string;
  functionName: string;
  replyToEmail: string;
  receiveEmails: boolean;
  sendEmailsToReplyToEmail: boolean;
  roleGeneral: boolean;
  roleSignee: boolean;
  roleFinancial: boolean;
  roleAudit: boolean;
  roleAdmin: boolean;

  ldapOverrideEmail?: boolean;
}

const extractFormState = (user: User, isLdapEnabled: boolean): FormState => {
  const result: FormState = {
    firstName: user.firstName,
    lastNamePreposition: user.lastNamePreposition,
    lastName: user.lastName,
    functionName: user.function,
    gender: user.gender,
    email: user.email,
    comment: user.comment ?? '',
    replyToEmail: user.replyToEmail,

    receiveEmails: user.receiveEmails,
    sendEmailsToReplyToEmail: user.sendEmailsToReplyToEmail,
    roleGeneral: user.roles.find((r) => (r.name as Roles) === Roles.GENERAL) !== undefined,
    roleSignee: user.roles.find((r) => (r.name as Roles) === Roles.SIGNEE) !== undefined,
    roleFinancial: user.roles.find((r) => (r.name as Roles) === Roles.FINANCIAL) !== undefined,
    roleAudit: user.roles.find((r) => (r.name as Roles) === Roles.AUDIT) !== undefined,
    roleAdmin: user.roles.find((r) => (r.name as Roles) === Roles.ADMIN) !== undefined,
  };

  if (isLdapEnabled) {
    if (user.identityLdap) {
      result.ldapOverrideEmail = user.identityLdap.overrideEmail;
    } else {
      result.ldapOverrideEmail = false;
    }
  }

  return result;
};

function UserProps({ create, onCancel, user, canEdit }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const status = useSelector((state: RootState) => getSingle<User>(state, SingleEntities.User).status);
  const loginMethod = useSelector((state: RootState) => state.general.loginMethod);
  const userCanEdit = useSelector((state: RootState) => canEdit.some((role) => authedUserHasRole(state, role)));

  const ldapEnabled = loginMethod === LoginMethods.Ldap && user.identityLdap !== undefined;

  const [editing, setEditing] = useState<boolean>(create ?? false);
  const [formState, setFormState] = useState<FormState>(() => extractFormState(user, ldapEnabled));
  const prevStatusRef = useRef(status);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      setEditing(false);
    }
    prevStatusRef.current = status;
  }, [status]);

  const updateFormState = (updatedValues: Partial<FormState>) => {
    setFormState((prev) => ({
      ...prev,
      ...updatedValues,
    }));
  };

  // TODO: Change backend interface so password and rememberMe are not included in IUserParams
  const toParams = (): UserParams => {
    const result = new UserParams({
      firstName: formState.firstName,
      lastNamePreposition: formState.lastNamePreposition,
      lastName: formState.lastName,
      gender: formState.gender,
      email: formState.email,
      comment: formState.comment,
      function: formState.functionName,
      receiveEmails: formState.receiveEmails,
      replyToEmail: formState.replyToEmail,
      sendEmailsToReplyToEmail: formState.sendEmailsToReplyToEmail,
      password: '',
      rememberMe: false,

      roles: _.compact([
        formState.roleGeneral ? Roles.GENERAL : undefined,
        formState.roleSignee ? Roles.SIGNEE : undefined,
        formState.roleFinancial ? Roles.FINANCIAL : undefined,
        formState.roleAudit ? Roles.AUDIT : undefined,
        formState.roleAdmin ? Roles.ADMIN : undefined,
      ]),
    });

    if (ldapEnabled) {
      result.ldapOverrideEmail = formState.ldapOverrideEmail;
    }

    return result;
  };

  const toPartialParams = (): Partial_UserParams_ => {
    const result = new Partial_UserParams_({
      firstName: formState.firstName,
      lastNamePreposition: formState.lastNamePreposition,
      lastName: formState.lastName,
      gender: formState.gender,
      email: formState.email,
      comment: formState.comment,
      function: formState.functionName,
      receiveEmails: formState.receiveEmails,
      replyToEmail: formState.replyToEmail,
      sendEmailsToReplyToEmail: formState.sendEmailsToReplyToEmail,

      roles: _.compact([
        formState.roleGeneral ? Roles.GENERAL : undefined,
        formState.roleSignee ? Roles.SIGNEE : undefined,
        formState.roleFinancial ? Roles.FINANCIAL : undefined,
        formState.roleAudit ? Roles.AUDIT : undefined,
        formState.roleAdmin ? Roles.ADMIN : undefined,
      ]),
    });

    if (ldapEnabled) {
      result.ldapOverrideEmail = formState.ldapOverrideEmail;
    }

    return result;
  };

  const edit = () => {
    setEditing(true);
    setFormState(extractFormState(user, ldapEnabled));
  };

  const cancel = () => {
    if (!create) {
      setEditing(false);
      setFormState(extractFormState(user, ldapEnabled));
    } else if (onCancel) {
      onCancel();
    }
  };

  const save = () => {
    if (create) {
      dispatch(createSingle(SingleEntities.User, toParams()));
    } else {
      dispatch(saveSingle(SingleEntities.User, user.id, toPartialParams()));
    }
  };

  const remove = () => {
    if (!create) {
      navigate('/users');
      dispatch(deleteSingle(SingleEntities.User, user.id));
    }
  };

  const {
    firstName,
    lastNamePreposition,
    lastName,
    gender,
    email,
    functionName,
    comment,
    replyToEmail,
    receiveEmails,
    sendEmailsToReplyToEmail,
    roleGeneral,
    roleSignee,
    roleAdmin,
    roleAudit,
    roleFinancial,
    ldapOverrideEmail,
  } = formState;

  const propsHaveErrors = (): boolean => {
    return (
      validator.isEmpty(firstName) ||
      validator.isEmpty(lastName) ||
      validator.isEmpty(functionName) ||
      !validator.isEmail(email)
    );
  };

  const deleteButtonActive = () => {
    if (create) {
      return undefined;
    }
    return !(user.roles.length > 0);
  };

  const ldapOverrideEmailCheckbox = ldapEnabled ? (
    <Form.Field>
      <Checkbox
        label={t('entities.user.props.overrideLdapEmail')}
        disabled={!editing}
        id="form-override-ldap-email"
        checked={ldapOverrideEmail}
        onChange={(_, data) =>
          updateFormState({
            ldapOverrideEmail: data.checked!,
          })
        }
      />
    </Form.Field>
  ) : (
    ' '
  );

  const receiveEmailsCheckbox =
    roleAudit || roleFinancial ? (
      <>
        <Form.Field>
          <Checkbox
            label={t('entities.user.props.mailOnInvoice')}
            disabled={!editing}
            id="form-receive-emails"
            checked={receiveEmails}
            onChange={(_, data) =>
              updateFormState({
                receiveEmails: data.checked!,
              })
            }
          />
        </Form.Field>
      </>
    ) : (
      ' '
    );

  return (
    <>
      <h2>
        {create ? t('pages.user.newUser') : t('entities.details')}

        <PropsButtons
          editing={editing}
          canEdit={userCanEdit}
          canDelete={deleteButtonActive()}
          canSave={!propsHaveErrors()}
          entity={SingleEntities.User}
          status={status}
          cancel={cancel}
          edit={edit}
          save={save}
          remove={remove}
        />
      </h2>

      <Form style={{ marginTop: '2em' }}>
        <Form.Group>
          <Form.Field
            disabled={!editing}
            required
            id="form-input-first-name"
            fluid
            control={Input}
            label={t('entities.user.props.firstName')}
            value={firstName}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                firstName: e.target.value,
              })
            }
            width={6}
            error={validator.isEmpty(firstName)}
          />
          <Form.Field
            disabled={!editing}
            id="form-input-middle-name"
            fluid
            control={Input}
            label={t('entities.user.props.preposition')}
            value={lastNamePreposition}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                lastNamePreposition: e.target.value,
              })
            }
            width={4}
          />
          <Form.Field
            disabled={!editing}
            required
            id="form-input-last-name"
            fluid
            control={Input}
            label={t('entities.user.props.lastName')}
            value={lastName}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                lastName: e.target.value,
              })
            }
            width={6}
            error={validator.isEmpty(lastName)}
          />
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field required disabled={!editing} width={3}>
            <label htmlFor="form-input-gender">Gender</label>
            <Dropdown
              id="form-input-gender"
              selection
              placeholder={t('entities.user.props.gender.header')}
              value={gender}
              options={[
                { key: 0, text: t('entities.user.props.gender.male'), value: Gender.MALE },
                { key: 1, text: t('entities.user.props.gender.female'), value: Gender.FEMALE },
                { key: 2, text: t('entities.user.props.gender.unknown'), value: Gender.UNKNOWN },
              ]}
              onChange={(_, data) =>
                updateFormState({
                  gender: data.value as Gender,
                })
              }
              fluid
              width={4}
            />
          </Form.Field>
          <Form.Field
            disabled={!editing}
            id="form-input-function"
            fluid
            required
            width={12}
            control={Input}
            label={t('entities.user.props.function')}
            placeholder={t('entities.user.props.functionDescription')}
            value={functionName}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                functionName: e.target.value,
              })
            }
            error={validator.isEmpty(functionName)}
          />
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field
            disabled={!editing || (ldapEnabled && !ldapOverrideEmail)}
            id="form-input-email"
            fluid
            required
            control={Input}
            label={t('entities.user.props.personalEmail')}
            value={email}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                email: e.target.value,
              })
            }
            error={!validator.isEmail(email)}
          />
          <Form.Field
            disabled={!editing}
            id="form-input-reply-to-email"
            fluid
            control={Input}
            label={t('entities.user.props.replyToEmail')}
            value={replyToEmail}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                replyToEmail: e.target.value,
              })
            }
          />
        </Form.Group>
        {ldapOverrideEmailCheckbox}
        <Form.Field>
          <Checkbox
            label={t('entities.user.props.allMailToReplyTo')}
            disabled={!editing}
            id="form-send-emails-to-reply-to"
            checked={sendEmailsToReplyToEmail}
            onChange={(_, data) =>
              updateFormState({
                sendEmailsToReplyToEmail: data.checked!,
              })
            }
          />
        </Form.Field>
        {receiveEmailsCheckbox}
        <Segment>
          <h3>
            {t('pages.user.permissions')}
            {ldapEnabled ? (
              <Popup
                content={t('entities.user.auth.rolesBlocked')}
                trigger={<Icon circular size="small" name="lock" style={{ float: 'right' }} />}
                position="top center"
              />
            ) : null}
          </h3>
          <Form.Group widths="equal">
            <Form.Field>
              <label htmlFor="form-check-role-signee">{t('entities.user.props.roles.signee')}</label>
              <Checkbox
                disabled={!editing || ldapEnabled}
                toggle
                id="form-check-role-signee"
                checked={roleSignee}
                onChange={(_, data) =>
                  updateFormState({
                    roleSignee: data.checked!,
                  })
                }
              />
            </Form.Field>
            <Form.Field>
              <label htmlFor="form-check-role-financial">{t('entities.user.props.roles.financial')}</label>
              <Checkbox
                disabled={!editing || ldapEnabled}
                toggle
                id="form-check-role-financial"
                checked={roleFinancial}
                onChange={(_, data) =>
                  updateFormState({
                    roleFinancial: data.checked!,
                  })
                }
              />
            </Form.Field>
            <Form.Field>
              <label htmlFor="form-check-role-general">{t('entities.user.props.roles.general')}</label>
              <Checkbox
                disabled={!editing || ldapEnabled}
                toggle
                id="form-check-role-general"
                checked={roleGeneral}
                onChange={(_, data) =>
                  updateFormState({
                    roleGeneral: data.checked!,
                  })
                }
              />
            </Form.Field>
            <Form.Field>
              <label htmlFor="form-check-role-audit">{t('entities.user.props.roles.audit')}</label>
              <Checkbox
                disabled={!editing || ldapEnabled}
                toggle
                id="form-check-role-audit"
                checked={roleAudit}
                onChange={(_, data) =>
                  updateFormState({
                    roleAudit: data.checked!,
                  })
                }
              />
            </Form.Field>
            <Form.Field>
              <label htmlFor="form-check-role-admin">{t('entities.user.props.roles.admin')}</label>
              <Checkbox
                disabled={!editing || ldapEnabled}
                toggle
                id="form-check-role-admin"
                checked={roleAdmin}
                onChange={(_, data) =>
                  updateFormState({
                    roleAdmin: data.checked!,
                  })
                }
              />
            </Form.Field>
          </Form.Group>
        </Segment>
        <Form.Field disabled={!editing}>
          <label htmlFor="form-input-comment">{t('entities.user.props.comments')}</label>
          <TextArea
            id="form-delivery-spec-english"
            value={comment}
            onChange={(e) => updateFormState({ comment: e.target.value })}
            placeholder={t('entities.user.props.comments')}
          />
        </Form.Field>
      </Form>
    </>
  );
}

export default UserProps;
