import { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Container, Grid, Loader, Segment, Tab, TabPane } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Invoice, Roles } from '../clients/server.generated';
import { RootState } from '../stores/store';
import ResourceStatus from '../stores/resourceStatus';
import InvoiceSummary from '../components/entities/invoice/InvoiceSummary';
import InvoiceProps from '../components/entities/invoice/InvoiceProps';
import { clearSingle, fetchSingle } from '../stores/single/actionCreators';
import { SingleEntities } from '../stores/single/single';
import { getSingle } from '../stores/single/selectors';
import ActivitiesList from '../components/activities/ActivitiesList';
import { GeneralActivity } from '../components/activities/GeneralActivity';
import InvoiceProgress from '../components/activities/InvoiceProgress';
import InvoiceProductList from '../components/entities/invoice/InvoiceProductList';
import FilesList from '../components/files/FilesList';
import GenerateInvoiceModal from '../components/files/GenerateInvoiceModal';
import AuthorizationComponent from '../components/AuthorizationComponent';
import { authedUserHasRole } from '../stores/auth/selectors';
import { useTitle } from '../components/TitleContext';
import NotFound from './NotFound';

function SingleInvoicePage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const invoice = useSelector((state: RootState) => getSingle<Invoice>(state, SingleEntities.Invoice).data);
  const status = useSelector((state: RootState) => getSingle<Invoice>(state, SingleEntities.Invoice).status);
  const canViewFilesAndActivities = useSelector(
    (state: RootState) =>
      authedUserHasRole(state, Roles.GENERAL) ||
      authedUserHasRole(state, Roles.ADMIN) ||
      authedUserHasRole(state, Roles.AUDIT) ||
      authedUserHasRole(state, Roles.FINANCIAL),
  );

  const fetchInvoice = useCallback((id: number) => dispatch(fetchSingle(SingleEntities.Invoice, id)), [dispatch]);

  const getPanes = () => {
    const panes = [
      {
        menuItem: t('entity.products'),
        render: invoice
          ? () => (
              <TabPane>
                <InvoiceProductList invoice={invoice} fetchInvoice={fetchInvoice} />
              </TabPane>
            )
          : () => <TabPane />,
      },
    ];

    if (canViewFilesAndActivities) {
      panes.push({
        menuItem: t('entity.files'),
        render: invoice
          ? () => (
              <TabPane>
                <FilesList
                  files={invoice.files}
                  entityId={invoice.id}
                  entity={SingleEntities.Invoice}
                  fetchEntity={fetchInvoice}
                  generateModal={<GenerateInvoiceModal invoice={invoice} fetchInvoice={fetchInvoice} />}
                  status={status}
                />
              </TabPane>
            )
          : () => <TabPane />,
      });
      panes.push({
        menuItem: t('entity.activities'),
        render: invoice
          ? () => (
              <TabPane>
                <ActivitiesList
                  activities={invoice.activities as GeneralActivity[]}
                  componentId={invoice.id}
                  componentType={SingleEntities.Invoice}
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
    dispatch(clearSingle(SingleEntities.Invoice));
    if (params.invoiceId) {
      dispatch(fetchSingle(SingleEntities.Invoice, Number.parseInt(params.invoiceId, 10)));
    }
  }, [params.invoiceId, dispatch]);

  useEffect(() => {
    setTitle(invoice === undefined ? t('entity.invoice') : `F${invoice.id} ${invoice.title}`);
  }, [invoice, setTitle, t]);

  if (status === ResourceStatus.NOTFOUND) {
    return <NotFound />;
  }

  if (invoice === undefined) {
    return (
      <Container style={{ paddingTop: '1em' }}>
        <Loader content="Loading" active />
      </Container>
    );
  }

  return (
    <AuthorizationComponent roles={[Roles.GENERAL, Roles.FINANCIAL, Roles.AUDIT, Roles.ADMIN]} notFound>
      <Segment style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)' }} vertical basic>
        <Container>
          <Breadcrumb
            icon="right angle"
            sections={[
              { key: 'Invoices', content: <NavLink to="/invoice">{t('entity.invoices')}</NavLink> },
              { key: 'Invoice', content: `F${invoice.id} ${invoice.title}`, active: true },
            ]}
          />
        </Container>
      </Segment>
      <Container style={{ marginTop: '1.25em' }}>
        <InvoiceSummary />
        <Grid rows={2} stackable>
          <Grid.Row centered columns={1} style={{ paddingLeft: '1em', paddingRight: '1em' }}>
            <InvoiceProgress invoice={invoice} resourceStatus={status} />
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
                <InvoiceProps invoice={invoice} />
              </Segment>
            </Grid.Column>
          </Grid.Row>
        </Grid>
      </Container>
    </AuthorizationComponent>
  );
}

export default SingleInvoicePage;
