import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Container, Grid, Loader, Segment, Tab, TabPane } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Contract, Roles } from '../clients/server.generated';
import { clearSingle, fetchSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import ContractProps from '../components/entities/contract/ContractProps';
import ResourceStatus from '../stores/resourceStatus';
import ContractSummary from '../components/entities/contract/ContractSummary';
import ContractProductList from '../components/entities/contract/ContractProductList';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import ActivitiesList from '../components/activities/ActivitiesList';
import { GeneralActivity } from '../components/activities/GeneralActivity';
import ContractProgress from '../components/activities/ContractProgress';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import FilesList from '../components/files/FilesList';
import GenerateContractModal from '../components/files/GenerateContractModal';
import { authedUserHasRole } from '../stores/auth/selectors';
import { useTitle } from '../components/TitleContext';
import NotFound from './NotFound';

function SingleContractPage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const contract = useSelector((state: RootState) => getSingle<Contract>(state, SingleEntities.Contract).data);
  const status = useSelector((state: RootState) => getSingle<Contract>(state, SingleEntities.Contract).status);
  const canViewFilesAndActivities = useSelector(
    (state: RootState) =>
      authedUserHasRole(state, Roles.ADMIN) ||
      authedUserHasRole(state, Roles.GENERAL) ||
      authedUserHasRole(state, Roles.AUDIT),
  );

  const fetchContract = useCallback((id: number) => dispatch(fetchSingle(SingleEntities.Contract, id)), [dispatch]);

  const getPanes = () => {
    const panes = [
      {
        menuItem: t('entity.productinstances'),
        render: contract
          ? () => (
              <TabPane>
                <ContractProductList contract={contract} />
              </TabPane>
            )
          : () => <TabPane />,
      },
    ];

    if (canViewFilesAndActivities) {
      panes.push({
        menuItem: t('entity.files'),
        render: contract
          ? () => (
              <TabPane>
                <FilesList
                  files={contract.files}
                  entityId={contract.id}
                  entity={SingleEntities.Contract}
                  fetchEntity={fetchContract}
                  generateModal={<GenerateContractModal contract={contract} fetchContract={fetchContract} />}
                  status={status}
                />
              </TabPane>
            )
          : () => <TabPane />,
      });

      panes.push({
        menuItem: t('entity.activities'),
        render: contract
          ? () => (
              <TabPane>
                <ActivitiesList
                  activities={contract.activities as GeneralActivity[]}
                  componentId={contract.id}
                  componentType={SingleEntities.Contract}
                  resourceStatus={status}
                />
              </TabPane>
            )
          : () => <TabPane />,
      });
    }

    return panes;
  };

  const panes = getPanes();

  const [paneIndex, setPaneIndex] = useState<number>(() => {
    let { hash } = location;
    if (hash.length > 0) {
      hash = hash.substring(1);
    }
    const index = panes.findIndex((p) => p.menuItem.toLowerCase() === hash.toLowerCase());
    return index < 0 ? 0 : index;
  });

  useEffect(() => {
    let { hash } = location;
    if (hash.length > 0) {
      hash = hash.substring(1);
    }
    const index = panes.findIndex((p) => p.menuItem.toLowerCase() === hash.toLowerCase());
    if (index < 0) {
      navigate(`#${panes[0].menuItem.toLowerCase()}`, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    dispatch(clearSingle(SingleEntities.Contract));
    if (params.contractId) {
      dispatch(fetchSingle(SingleEntities.Contract, Number.parseInt(params.contractId, 10)));
    }
  }, [params.contractId, dispatch]);

  useEffect(() => {
    setTitle(contract === undefined ? t('entity.contract') : `C${contract.id} ${contract.title}`);
  }, [contract, setTitle, t]);

  const prevStatusRef = useRef(status);
  const prevContractRef = useRef(contract);

  useEffect(() => {
    if (status === ResourceStatus.EMPTY && prevStatusRef.current === ResourceStatus.DELETING) {
      navigate('/contract');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Contract ${prevContractRef.current?.title} successfully deleted`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
    prevContractRef.current = contract;
  }, [status, contract, navigate, dispatch]);

  if (status === ResourceStatus.NOTFOUND) {
    return <NotFound />;
  }

  if (contract === undefined) {
    return (
      <Container style={{ paddingTop: '1em' }}>
        <Loader content="Loading" active />
      </Container>
    );
  }

  return (
    <>
      <Segment style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)' }} vertical basic>
        <Container>
          <Breadcrumb
            icon="right angle"
            sections={[
              { key: 'Contracts', content: <NavLink to="/contract">{t('entity.contracts')}</NavLink> },
              { key: 'Contract', content: `C${contract.id} ${contract.title}`, active: true },
            ]}
          />
        </Container>
      </Segment>
      <Container style={{ marginTop: '1.25em' }}>
        <ContractSummary />
        <Grid rows={2} stackable>
          <Grid.Row centered columns={1} style={{ paddingLeft: '1em', paddingRight: '1em' }}>
            <ContractProgress contract={contract} resourceStatus={status} />
          </Grid.Row>
          <Grid.Row columns={2}>
            <Grid.Column width={10}>
              <Tab
                panes={panes}
                menu={{ pointing: true, inverted: true }}
                onTabChange={(_, data) => {
                  setPaneIndex(data.activeIndex! as number);
                  navigate(`#${(data.panes![data.activeIndex! as number].menuItem as string).toLowerCase()}`, {
                    replace: true,
                  });
                }}
                activeIndex={paneIndex}
              />
            </Grid.Column>
            <Grid.Column width={6}>
              <Segment secondary style={{ backgroundColor: 'rgba(243, 244, 245, 0.98)' }}>
                <ContractProps contract={contract} />
              </Segment>
            </Grid.Column>
          </Grid.Row>
        </Grid>
      </Container>
    </>
  );
}

export default SingleContractPage;
