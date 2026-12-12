import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Container, Grid, Loader, Segment, Tab, TabPane } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Company, Roles } from '../clients/server.generated';
import { clearSingle, fetchSingle } from '../stores/single/actionCreators';
import { RootState } from '../stores/store';
import CompanyProps from '../components/entities/company/CompanyProps';
import ResourceStatus from '../stores/resourceStatus';
import CompanySummary from '../components/entities/company/CompanySummary';
import CompanyContactList from '../components/entities/company/CompanyContactList';
import ContractList from '../components/entities/contract/ContractList';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import ActivitiesList from '../components/activities/ActivitiesList';
import { GeneralActivity } from '../components/activities/GeneralActivity';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import InvoiceList from '../components/entities/invoice/InvoiceList';
import CompanyContractedProductsChart from '../components/entities/company/CompanyContractedProductsChart';
import FilesList from '../components/files/FilesList';
import { authedUserHasRole } from '../stores/auth/selectors';
import AuthorizationComponent from '../components/AuthorizationComponent';
import { useTitle } from '../components/TitleContext';
import NotFound from './NotFound';

function SingleCompanyPage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const company = useSelector((state: RootState) => getSingle<Company>(state, SingleEntities.Company).data);
  const status = useSelector((state: RootState) => getSingle<Company>(state, SingleEntities.Company).status);
  const canViewFilesAndActivities = useSelector(
    (state: RootState) =>
      authedUserHasRole(state, Roles.ADMIN) ||
      authedUserHasRole(state, Roles.GENERAL) ||
      authedUserHasRole(state, Roles.AUDIT),
  );
  const canViewInsights = useSelector(
    (state: RootState) => authedUserHasRole(state, Roles.ADMIN) || authedUserHasRole(state, Roles.GENERAL),
  );

  const fetchCompany = useCallback((id: number) => dispatch(fetchSingle(SingleEntities.Company, id)), [dispatch]);

  const getPanes = () => {
    const panes = [
      {
        menuItem: t('entity.contacts'),
        render: () => (
          <TabPane>
            <CompanyContactList />
          </TabPane>
        ),
      },
      {
        menuItem: t('entity.contracts'),
        render: () => (
          <TabPane>
            <ContractList />
          </TabPane>
        ),
      },
      {
        menuItem: t('entity.invoices'),
        render: () => (
          <TabPane>
            <InvoiceList />
          </TabPane>
        ),
      },
    ];

    if (canViewFilesAndActivities) {
      panes.push({
        menuItem: t('entity.files'),
        render: company
          ? () => (
              <TabPane>
                <FilesList
                  files={company.files}
                  entityId={company.id}
                  entity={SingleEntities.Company}
                  fetchEntity={fetchCompany}
                  status={status}
                />
              </TabPane>
            )
          : () => <TabPane />,
      });

      panes.push({
        menuItem: t('entity.activities'),
        render: company
          ? () => (
              <TabPane>
                <ActivitiesList
                  activities={company.activities as GeneralActivity[]}
                  componentId={company.id}
                  componentType={SingleEntities.Company}
                  resourceStatus={status}
                />
              </TabPane>
            )
          : () => <TabPane />,
      });
    }

    if (canViewInsights) {
      panes.push({
        menuItem: t('entity.insights'),
        render: company
          ? () => (
              // <TabPane> is set in this tab, because it needs to fetch data and
              // therefore needs to show a loading animation
              <CompanyContractedProductsChart company={company} />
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
    dispatch(clearSingle(SingleEntities.Company));
    dispatch(fetchSingle(SingleEntities.Company, Number(params.companyId)));
  }, [params.companyId, dispatch]);

  useEffect(() => {
    setTitle(company === undefined ? t('entity.company') : company.name);
  }, [company, setTitle, t]);

  const prevStatusRef = useRef(status);
  const prevCompanyRef = useRef(company);

  useEffect(() => {
    if (status === ResourceStatus.EMPTY && prevStatusRef.current === ResourceStatus.DELETING) {
      navigate('/company');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Company ${prevCompanyRef.current?.name} successfully deleted`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    if (status === ResourceStatus.FETCHED && prevStatusRef.current === ResourceStatus.SAVING) {
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Properties of ${company?.name} successfully updated.`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
    prevCompanyRef.current = company;
  }, [status, company, navigate, dispatch]);

  if (status === ResourceStatus.NOTFOUND) {
    return <NotFound />;
  }

  if (company === undefined) {
    return (
      <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN, Roles.AUDIT, Roles.FINANCIAL]} notFound>
        <Container style={{ paddingTop: '1em' }}>
          <Loader content="Loading" active />
        </Container>
      </AuthorizationComponent>
    );
  }

  return (
    <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN, Roles.AUDIT, Roles.FINANCIAL]} notFound>
      <Segment style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)' }} vertical basic>
        <Container>
          <Breadcrumb
            icon="right angle"
            sections={[
              { key: 'Companies', content: <NavLink to="/company">{t('entity.companies')}</NavLink> },
              { key: 'Company', content: company.name, active: true },
            ]}
          />
        </Container>
      </Segment>
      <Container style={{ marginTop: '1.25em' }}>
        <CompanySummary />
        <Grid columns={2} stackable>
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
              <CompanyProps company={company} canEdit={[Roles.ADMIN, Roles.GENERAL]} canDelete={[Roles.ADMIN]} />
            </Segment>
          </Grid.Column>
        </Grid>
      </Container>
    </AuthorizationComponent>
  );
}

export default SingleCompanyPage;
