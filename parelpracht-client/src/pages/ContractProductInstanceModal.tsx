import { useEffect } from 'react';
import { Dimmer, Loader, Modal, Segment } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Contract, ProductInstance, ProductInstanceParams, ProductInstanceStatus } from '../clients/server.generated';
import { fetchSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import ProductInstanceProps from '../components/entities/product/ProductInstanceProps';
import AlertContainer from '../components/alerts/AlertContainer';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import ProductInstanceProgress from '../components/activities/ProductInstanceProgress';
import { GeneralActivity } from '../components/activities/GeneralActivity';
import ActivitiesList from '../components/activities/ActivitiesList';
import {
  createInstanceSingle,
  deleteInstanceSingle,
  saveInstanceSingle,
} from '../stores/productinstance/actionCreator';
import { getProductName } from '../stores/product/selectors';
import { useTitle } from '../components/TitleContext';
import { closeModal } from '../helpers/navigation';

interface Props {
  create?: boolean;
}

function ContractProductInstanceModal({ create }: Props) {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const contract = useSelector((state: RootState) => getSingle<Contract>(state, SingleEntities.Contract).data);
  const status = useSelector((state: RootState) => getSingle<Contract>(state, SingleEntities.Contract).status);
  const storeProductInstance = !create
    ? contract?.products.find((p) => p.id === parseInt(params.productInstanceId || '', 10))
    : undefined;
  const productName = useSelector((state: RootState) =>
    storeProductInstance !== undefined ? getProductName(state, storeProductInstance.productId) : '',
  );

  useEffect(() => {
    if (!storeProductInstance) {
      setTitle(t('pages.contract.products.addProduct'));
    } else {
      setTitle(productName);
    }
  }, [setTitle, storeProductInstance, productName, t]);

  const close = () => {
    if (!params.contractId) return;
    dispatch(fetchSingle(SingleEntities.Contract, parseInt(params.contractId, 10)));
    closeModal(navigate, `/contract/${params.contractId}`);
  };

  const saveProductInstance = (productInstance: ProductInstanceParams) => {
    if (!params.contractId || !params.productInstanceId) return;
    dispatch(
      saveInstanceSingle(parseInt(params.contractId, 10), parseInt(params.productInstanceId, 10), productInstance),
    );
    close();
  };

  const createProductInstance = (productInstance: ProductInstanceParams) => {
    if (!params.contractId) return;
    dispatch(createInstanceSingle(parseInt(params.contractId, 10), productInstance));
    close();
  };

  const removeProductInstance = () => {
    if (!params.contractId || !params.productInstanceId) return;
    dispatch(deleteInstanceSingle(parseInt(params.contractId, 10), parseInt(params.productInstanceId, 10)));
    close();
  };

  let productInstance: ProductInstance | undefined;
  if (create && params.contractId) {
    productInstance = {
      id: -1,
      contractId: parseInt(params.contractId, 10),
      productId: -1,
      basePrice: 0,
      discount: 0,
      details: '',
      status: ProductInstanceStatus.NOTDELIVERED,
    } as unknown as ProductInstance;
  } else if (params.contractId) {
    productInstance = storeProductInstance;
  }

  if (productInstance === undefined) {
    return (
      <Modal onClose={close} closeIcon open dimmer="blurring" size="tiny">
        <Segment placeholder attached="bottom">
          <AlertContainer />
          <Dimmer active inverted>
            <Loader />
          </Dimmer>
        </Segment>
      </Modal>
    );
  }

  let activities;
  if (!create) {
    activities = [
      <ProductInstanceProgress key={productInstance.id} productInstance={productInstance} resourceStatus={status} />,
      <Segment style={{ margin: '2em 1em 1em' }} key="seg-2">
        <ActivitiesList
          activities={productInstance.activities as GeneralActivity[]}
          componentId={productInstance.id}
          componentType={SingleEntities.ProductInstance}
          resourceStatus={status}
          parentId={productInstance.contractId}
        />
      </Segment>,
    ];
  }

  return (
    <Modal onClose={close} open closeIcon dimmer="blurring" size="small">
      <div style={{ margin: '1em' }}>
        <AlertContainer />
        <ProductInstanceProps
          productInstance={productInstance}
          contract={contract!}
          status={status}
          create={create}
          onCancel={close}
          saveProductInstance={saveProductInstance}
          createProductInstance={createProductInstance}
          removeProductInstance={removeProductInstance}
        />
      </div>
      {activities}
    </Modal>
  );
}

export default ContractProductInstanceModal;
