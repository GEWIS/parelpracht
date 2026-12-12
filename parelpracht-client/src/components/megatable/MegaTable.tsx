import { useEffect } from 'react';
import { Dimmer, Loader, Segment, Table } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RootState } from '../../stores/store';
import { countFetched, countTotal, getTable } from '../../stores/tables/selectors';
import { Tables } from '../../stores/tables/tables';
import {
  changeSortTable,
  fetchTable,
  nextPageTable,
  prevPageTable,
  searchTable,
  setFilterTable,
  setSortTable,
  setTakeTable,
} from '../../stores/tables/actionCreators';
import TablePagination from '../TablePagination';
import CompanyFilter from '../tablefilters/CompanyFilter';
import ProductFilter from '../tablefilters/ProductFilter';
import ProductInstanceStatusFilter from '../tablefilters/ProductInstanceStatusFilter';
import ProductInstanceInvoicedFilter from '../tablefilters/ProductInstanceInvoicedFilter';
import ResourceStatus from '../../stores/resourceStatus';
import { ContractStatus, ETCompany, ProductInstanceStatus } from '../../clients/server.generated';
import { formatPriceFull } from '../../helpers/monetary';
import ContractStatusFilter from '../tablefilters/ContractStatusFilter';
import MegaTableRow from './MegaTableRow';

function MegaTable() {
  const { t } = useTranslation();
  const location = useLocation();
  const dispatch = useDispatch();

  const total = useSelector((state: RootState) => countTotal(state, Tables.ETCompanies));
  const fetched = useSelector((state: RootState) => countFetched(state, Tables.ETCompanies));
  const contractTable = useSelector((state: RootState) => getTable<ETCompany>(state, Tables.ETCompanies));

  const {
    status,
    skip,
    take,
    data: companies,
    sortColumn: column,
    sortDirection,
    extra: { nrOfProducts, sumProducts },
  } = contractTable;
  const direction: 'ascending' | 'descending' = sortDirection === 'ASC' ? 'ascending' : 'descending';

  useEffect(() => {
    let { hash } = location;
    // If there is no hash, do not take the first (#) character
    if (hash.length > 0) {
      hash = hash.substring(1);
    }

    const [preFilters, yearParam] = hash.split('&');
    const year = yearParam !== undefined && yearParam !== '' ? parseInt(yearParam, 10) : undefined;

    const setTableFilter = (filter: {
      column: 'status' | 'status2' | 'invoiced' | 'categoryId' | 'confirmedDate' | 'invoiceDate';
      values: (ContractStatus | ProductInstanceStatus | number | undefined)[];
    }) => {
      dispatch(setFilterTable(Tables.ETCompanies, filter));
    };

    dispatch(searchTable(Tables.ETCompanies, ''));
    dispatch(setSortTable(Tables.ETCompanies, 'companyName', 'ASC'));
    dispatch(fetchTable(Tables.ETCompanies));
    setTableFilter({ column: 'status', values: [] });
    setTableFilter({ column: 'status2', values: [] });
    setTableFilter({ column: 'invoiced', values: [] });
    setTableFilter({ column: 'categoryId', values: [] });
    setTableFilter({ column: 'confirmedDate', values: [] });
    setTableFilter({ column: 'invoiceDate', values: [] });

    switch (preFilters) {
      case 'suggested':
        setTableFilter({
          column: 'status2',
          values: [ContractStatus.CREATED, ContractStatus.PROPOSED, ContractStatus.SENT],
        });
        break;
      case 'contracted':
        setTableFilter({ column: 'status2', values: [ContractStatus.CONFIRMED, ContractStatus.FINISHED] });
        setTableFilter({
          column: 'status',
          values: [ProductInstanceStatus.NOTDELIVERED, ProductInstanceStatus.DELIVERED],
        });
        setTableFilter({ column: 'invoiced', values: [-1, year] });
        break;
      case 'delivered':
        setTableFilter({ column: 'status2', values: [ContractStatus.CONFIRMED, ContractStatus.FINISHED] });
        setTableFilter({ column: 'status', values: [ProductInstanceStatus.DELIVERED] });
        setTableFilter({ column: 'invoiced', values: [-1, year] });
        break;
      case 'invoiced':
        setTableFilter({ column: 'status2', values: [ContractStatus.CONFIRMED, ContractStatus.FINISHED] });
        setTableFilter({ column: 'invoiced', values: [year] });
        break;
      default:
        setTableFilter({ column: 'invoiced', values: [-1] });
        setTableFilter({
          column: 'status',
          values: [ProductInstanceStatus.NOTDELIVERED, ProductInstanceStatus.DELIVERED],
        });
        break;
    }

    dispatch(fetchTable(Tables.ETCompanies));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeSort = (col: string) => {
    dispatch(changeSortTable(Tables.ETCompanies, col));
    dispatch(fetchTable(Tables.ETCompanies));
  };

  const setTake = (newTake: number) => {
    dispatch(setTakeTable(Tables.ETCompanies, newTake));
    dispatch(fetchTable(Tables.ETCompanies));
  };

  const prevPage = () => {
    dispatch(prevPageTable(Tables.ETCompanies));
    dispatch(fetchTable(Tables.ETCompanies));
  };

  const nextPage = () => {
    dispatch(nextPageTable(Tables.ETCompanies));
    dispatch(fetchTable(Tables.ETCompanies));
  };

  return (
    <>
      <Segment style={{ padding: '0px' }}>
        {status === ResourceStatus.FETCHING || status === ResourceStatus.SAVING ? (
          <Dimmer active inverted>
            <Loader inverted />
          </Dimmer>
        ) : null}
        <Table attached compact sortable striped fixed>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell
                sorted={column === 'companyName' ? direction : undefined}
                onClick={() => changeSort('companyName')}
                width={3}
              >
                {t('entity.company')}
                <CompanyFilter table={Tables.ETCompanies} />
              </Table.HeaderCell>
              <Table.HeaderCell width={3}>
                {t('entity.contract')}
                <ContractStatusFilter column="status2" columnName="Contract Status" table={Tables.ETCompanies} />
              </Table.HeaderCell>
              <Table.HeaderCell width={2}>
                {t('entity.product')}
                <ProductFilter />
              </Table.HeaderCell>
              <Table.HeaderCell width={2}>
                {t('entities.generalProps.status')}
                <ProductInstanceStatusFilter columnName="Product Status" />
              </Table.HeaderCell>
              <Table.HeaderCell width={2}>
                {t('entities.productInstance.props.invoiced')}
                <ProductInstanceInvoicedFilter />
              </Table.HeaderCell>
              <Table.HeaderCell>{t('entities.productInstance.props.price')}</Table.HeaderCell>
              <Table.HeaderCell>{t('entities.productInstance.props.details')}</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {companies.map((c) => (
              <MegaTableRow company={c} key={c.id} />
            ))}
          </Table.Body>
          <Table.Footer>
            <Table.Row>
              <Table.HeaderCell colSpan="3">{t('pages.insights.totals')}</Table.HeaderCell>
              <Table.HeaderCell colSpan="2" style={{ textAlign: 'center' }}>
                {t('pages.insights.nrOfProducts')}
                {': '}
                {nrOfProducts || 0}
              </Table.HeaderCell>
              <Table.HeaderCell collapsing>{formatPriceFull(sumProducts || 0)}</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Footer>
        </Table>
        <TablePagination
          countTotal={total}
          countFetched={fetched}
          skip={skip}
          take={take}
          nextPage={nextPage}
          prevPage={prevPage}
          setTake={setTake}
        />
      </Segment>
    </>
  );
}

export default MegaTable;
