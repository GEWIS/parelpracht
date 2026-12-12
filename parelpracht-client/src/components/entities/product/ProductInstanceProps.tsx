import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Form, Input, Label } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import {
  ActivityType,
  Contract,
  ContractStatus,
  ProductInstance,
  ProductInstanceParams,
  ProductSummary,
  Roles,
  VATSummary,
} from '../../../clients/server.generated';
import ResourceStatus from '../../../stores/resourceStatus';
import { RootState } from '../../../stores/store';
import { getSummaryCollection } from '../../../stores/summaries/selectors';
import PropsButtons from '../../PropsButtons';
import { SingleEntities } from '../../../stores/single/single';
import AuthorizationComponent from '../../AuthorizationComponent';
import { getLastStatus } from '../../../helpers/activity';
import { authedUserHasRole } from '../../../stores/auth/selectors';
import { SummaryCollections } from '../../../stores/summaries/summaries';
import ProductLink from './ProductLink';
import ProductSelector from './ProductSelector';

interface Props {
  create?: boolean;
  onCancel?: () => void;

  contract: Contract;
  productInstance: ProductInstance;
  status: ResourceStatus;

  saveProductInstance: (productInstance: ProductInstanceParams) => void;
  createProductInstance: (productInstance: ProductInstanceParams) => void;
  removeProductInstance: () => void;
}

interface FormState {
  productId: number;
  basePrice: string;
  discount: string;
  details?: string;
}

const extractFormState = (productInstance: ProductInstance): FormState => ({
  productId: productInstance.productId,
  basePrice: (productInstance.basePrice / 100).toString(),
  discount: (productInstance.discount / 100).toString(),
  details: productInstance.details,
});

