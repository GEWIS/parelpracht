import { useCallback, useEffect, useRef } from 'react';
import { Dimmer, Header, Loader, Modal, Segment, Table } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Contact, ContactFunction, ContractStatus, ContractSummary, Gender } from '../clients/server.generated';
import { clearSingle, fetchSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import ResourceStatus from '../stores/resourceStatus';
import AlertContainer from '../components/alerts/AlertContainer';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import { formatContactName } from '../helpers/contact';
import { formatTranslateStatus } from '../helpers/activity';
import { getSummaryCollection } from '../stores/summaries/selectors';
import { SummaryCollections } from '../stores/summaries/summaries';
import CompanyLink from '../components/entities/company/CompanyLink';
import { useTitle } from '../components/TitleContext';
import { closeModal } from '../helpers/navigation';
import ContactProps, { PartialContact } from '../components/entities/contact/ContactProps';

interface Props {
  create?: boolean;
  onCompanyPage: boolean;
}

function ContactModal({ create, onCompanyPage }: Props) {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const storeContact = useSelector((state: RootState) => getSingle<Contact>(state, SingleEntities.Contact).data);
  const status = useSelector((state: RootState) => getSingle<Contact>(state, SingleEntities.Contact).status);
  const contractSummaries = useSelector((state: RootState) =>
    getSummaryCollection<ContractSummary>(state, SummaryCollections.Contracts),
  );

  const prevStatusRef = useRef(status);
  const prevContactRef = useRef(storeContact);

  const closeWithPopupMessage = useCallback(() => {
    // If the modal is not opened on a company page, we cannot refresh the company information
    if (params.companyId !== undefined) {
      dispatch(fetchSingle(SingleEntities.Company, parseInt(params.companyId, 10)));
    }
    if (params.companyId === undefined) {
      navigate('/contact');
    } else {
      navigate(`/company/${params.companyId}`);
    }
  }, [dispatch, navigate, params.companyId]);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.Contact));
    if (!create && params.contactId !== undefined) {
      dispatch(fetchSingle(SingleEntities.Contact, parseInt(params.contactId, 10)));
    }
  }, [create, params.contactId, dispatch]);

  useEffect(() => {
    if (status === ResourceStatus.FETCHED && prevStatusRef.current === ResourceStatus.SAVING) {
      closeWithPopupMessage();
    }

    if (status === ResourceStatus.EMPTY && prevStatusRef.current === ResourceStatus.DELETING) {
      closeWithPopupMessage();

      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Contact ${formatContactName(
            prevContactRef.current?.firstName,
            prevContactRef.current?.lastNamePreposition,
            prevContactRef.current?.lastName,
          )} successfully deleted`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }

    prevStatusRef.current = status;
    prevContactRef.current = storeContact;
  }, [status, storeContact, closeWithPopupMessage, dispatch]);

  let contact: PartialContact | undefined;

  if (create) {
    const companyId = Number(params.companyId);
    contact = {
      id: 0,
      firstName: '',
      lastNamePreposition: '',
      lastName: '',
      gender: Gender.UNKNOWN,
      email: '',
      telephone: '',
      comments: '',
      function: ContactFunction.NORMAL,
      companyId,
      contracts: [],
    };
  } else {
    contact = storeContact;
  }

  const pageTitle = create
    ? t('entities.contact.newContact')
    : contact === undefined
      ? t('entity.contact')
      : formatContactName(contact.firstName, contact.lastNamePreposition, contact.lastName);

  useEffect(() => {
    setTitle(pageTitle);
  }, [setTitle, pageTitle]);

  const close = () => {
    // If the modal is not opened on a company page, we cannot refresh the company information
    if (params.companyId !== undefined) {
      dispatch(fetchSingle(SingleEntities.Company, parseInt(params.companyId, 10)));
    }
    closeModal(navigate, params.companyId === undefined ? '/contact' : `/company/${params.companyId}`);
  };

  const getContractStatus = (id: number): ContractStatus => {
    return contractSummaries.lookup[id]?.status ?? ('...' as ContractStatus);
  };

  if (contact === undefined) {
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

  let contractOverview;

  if (create) {
    contractOverview = '';
  } else if (contact.contracts === undefined || contact.contracts.length === 0) {
    contractOverview = <p>{t('entities.product.noContract')}</p>;
  } else {
    contractOverview = (
      <Segment>
        <Header>{t('entity.contracts')}</Header>
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>{t('entities.contract.props.title')}</Table.HeaderCell>
              <Table.HeaderCell>{t('entity.company')}</Table.HeaderCell>
              <Table.HeaderCell>{t('entities.generalProps.status')}</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {contact.contracts.map((contract) => {
              return (
                <Table.Row key={contract.id}>
                  <Table.Cell>
                    <NavLink to={`/contract/${contract.id}`}>{contract.title}</NavLink>
                  </Table.Cell>
                  <Table.Cell>
                    <CompanyLink id={contract.companyId} />
                  </Table.Cell>
                  <Table.Cell>{formatTranslateStatus(getContractStatus(contract.id))}</Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table>
      </Segment>
    );
  }

  return (
    <Modal onClose={close} open closeIcon dimmer="blurring" size="tiny">
      <Segment attached="bottom">
        <AlertContainer />
        <ContactProps
          create={create}
          contact={contact}
          onCompanyPage={onCompanyPage}
          onCancel={() => {
            close();
          }}
        />
        {contractOverview}
      </Segment>
    </Modal>
  );
}

export default ContactModal;
