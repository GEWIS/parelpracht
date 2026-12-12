import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Checkbox, Form, Input, Label } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import * as validator from 'validator';
import {
  Client,
  PaginationParams,
  Product,
  ProductParams,
  ProductStatus,
  Roles,
} from '../../../clients/server.generated';
import ProductCategorySelector from '../productcategories/ProductCategorySelector';
import { formatPrice } from '../../../helpers/monetary';
import ResourceStatus from '../../../stores/resourceStatus';
import { createSingle, deleteSingle, saveSingle } from '../../../stores/single/actionCreators';
import { getSingle } from '../../../stores/single/selectors';
import { SingleEntities } from '../../../stores/single/single';
import { RootState } from '../../../stores/store';
import PropsButtons from '../../PropsButtons';
import TextArea from '../../TextArea';
import { authedUserHasRole } from '../../../stores/auth/selectors';
import ProductVatSelector from './ProductVatSelector';

interface Props {
  create?: boolean;
  onCancel?: () => void;

  product: Product;

  canEdit: Roles[];
  canDelete: Roles[];
}

interface FormState {
  nameDutch: string;
  nameEnglish: string;
  targetPrice: string;
  status: ProductStatus;
  description: string;
  categoryId: number;
  vatId: number;
  contractTextDutch: string;
  contractTextEnglish: string;
  deliverySpecDutch: string | undefined;
  deliverySpecEnglish: string | undefined;
  minTarget: number;
  maxTarget: number;
}

const extractFormState = (product: Product): FormState => ({
  nameDutch: product.nameDutch,
  nameEnglish: product.nameEnglish,
  targetPrice: formatPrice(product.targetPrice),
  status: product.status,
  description: product.description,
  vatId: product.vatId,
  categoryId: product.categoryId,
  contractTextDutch: product.contractTextDutch,
  contractTextEnglish: product.contractTextEnglish,
  deliverySpecDutch: product.deliverySpecificationDutch,
  deliverySpecEnglish: product.deliverySpecificationEnglish,
  minTarget: product.minTarget,
  maxTarget: product.maxTarget,
});