function ProductInstanceProps({
  create,
  onCancel,
  contract,
  productInstance,
  status,
  saveProductInstance,
  createProductInstance,
  removeProductInstance,
}: Props) {
  const { t } = useTranslation();

  const isAdmin = useSelector((state: RootState) => authedUserHasRole(state, Roles.ADMIN));
  const productsCollection = useSelector((state: RootState) =>
    getSummaryCollection<ProductSummary>(state, SummaryCollections.Products),
  );
  const vatCollection = useSelector((state: RootState) =>
    getSummaryCollection<VATSummary>(state, SummaryCollections.ValueAddedTax),
  );

  const [editing, setEditing] = useState<boolean>(create ?? false);
  const [valueAddedTax, setValueAddedTax] = useState<string>(() =>
    productInstance.product ? productInstance.product.valueAddedTax.amount.toString() : '0',
  );
  const [formState, setFormState] = useState<FormState>(() => extractFormState(productInstance));
  const prevStatusRef = useRef(status);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      setEditing(false);
    }
    prevStatusRef.current = status;
  }, [status]);

  const getBasePrice = (id: number) => productsCollection.lookup[id].targetPrice;
  const getValueAddedTax = (id: number) => vatCollection.lookup[productsCollection.lookup[id].vatId].amount;

  const updateFormState = (updatedValues: Partial<FormState>) => {
    setFormState((prev) => ({
      ...prev,
      ...updatedValues,
    }));
  };

  const toParams = (): ProductInstanceParams => {
    return new ProductInstanceParams({
      productId: formState.productId,
      basePrice: Math.round(parseFloat(formState.basePrice.replace(',', '.')) * 100),
      discount: Math.round(parseFloat(formState.discount.replace(',', '.')) * 100),
      details: formState.details,
    });
  };

  const edit = () => {
    setEditing(true);
    setFormState(extractFormState(productInstance));
  };

  const cancel = () => {
    if (!create) {
      setEditing(false);
      setFormState(extractFormState(productInstance));
    } else if (onCancel) {
      onCancel();
    }
  };

  const save = () => {
    if (create) {
      createProductInstance(toParams());
    } else {
      saveProductInstance(toParams());
    }
  };

  const remove = () => {
    if (!create && removeProductInstance) {
      removeProductInstance();
    }
  };

  const { productId, basePrice, discount, details } = formState;

  const propsHaveErrors = (): boolean => {
    return (
      productId < 0 ||
      Number.isNaN(Math.round(parseFloat(basePrice.replace(',', '.')) * 100)) ||
      Number.isNaN(Math.round(parseFloat(discount.replace(',', '.')) * 100))
    );
  };

  const deleteButtonActive = () => {
    if (create) {
      return undefined;
    }
    return !(
      contract.activities
        .filter((a) => a.type === ActivityType.STATUS && a.subType !== null)
        .some((a) =>
          [ContractStatus.SENT, ContractStatus.CONFIRMED, ContractStatus.CANCELLED, ContractStatus.FINISHED].includes(
            a.subType!,
          ),
        ) ||
      productInstance.activities.filter((a) => a.type === ActivityType.STATUS).length > 1 ||
      productInstance.invoiceId === undefined
    );
  };

  const editButtonActive = () => {
    if (isAdmin) {
      return true;
    }

    if (create) {
      return undefined;
    }
    const contractStatus = getLastStatus(contract.activities.filter((a) => a.type === ActivityType.STATUS));
    return !(
      contractStatus!.subType === ContractStatus.CONFIRMED ||
      contractStatus!.subType === ContractStatus.FINISHED ||
      contractStatus!.subType === ContractStatus.CANCELLED ||
      productInstance.invoiceId !== undefined
    );
  };

  let productNameElement = (
    <Form.Field>
      <label htmlFor="form-product-dropdown">{t('entity.product')}</label>
      <br />
      <ProductLink id={productId} />
    </Form.Field>
  );
  if (create) {
    productNameElement = (
      <Form.Field disabled={!editing || productInstance.id >= 0}>
        <label htmlFor="form-product-dropdown">{t('entity.product')}</label>
        <ProductSelector
          id="form-product-dropdown"
          value={productId}
          onChange={(id: string) => {
            if (id === '') {
              updateFormState({
                productId: -1,
                basePrice: '0',
              });
            } else {
              const parsedId = parseInt(id, 10);
              updateFormState({
                productId: parsedId,
                basePrice: (getBasePrice(parsedId) / 100).toString(),
              });
              setValueAddedTax(getValueAddedTax(parsedId).toString());
            }
          }}
          clearable
          fluid
        />
      </Form.Field>
    );
  }

  return (
    <>
      <h2>
        {create ? t('entities.productInstance.newProduct') : t('entities.details')}

        <AuthorizationComponent roles={[Roles.ADMIN, Roles.GENERAL]} notFound={false}>
          <PropsButtons
            editing={editing}
            canEdit={editButtonActive() || isAdmin}
            canDelete={deleteButtonActive()}
            canSave={!propsHaveErrors()}
            entity={SingleEntities.ProductInstance}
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
          {productNameElement}
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input-details">{t('entities.productInstance.props.details')}</label>
            <Input
              id="form-input-details"
              value={details}
              onChange={(e) => updateFormState({ details: e.target.value })}
              placeholder={t('entities.productInstance.props.details')}
              fluid
            />
          </Form.Field>
        </Form.Group>
        <Form.Group widths="equal">
          <Form.Field
            disabled={!editing}
            error={Number.isNaN(Math.round(parseFloat(basePrice.replace(',', '.')) * 100))}
            value={parseFloat(basePrice.replace(',', '.')).toFixed(2)}
          >
            <label htmlFor="form-input-base-price">{t('entities.productInstance.props.basePrice')}</label>
            <Input
              labelPosition="left"
              id="form-input-base-price"
              value={basePrice}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                updateFormState({
                  basePrice: e.target.value,
                })
              }
              fluid
            >
              <Label basic>€</Label>
              <input />
            </Input>
          </Form.Field>
          <Form.Field
            disabled={!editing}
            error={Number.isNaN(Math.round(parseFloat(discount.replace(',', '.')) * 100))}
          >
            <label htmlFor="form-input-discount">{t('entities.productInstance.props.discount')}</label>
            <Input
              labelPosition="left"
              id="form-input-discount"
              value={discount}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                updateFormState({
                  discount: e.target.value,
                })
              }
              fluid
            >
              <Label basic>€</Label>
              <input />
            </Input>
          </Form.Field>
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input-value-added-tax">{t('entities.productInstance.props.valueAddedTax')}</label>
            <Input labelPosition="left" id="form-input-value-added-tax" value={valueAddedTax} fluid>
              <Label basic>%</Label>
              <input />
            </Input>
          </Form.Field>
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input-real-price-no-vat">{t('entities.productInstance.props.realPriceNoVat')}</label>
            <Input
              labelPosition="left"
              id="form-input-real-price-no-vat"
              value={(parseFloat(basePrice.replace(',', '.')) - parseFloat(discount.replace(',', '.'))).toFixed(2)}
              fluid
            >
              <Label basic>€</Label>
              <input />
            </Input>
          </Form.Field>
          <Form.Field disabled={!editing}>
            <label htmlFor="form-input-real-price-with-vat">
              {t('entities.productInstance.props.realPriceWithVat')}
            </label>
            <Input
              labelPosition="left"
              id="form-input-real-price-with-vat"
              value={(
                (parseFloat(basePrice.replace(',', '.')) - parseFloat(discount.replace(',', '.'))) *
                (parseFloat(valueAddedTax) / 100 + 1)
              ).toFixed(2)}
              fluid
            >
              <Label basic>€</Label>
              <input />
            </Input>
          </Form.Field>
        </Form.Group>
      </Form>
    </>
  );
}

export default ProductInstanceProps;
