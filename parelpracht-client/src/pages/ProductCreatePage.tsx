import { useEffect, useRef } from 'react';
import { Modal } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Product, ProductStatus, Roles } from '../clients/server.generated';
import { RootState } from '../stores/store';
import ProductProps from '../components/entities/product/ProductProps';
import ResourceStatus from '../stores/resourceStatus';
import AlertContainer from '../components/alerts/AlertContainer';
import { SingleEntities } from '../stores/single/single';
import { getSingle } from '../stores/single/selectors';
import { clearSingle } from '../stores/single/actionCreators';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import { useTitle } from '../components/TitleContext';
import { closeModal } from '../helpers/navigation';

function ProductCreatePage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const status = useSelector((state: RootState) => getSingle<Product>(state, SingleEntities.Product).status);
  const prevStatusRef = useRef(status);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.Product));
  }, [dispatch]);

  useEffect(() => {
    setTitle(t('pages.product.newProduct'));
  }, [setTitle, t]);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      navigate('/product');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: 'Product successfully created',
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
  }, [status, navigate, dispatch]);

  const close = () => {
    closeModal(navigate, '/product');
  };

  const product: Product = {
    id: -1,
    nameDutch: '',
    nameEnglish: '',
    targetPrice: 0,
    status: ProductStatus.ACTIVE,
    description: '',
    categoryId: -1,
    contractTextDutch: '',
    contractTextEnglish: '',
    deliverySpecificationDutch: '',
    deliverySpecificationEnglish: '',
    minTarget: 0,
    maxTarget: 0,
  } as Product;

  return (
    <Modal onClose={close} open closeIcon dimmer="blurring" closeOnDimmerClick={false}>
      <Modal.Content>
        <AlertContainer />
        <ProductProps product={product} create onCancel={close} canEdit={[Roles.ADMIN]} canDelete={[Roles.ADMIN]} />
      </Modal.Content>
    </Modal>
  );
}

export default ProductCreatePage;
