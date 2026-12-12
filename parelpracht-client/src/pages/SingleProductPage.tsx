import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Container, Grid, Loader, Segment, Tab, TabPane } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Product, Roles } from '../clients/server.generated';
import { RootState } from '../stores/store';
import ProductProps from '../components/entities/product/ProductProps';
import ResourceStatus from '../stores/resourceStatus';
import ProductSummary from '../components/entities/product/ProductSummary';
import { getSingle } from '../stores/single/selectors';
import { SingleEntities } from '../stores/single/single';
import { clearSingle, fetchSingle } from '../stores/single/actionCreators';
import ActivitiesList from '../components/activities/ActivitiesList';
import { GeneralActivity } from '../components/activities/GeneralActivity';
import { showTransientAlert } from '../stores/alerts/actionCreators';
import FilesList from '../components/files/FilesList';
import ContractCompactTable from '../components/entities/contract/ContractCompactTable';
import InvoiceCompactTable from '../components/entities/invoice/InvoiceCompactTable';
import ProductsContractedGraph from '../components/entities/product/ProductsContractedGraph';
import PricingTable from '../components/productpricing/PricingTable';
import AuthorizationComponent from '../components/AuthorizationComponent';
import { getLanguage } from '../localization';
import { useTitle } from '../components/TitleContext';
import CreatePricing from '../components/productpricing/CreatePricing';
import NotFound from './NotFound';

function SingleProductPage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const dispatch = useDispatch();

  const product = useSelector((state: RootState) => getSingle<Product>(state, SingleEntities.Product).data);
  const status = useSelector((state: RootState) => getSingle<Product>(state, SingleEntities.Product).status);

  const fetchProduct = useCallback((id: number) => dispatch(fetchSingle(SingleEntities.Product, id)), [dispatch]);

  const getPanes = () => {
    return [
      {
        menuItem: t('entity.contracts'),
        render: product
          ? () => (
              <TabPane>
                <ContractCompactTable product={product} />
              </TabPane>
            )
          : () => <TabPane />,
      },
      {
        menuItem: t('entity.invoices'),
        render: product
          ? () => (
              <TabPane>
                <InvoiceCompactTable product={product} />
              </TabPane>
            )
          : () => <TabPane />,
      },
      {
        menuItem: t('entity.files'),
        render: product
          ? () => (
              <TabPane>
                <FilesList
                  files={product.files}
                  entityId={product.id}
                  entity={SingleEntities.Product}
                  fetchEntity={fetchProduct}
                  status={status}
                />
              </TabPane>
            )
          : () => <TabPane />,
      },
      {
        menuItem: t('entity.activities'),
        render: product
          ? () => (
              <TabPane>
                <ActivitiesList
                  activities={product.activities as GeneralActivity[]}
                  componentId={product.id}
                  componentType={SingleEntities.Product}
                  resourceStatus={status}
                />
              </TabPane>
            )
          : () => <TabPane />,
      },
      {
        menuItem: t('entity.insights'),
        render: product ? () => <ProductsContractedGraph product={product} /> : () => <TabPane />,
      },
      {
        menuItem: t('entities.product.props.customPrice'),
        render: product
          ? () => (
              <TabPane>
                {!product.pricing ? (
                  <>
                    <h3>{t('entities.product.insights.header')}</h3>
                    <AuthorizationComponent roles={[Roles.ADMIN]} notFound={false}>
                      <CreatePricing productId={product.id} />
                    </AuthorizationComponent>
                  </>
                ) : (
                  <PricingTable pricing={product.pricing} productId={product.id} />
                )}
              </TabPane>
            )
          : () => <TabPane />,
      },
    ];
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
    dispatch(clearSingle(SingleEntities.Product));
    if (params.productId) {
      dispatch(fetchSingle(SingleEntities.Product, Number.parseInt(params.productId, 10)));
    }
  }, [params.productId, dispatch]);

  const useDutch = getLanguage() === 'nl-NL';

  useEffect(() => {
    if (product === undefined) {
      setTitle(t('entity.product'));
    } else if (useDutch) {
      setTitle(product.nameDutch);
    } else {
      setTitle(product.nameEnglish);
    }
  }, [product, useDutch, setTitle, t]);

  const prevStatusRef = useRef(status);
  const prevProductRef = useRef(product);

  useEffect(() => {
    if (status === ResourceStatus.EMPTY && prevStatusRef.current === ResourceStatus.DELETING) {
      navigate('/product');
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Product ${prevProductRef.current?.nameEnglish} successfully deleted`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    } else if (prevStatusRef.current === ResourceStatus.SAVING && status === ResourceStatus.FETCHED) {
      dispatch(
        showTransientAlert({
          title: 'Success',
          message: `Properties of ${product?.nameEnglish} successfully updated.`,
          type: 'success',
          displayTimeInMs: 3000,
        }),
      );
    }
    prevStatusRef.current = status;
    prevProductRef.current = product;
  }, [status, product, navigate, dispatch]);

  if (status === ResourceStatus.NOTFOUND) {
    return <NotFound />;
  }

  if (product === undefined) {
    return (
      <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN]} notFound>
        <Container style={{ paddingTop: '1em' }}>
          <Loader content="Loading" active />
        </Container>
      </AuthorizationComponent>
    );
  }

  return (
    <AuthorizationComponent roles={[Roles.GENERAL, Roles.ADMIN]} notFound>
      <Segment style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)' }} vertical basic>
        <Container>
          <Breadcrumb
            icon="right angle"
            sections={[
              { key: 'Products', content: <NavLink to="/product">{t('entity.products')}</NavLink> },
              { key: 'Product', content: useDutch ? product.nameDutch : product.nameEnglish, active: true },
            ]}
          />
        </Container>
      </Segment>
      <Container style={{ marginTop: '1.25em' }}>
        <ProductSummary product={product} />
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
              <ProductProps product={product} canEdit={[Roles.ADMIN]} canDelete={[Roles.ADMIN]} />
            </Segment>
          </Grid.Column>
        </Grid>
      </Container>
    </AuthorizationComponent>
  );
}

export default SingleProductPage;
