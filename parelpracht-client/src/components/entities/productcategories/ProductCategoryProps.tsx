import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Form, Input } from 'semantic-ui-react';
import * as validator from 'validator';
import { useTranslation } from 'react-i18next';
import { CategoryParams, ProductCategory, Roles } from '../../../clients/server.generated';
import { createSingle, deleteSingle, saveSingle } from '../../../stores/single/actionCreators';
import ResourceStatus from '../../../stores/resourceStatus';
import { RootState } from '../../../stores/store';
import PropsButtons from '../../PropsButtons';
import { getSingle } from '../../../stores/single/selectors';
import { SingleEntities } from '../../../stores/single/single';
import AuthorizationComponent from '../../AuthorizationComponent';

interface Props {
  create?: boolean;
  onCancel?: () => void;

  category: ProductCategory;
}

function ProductCategoryProps({ create, onCancel, category }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const status = useSelector(
    (state: RootState) => getSingle<ProductCategory>(state, SingleEntities.ProductCategory).status,
  );

  const [editing, setEditing] = useState<boolean>(create ?? false);
  const [name, setName] = useState<string>(category.name);
  const prevStatusRef = useRef(status);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      setEditing(false);
    }
    prevStatusRef.current = status;
  }, [status]);

  const toParams = (): CategoryParams => {
    return new CategoryParams({
      name,
    });
  };

  const edit = () => {
    setEditing(true);
    setName(category.name);
  };

  const cancel = () => {
    if (!create) {
      setEditing(false);
      setName(category.name);
    } else if (onCancel) {
      onCancel();
    }
  };

  const save = () => {
    if (create) {
      dispatch(createSingle(SingleEntities.ProductCategory, toParams()));
    } else {
      dispatch(saveSingle(SingleEntities.ProductCategory, category.id, toParams()));
    }
  };

  const remove = () => {
    if (!create) {
      navigate('/category');
      dispatch(deleteSingle(SingleEntities.ProductCategory, category.id));
    }
  };

  const propsHaveErrors = (): boolean => {
    return validator.isEmpty(name);
  };

  const deleteButtonActive = () => {
    if (create) {
      return undefined;
    }
    return !(category.products.length > 0);
  };

  return (
    <>
      <h2>
        {create ? t('entities.category.newCategory') : t('entities.company.props.details')}

        <AuthorizationComponent roles={[Roles.ADMIN]} notFound={false}>
          <PropsButtons
            editing={editing}
            canEdit
            canDelete={deleteButtonActive()}
            canSave={!propsHaveErrors()}
            entity={SingleEntities.ProductCategory}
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
            required
            disabled={!editing}
            id="form-input-name"
            placeholder={t('entities.category.props.name')}
            fluid
            control={Input}
            label={t('entities.category.props.name')}
            value={name}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
            error={validator.isEmpty(name)}
          />
        </Form.Group>
      </Form>
    </>
  );
}

export default ProductCategoryProps;
