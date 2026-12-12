import { useCallback, useEffect, useRef } from 'react';
import { Modal } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Contract } from '../clients/server.generated';
import { fetchSingle, clearSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import ContractProps from '../components/entities/contract/ContractProps';
import ResourceStatus from '../stores/resourceStatus';
import AlertContainer from '../components/alerts/AlertContainer';
import { SingleEntities } from '../stores/single/single';
import { getSingle } from '../stores/single/selectors';
import { useTitle } from '../components/TitleContext';
import { closeModal } from '../helpers/navigation';

function ContractModal() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const status = useSelector((state: RootState) => getSingle<Contract>(state, SingleEntities.Contract).status);
  const prevStatusRef = useRef(status);

  const close = useCallback(() => {
    let parentPath = '/contract';
    // If the modal is not opened on a company page, we cannot refresh the company information
    if (params.companyId !== undefined) {
      dispatch(fetchSingle(SingleEntities.Company, parseInt(params.companyId, 10)));
      parentPath = `/company/${params.companyId}`;
    } else if (params.productId !== undefined) {
      parentPath = `/product/${params.productId}`;
    }
    closeModal(navigate, parentPath);
  }, [dispatch, navigate, params.companyId, params.productId]);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.Contract));
  }, [dispatch]);

  useEffect(() => {
    setTitle(t('pages.contract.newContract'));
  }, [setTitle, t]);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      close();
    }
    prevStatusRef.current = status;
  }, [status, close]);

  let compId = -1;
  let companyPredefined = false;
  if (params.companyId) {
    compId = parseInt(params.companyId, 10);
    companyPredefined = true;
  }
  const contract: Contract = {
    id: -1,
    companyId: compId,
    contactId: -1,
    comments: '',
    title: '',
  } as Contract;

  return (
    <Modal onClose={close} closeIcon open dimmer="blurring" closeOnDimmerClick={false}>
      <Modal.Content>
        <AlertContainer />
        <ContractProps contract={contract} create companyPredefined={companyPredefined} onCancel={close} />
      </Modal.Content>
    </Modal>
  );
}

export default ContractModal;
