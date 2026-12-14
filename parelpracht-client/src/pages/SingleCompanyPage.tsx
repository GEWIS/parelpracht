import { Component } from 'react';
import { NavLink } from 'react-router-dom';
import { Breadcrumb, Container, Grid, Loader, Segment, Tab, TabPane } from 'semantic-ui-react';
import { Dispatch } from 'redux';
import { connect } from 'react-redux';
import { WithTranslation, withTranslation } from 'react-i18next';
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
import { TransientAlert } from '../stores/alerts/actions';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import InvoiceList from '../components/entities/invoice/InvoiceList';
import CompanyContactLog from '../components/entities/company/CompanyContactLog';
import CompanyContractedProductsChart from '../components/entities/company/CompanyContractedProductsChart';
import FilesList from '../components/files/FilesList';
import { authedUserHasRole } from '../stores/auth/selectors';
import AuthorizationComponent from '../components/AuthorizationComponent';
import { TitleContext } from '../components/TitleContext';
import { WithRouter, withRouter } from '../WithRouter';
import NotFound from './NotFound';

interface Props extends WithTranslation, WithRouter {
  company: Company | undefined;
  status: ResourceStatus;

  fetchCompany: (id: number) => void;
  clearCompany: () => void;
  showTransientAlert: (alert: TransientAlert) => void;
  hasRole: (role: Roles) => boolean;
}

interface State {
  paneIndex: number;
}

class SingleCompanyPage extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    const { location, navigate } = this.props.router;

    const panes = this.getPanes();
    let { hash } = location;
    // If there is no hash, do not take the first (#) character
    if (hash.length > 0) {
      hash = hash.substr(1);
    }
    // Find the corresponding tab that has been selected
    let index = panes.findIndex((p) => p.menuItem.toLowerCase() === hash.toLowerCase());
    // If no parameter is given, or a parameter is given that does not exist,
    // select the first one by default
    if (index < 0) {
      index = 0;
      navigate(`#${panes[0].menuItem.toLowerCase()}`, { replace: true });
    }

    this.state = {
      paneIndex: index,
    };
  }

  componentDidMount() {
    const { params } = this.props.router;

    this.props.clearCompany();
    this.props.fetchCompany(Number(params.companyId));
  }

  componentDidUpdate(prevProps: Readonly<Props>) {
    const { company, status, t } = this.props;
    const { navigate } = this.props.router;

    if (company === undefined) {
      document.title = t('entity.company');
    } else {
      document.title = company.name;
    }

    if (status === ResourceStatus.EMPTY && prevProps.status === ResourceStatus.DELETING) {
      navigate('/company');
      this.props.showTransientAlert({
        title: 'Success',
        message: `Company ${prevProps.company?.name} successfully deleted`,
        type: 'success',
        displayTimeInMs: 3000,
      });
    }
    if (status === ResourceStatus.FETCHED && prevProps.status === ResourceStatus.SAVING) {
      this.props.showTransientAlert({
        title: 'Success',
        message: `Properties of ${this.props.company?.name} successfully updated.`,
        type: 'success',
        displayTimeInMs: 3000,
      });
    }
  }

  getPanes = () => {
    const { company, fetchCompany, status, hasRole, t } = this.props;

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

    if (hasRole(Roles.ADMIN) || hasRole(Roles.GENERAL) || hasRole(Roles.AUDIT)) {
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

      panes.push({
        menuItem: t('entity.contactLog'),
        render: company
          ? () => (
              <TabPane>
                <CompanyContactLog company={company} />
              </TabPane>
            )
          : () => <TabPane />,
      });
    }

    if (hasRole(Roles.ADMIN) || hasRole(Roles.GENERAL)) {
      panes.push({
        menuItem: t('entity.insights'),
        render: company
          ? () => (
              // <TabPane> is set in this tab, because it needs to fetch data and
              /// therefore needs to show a loading animation
              <CompanyContractedProductsChart company={company} />
            )
          : () => <TabPane />,
      });
    }

    return panes;
  };

  public render() {
    const { company, status, t } = this.props;
    const { paneIndex } = this.state;
    const { navigate } = this.props.router;

    if (status === ResourceStatus.NOTFOUND) {
      return <NotFound />;
    }

    if (company === undefined) {
      document.title = t('entity.company');
      return (
        <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN, Roles.AUDIT, Roles.FINANCIAL]} notFound>
          <Container style={{ paddingTop: '1em' }}>
            <Loader content="Loading" active />
          </Container>
        </AuthorizationComponent>
      );
    }

    const panes = this.getPanes();
    document.title = company.name;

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
                  this.setState({ paneIndex: data.activeIndex! as number });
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
}

const mapStateToProps = (state: RootState) => {
  return {
    company: getSingle<Company>(state, SingleEntities.Company).data,
    status: getSingle<Company>(state, SingleEntities.Company).status,
    hasRole: (role: Roles): boolean => authedUserHasRole(state, role),
  };
};

const mapDispatchToProps = (dispatch: Dispatch) => ({
  fetchCompany: (id: number) => dispatch(fetchSingle(SingleEntities.Company, id)),
  clearCompany: () => dispatch(clearSingle(SingleEntities.Company)),
  showTransientAlert: (alert: TransientAlert) => dispatch(showTransientAlert(alert)),
});

SingleCompanyPage.contextType = TitleContext;

export default withTranslation()(withRouter(connect(mapStateToProps, mapDispatchToProps)(SingleCompanyPage)));
