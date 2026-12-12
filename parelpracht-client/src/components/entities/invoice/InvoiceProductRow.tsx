import { useState } from 'react';
import { Icon, Table } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { ProductInstance, Roles } from '../../../clients/server.generated';
import { RootState } from '../../../stores/store';
import { getProductName } from '../../../stores/product/selectors';
import { formatPriceDiscount, formatPriceFull } from '../../../helpers/monetary';
import ContractLink from '../contract/ContractLink';
import DeleteButton from '../../DeleteButton';
import ResourceStatus from '../../../stores/resourceStatus';
import { showTransientAlert } from '../../../stores/alerts/actionCreators';
import AuthorizationComponent from '../../AuthorizationComponent';

interface Props {
  productInstance: ProductInstance;
  removeProduct: (id: number) => void;
  canDelete: boolean;
}

function InvoiceProductRow({ productInstance, removeProduct, canDelete }: Props) {
  const dispatch = useDispatch();
  const productName = useSelector((state: RootState) => getProductName(state, productInstance.productId));
  const [status, setStatus] = useState<ResourceStatus>(ResourceStatus.FETCHED);

  const handleRemoveProduct = () => {
    setStatus(ResourceStatus.DELETING);
    try {
      removeProduct(productInstance.id);
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: 'Deleted product from invoice successfully.',
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    } catch {
      setStatus(ResourceStatus.FETCHED);
      dispatch(
        showTransientAlert({
          title: 'Error',
          message: 'Error deleting product from invoice.',
          type: 'error',
          displayTimeInMs: 1000,
        }),
      );
    }
  };

  return (
    <Table.Row>
      <Table.Cell>
        <Icon name="shopping bag" /> {productName}
        {productInstance.details !== '' ? ` (${productInstance.details})` : ''}
      </Table.Cell>
      <Table.Cell collapsing>{formatPriceDiscount(productInstance.discount)}</Table.Cell>
      <Table.Cell collapsing>{formatPriceFull(productInstance.basePrice - productInstance.discount)}</Table.Cell>
      <Table.Cell collapsing>
        <ContractLink id={productInstance.contractId} showId showName={false} />
      </Table.Cell>
      <Table.Cell collapsing>
        <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN]} notFound={false}>
          <DeleteButton
            remove={handleRemoveProduct}
            entity="InvoiceProduct"
            status={status}
            canDelete={canDelete}
            size="mini"
            color="red"
          />
        </AuthorizationComponent>
      </Table.Cell>
    </Table.Row>
  );
}

export default InvoiceProductRow;
