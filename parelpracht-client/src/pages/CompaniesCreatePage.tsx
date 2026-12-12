import { useEffect, useRef } from 'react';
import { Modal } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Company, CompanyStatus, Roles } from '../clients/server.generated';
import { clearSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import CompanyProps from '../components/entities/company/CompanyProps';
import ResourceStatus from '../stores/resourceStatus';
import AlertContainer from '../components/alerts/AlertContainer';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import { useTitle } from '../components/TitleContext';
import { closeModal } from '../helpers/navigation';

function CompaniesCreatePage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const status = useSelector((state: RootState) => getSingle<Company>(state, SingleEntities.Company).status);
  const prevStatusRef = useRef(status);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.Company));
  }, [dispatch]);

  useEffect(() => {
    setTitle(t('entities.company.newCompany'));
  }, [setTitle, t]);

  useEffect(() => {
    if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      navigate('/company');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: 'Company successfully created',
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
  }, [status, navigate, dispatch]);

  const close = () => {
    closeModal(navigate, '/company');
  };

  // TODO: Fix partial type in server so we do not need to override here
  const company = {
    id: 0,
    name: '',
    description: '',
    email: '',
    vatNumber: '',
    phoneNumber: '',
    status: CompanyStatus.ACTIVE,
    comments: '',
    addressStreet: '',
    addressCity: '',
    addressPostalCode: '',
    addressCountry: '',
  } as unknown as Company;

  return (
    <Modal onClose={close} open closeIcon dimmer="blurring" closeOnDimmerClick={false}>
      <Modal.Content>
        <AlertContainer />
        <Modal.Description>
          <CompanyProps
            company={company}
            create
            onCancel={close}
            canEdit={[Roles.ADMIN, Roles.GENERAL]}
            canDelete={[Roles.ADMIN]}
          />
        </Modal.Description>
      </Modal.Content>
    </Modal>
  );
}

export default CompaniesCreatePage;