function ProductProps({ create, onCancel, product, canEdit, canDelete }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const resourceStatus = useSelector((state: RootState) => getSingle<Product>(state, SingleEntities.Product).status);
  const userCanEdit = useSelector((state: RootState) => canEdit.some((role) => authedUserHasRole(state, role)));
  const userCanDelete = useSelector((state: RootState) => canDelete.some((role) => authedUserHasRole(state, role)));

  const [editing, setEditing] = useState<boolean>(create ?? false);
  const [hasInstances, setHasInstances] = useState<boolean>(false);
  const [formState, setFormState] = useState<FormState>(() => extractFormState(product));
  const prevStatusRef = useRef(resourceStatus);

  useEffect(() => {
    if (create) return;
    let cancelled = false;
    const client = new Client();
    client
      .getProductContracts(
        product.id,
        new PaginationParams({
          skip: 0,
          take: 1,
        }),
      )
      .then((result) => {
        if (!cancelled) {
          setHasInstances(result.list.length > 0);
        }
      })
      .catch((e) => console.error(e));

    return () => {
      cancelled = true;
    };
  }, [create, product.id]);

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

  const toParams = (): ProductParams => {
    return new ProductParams({
      nameDutch: formState.nameDutch,
      nameEnglish: formState.nameEnglish,
      status: formState.status,
      description: formState.description,
      categoryId: formState.categoryId,
      vatId: formState.vatId,
      contractTextDutch: formState.contractTextDutch,
      contractTextEnglish: formState.contractTextEnglish,
      deliverySpecificationEnglish: formState.deliverySpecEnglish,
      deliverySpecificationDutch: formState.deliverySpecDutch,
      minTarget: formState.minTarget,
      maxTarget: formState.maxTarget,
      targetPrice: Math.round(Number.parseFloat(formState.targetPrice.replace(',', '')) * 100),
    });
  };

  const edit = () => {
    setEditing(true);
    setFormState(extractFormState(product));
  };

  const cancel = () => {
    if (!create) {
      setEditing(false);
      setFormState(extractFormState(product));
    } else if (onCancel) {
      onCancel();
    }
  };

  const save = () => {
    if (create) {
      dispatch(createSingle(SingleEntities.Product, toParams()));
    } else {
      dispatch(saveSingle(SingleEntities.Product, product.id, toParams()));
    }
  };

  const remove = () => {
    if (!create) {
      navigate('/product');
      dispatch(deleteSingle(SingleEntities.Product, product.id));
    }
  };

  const {
    nameDutch,
    nameEnglish,
    targetPrice,
    status,
    description,
    categoryId,
    vatId,
    contractTextDutch,
    contractTextEnglish,
    deliverySpecDutch,
    deliverySpecEnglish,
    minTarget,
    maxTarget,
  } = formState;

  const propsHaveErrors = (): boolean => {
    return (
      validator.isEmpty(nameDutch) ||
      validator.isEmpty(nameEnglish) ||
      vatId < 0 ||
      categoryId < 0 ||
      parseFloat(targetPrice.replace(',', '.')) <= 0 ||
      Number.isNaN(parseFloat(targetPrice.replace(',', '.'))) ||
      (minTarget !== undefined ? minTarget < 0 : false) ||
      maxTarget < (minTarget || 0) ||
      validator.isEmpty(contractTextDutch) ||
      validator.isEmpty(contractTextEnglish)
    );
  };

  const deleteButtonActive = () => {
    if (create) {
      return undefined;
    }
    return !(hasInstances || product.files.length > 0);
  };

  return (
    <>
      <h2>
        {create ? t('pages.product.newProduct') : t('entities.details')}

        <PropsButtons
          editing={editing}
          canEdit={userCanEdit}
          canDelete={deleteButtonActive() && userCanDelete}
          canSave={!propsHaveErrors()}
          entity={SingleEntities.Product}
          status={resourceStatus}
          cancel={cancel}
          edit={edit}
          save={save}
          remove={remove}
        />
      </h2>

      <Form style={{ marginTop: '2em' }}>
        <Form.Group widths="equal">
          <Form.Field
            disabled={!editing}
            required
            id="form-input-dutch-name"
            fluid
            control={Input}
            label={t('entities.product.props.nameNl')}
            placeholder={t('entities.product.props.nameNl')}
            value={nameDutch}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                nameDutch: e.target.value,
              })
            }
            error={validator.isEmpty(nameDutch)}
          />
          <Form.Field
            disabled={!editing}
            required
            fluid
            id="form-input-english-name"
            control={Input}
            label={t('entities.product.props.nameEn')}
            placeholder={t('entities.product.props.nameEn')}
            value={nameEnglish}
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              updateFormState({
                nameEnglish: e.target.value,
              })
            }
            error={validator.isEmpty(nameEnglish)}
          />
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field disabled={!editing} required>
            <label htmlFor="form-input-category">{t('entities.product.props.category')}</label>
            <ProductCategorySelector
              id="form-input-category"
              value={categoryId}
              onChange={(val: number) => {
                updateFormState({
                  categoryId: val,
                });
              }}
            />
          </Form.Field>
          <Form.Field disabled={!editing}>
            <label htmlFor="form-check-status">{t('entities.product.props.status.header')}</label>
            <Checkbox
              toggle
              id="form-check-status"
              label={
                status === ProductStatus.ACTIVE
                  ? t('entities.product.props.status.active')
                  : t('entities.product.props.status.inactive')
              }
              checked={status === ProductStatus.ACTIVE}
              onChange={(_, data) =>
                updateFormState({
                  status: data.checked ? ProductStatus.ACTIVE : ProductStatus.INACTIVE,
                })
              }
            />
          </Form.Field>
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field
            disabled={!editing}
            required
            error={
              parseFloat(targetPrice.replace(',', '.')) <= 0 || Number.isNaN(parseFloat(targetPrice.replace(',', '.')))
            }
          >
            <label htmlFor="form-input-target-price">{t('entities.product.props.price')}</label>
            <Input
              labelPosition="left"
              id="form-input-target-price"
              value={targetPrice}
              onChange={(e) => updateFormState({ targetPrice: e.target.value })}
              fluid
            >
              <Label basic>€</Label>
              <input />
            </Input>
          </Form.Field>
          <Form.Field disabled={!editing} required>
            <label htmlFor="form-input-vat">{t('entities.product.props.valueAddedTax')}</label>
            <ProductVatSelector
              id="form-input-vat"
              value={vatId}
              onChange={(val: number) => {
                updateFormState({
                  vatId: val,
                });
              }}
            />
          </Form.Field>
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field disabled={!editing} error={minTarget !== undefined ? minTarget < 0 : false}>
            <label htmlFor="form-input-minimal-target">{t('entities.product.props.minTarget')}</label>
            <Input
              id="form-input-minimal-target"
              type="number"
              placeholder="Minimal target"
              value={minTarget}
              fluid
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                updateFormState({
                  minTarget: Number(e.target.value),
                })
              }
            />
          </Form.Field>
          <Form.Field disabled={!editing} error={maxTarget < (minTarget || 0)}>
            <label htmlFor="form-input-maximum-target">{t('entities.product.props.maxTarget')}</label>
            <Input
              id="form-input-maximum-target"
              type="number"
              placeholder="Maximum target"
              value={maxTarget}
              fluid
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                updateFormState({
                  maxTarget: Number(e.target.value),
                })
              }
            />
          </Form.Field>
        </Form.Group>
        <Form.Field disabled={!editing}>
          <label htmlFor="form-input-description">{t('entities.product.props.comments')}</label>
          <TextArea
            id="form-input-description"
            value={description}
            onChange={(e) => updateFormState({ description: e.target.value })}
            placeholder="Internal comments"
          />
        </Form.Field>
        <Form.Field required error={validator.isEmpty(contractTextDutch)} disabled={!editing}>
          <label htmlFor="form-input-contract-text-dutch">{t('entities.product.props.contractTextNl')}</label>
          <TextArea
            id="form-input-contract-text-dutch"
            value={contractTextDutch}
            onChange={(e) => updateFormState({ contractTextDutch: e.target.value })}
            placeholder="Contract text in Dutch"
          />
        </Form.Field>
        <Form.Field required error={validator.isEmpty(contractTextEnglish)} disabled={!editing}>
          <label htmlFor="form-input-contract-text-english">{t('entities.product.props.contractTextEn')}</label>
          <TextArea
            id="form-input-contract-text-english"
            value={contractTextEnglish}
            onChange={(e) => updateFormState({ contractTextEnglish: e.target.value })}
            placeholder="Contract text in English"
          />
        </Form.Field>
        <Form.Field disabled={!editing}>
          <label htmlFor="form-input-delivery-spec-dutch">{t('entities.product.props.specsNl')}</label>
          <TextArea
            id="form-input-delivery-spec-dutch"
            value={deliverySpecDutch}
            onChange={(e) => updateFormState({ deliverySpecDutch: e.target.value })}
            placeholder="Delivery specifications in Dutch"
          />
        </Form.Field>
        <Form.Field disabled={!editing}>
          <label htmlFor="form-input-delivery-spec-english">{t('entities.product.props.specsEn')}</label>
          <TextArea
            id="form-delivery-spec-english"
            value={deliverySpecEnglish}
            onChange={(e) => updateFormState({ deliverySpecEnglish: e.target.value })}
            placeholder="Delivery specifications in English"
          />
        </Form.Field>
      </Form>
    </>
  );
}

export default ProductProps;
