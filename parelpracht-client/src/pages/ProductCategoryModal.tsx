import { useEffect, useRef } from 'react';
import { Dimmer, Header, Loader, Modal, Segment } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { ProductCategory } from '../clients/server.generated';
import { clearSingle, fetchSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import ResourceStatus from '../stores/resourceStatus';
import AlertContainer from '../components/alerts/AlertContainer';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import ProductCategoryProps from '../components/entities/productcategories/ProductCategoryProps';
import { useTitle } from '../components/TitleContext';
import { closeModal } from '../helpers/navigation';

interface Props {
  create?: boolean;
}

function ProductCategoryModal({ create }: Props) {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const storeCategory = useSelector(
    (state: RootState) => getSingle<ProductCategory>(state, SingleEntities.ProductCategory).data,
  );
  const status = useSelector(
    (state: RootState) => getSingle<ProductCategory>(state, SingleEntities.ProductCategory).status,
  );

  const prevStatusRef = useRef(status);
  const prevCategoryRef = useRef(storeCategory);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.ProductCategory));
    if (!create && params.categoryId !== undefined) {
      dispatch(fetchSingle(SingleEntities.ProductCategory, parseInt(params.categoryId, 10)));
    }
  }, [create, params.categoryId, dispatch]);

  useEffect(() => {
    if (create) {
      setTitle(t('entities.category.newCategory'));
    } else if (storeCategory === undefined) {
      setTitle(t('entity.category'));
    } else {
      setTitle(storeCategory.name);
    }
  }, [create, storeCategory, setTitle, t]);

  useEffect(() => {
    if (status === ResourceStatus.FETCHED && prevStatusRef.current === ResourceStatus.SAVING) {
      navigate('/category');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Category ${storeCategory?.name} successfully saved`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }

    if (status === ResourceStatus.EMPTY && prevStatusRef.current === ResourceStatus.DELETING) {
      navigate('/category');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Category ${prevCategoryRef.current?.name} successfully deleted`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }

    prevStatusRef.current = status;
    prevCategoryRef.current = storeCategory;
  }, [status, storeCategory, navigate, dispatch]);

  const close = () => {
    closeModal(navigate, '/category');
  };

  let category: ProductCategory | undefined;
  if (create) {
    category = {
      id: 0,
      name: '',
    } as ProductCategory;
  } else {
    category = storeCategory;
  }

  if (category === undefined) {
    return (
      <Modal onClose={close} closeIcon open dimmer="blurring" size="tiny" closeOnDimmerClick>
        <Modal.Content>
          <AlertContainer />
          <Dimmer active inverted>
            <Loader />
          </Dimmer>
        </Modal.Content>
      </Modal>
    );
  }

  return (
    <Modal onClose={close} open closeIcon dimmer="blurring" size="tiny">
      <Modal.Content attached="bottom">
        <AlertContainer />
        <ProductCategoryProps category={category} create={create} onCancel={() => {}} />
        {category.products === undefined || category.products.length === 0 ? (
          <p>{t('entities.category.noProduct')}</p>
        ) : (
          <Segment>
            <Header>{t('entity.products')}:</Header>
            <ul>
              {category.products.map((product) => {
                return (
                  <li key={product.id}>
                    <NavLink to={`/product/${product.id}`}>{product.nameEnglish}</NavLink>
                  </li>
                );
              })}
            </ul>
          </Segment>
        )}
      </Modal.Content>
    </Modal>
  );
}

export default ProductCategoryModal;
