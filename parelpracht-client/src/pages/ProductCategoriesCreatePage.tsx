import { useEffect, useRef } from 'react';
import { Modal } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ProductCategory } from '../clients/server.generated';
import { clearSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import ResourceStatus from '../stores/resourceStatus';
import AlertContainer from '../components/alerts/AlertContainer';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import ProductCategoryProps from '../components/entities/productcategories/ProductCategoryProps';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import { closeModal } from '../helpers/navigation';

function ProductCategoriesCreatePage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const status = useSelector(
    (state: RootState) => getSingle<ProductCategory>(state, SingleEntities.ProductCategory).status,
  );
  const prevStatusRef = useRef(status);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.ProductCategory));
  }, [dispatch]);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      navigate('/category');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: 'Category successfully created',
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
  }, [status, navigate, dispatch]);

  const close = () => {
    closeModal(navigate, '/category');
  };

  const category = {
    id: 0,
    name: '',
    products: [],
  } as unknown as ProductCategory;

  return (
    <Modal size="tiny" onClose={close} open closeIcon dimmer="blurring" closeOnDimmerClick={false}>
      <Modal.Content>
        <AlertContainer />
        <ProductCategoryProps category={category} create onCancel={close} />
      </Modal.Content>
    </Modal>
  );
}

export default ProductCategoriesCreatePage;
