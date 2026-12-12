import { Component } from 'react';
import { WithTranslation, withTranslation } from 'react-i18next';
import { Loader, Table } from 'semantic-ui-react';
import { Client, PaginationParams, Product, ProductInstance } from '../../../clients/server.generated';
import TablePagination from '../../TablePagination';
import InvoiceCompactRow from './InvoiceCompactRow';

interface Props extends WithTranslation {
  product: Product;
}

interface State {
  productInstances: ProductInstance[];
  countTotal: number;
  loading: boolean;

  skip: number;
  take: number;
}

class ContractCompactTable extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      productInstances: [],
      countTotal: 0,
      skip: 0,
      take: 20,
      loading: false,
    };
  }

  componentDidMount() {
    const { skip, take } = this.state;
    this.getProductAttributes(skip, take).catch(console.error);
  }

  async getProductAttributes(skip: number, take: number) {
    const { product } = this.props;
    this.setState({ loading: true });
    const client = new Client();

    const productInstances = await client.getProductInvoices(product.id, {
      skip,
      take,
    } as PaginationParams);

    this.setState({
      productInstances: productInstances.list,
      countTotal: productInstances.count,
      skip,
      take,
      loading: false,
    });
  }

  nextPage = async () => {
    const { skip, take, countTotal } = this.state;
    if (skip + take < countTotal) {
      await this.getProductAttributes(skip + take, take);
    }
  };

  prevPage = async () => {
    const { skip, take } = this.state;
    if (skip > 0) {
      await this.getProductAttributes(Math.max(skip - take, 0), take);
    }
  };

  setTake = async (take: number) => {
    await this.getProductAttributes(0, take);
  };

  render() {
    const { productInstances, countTotal, skip, take, loading } = this.state;
    const { t } = this.props;

    let invoiceList;
    if (productInstances.length === 0) {
      invoiceList = <h4>{t('entities.product.noInvoice')}</h4>;
    } else {
      invoiceList = (
        <>
          <Table striped unstackable>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>{t('entities.invoice.props.title')}</Table.HeaderCell>
                <Table.HeaderCell>{t('entity.company')}</Table.HeaderCell>
                <Table.HeaderCell>{t('entities.generalProps.status')}</Table.HeaderCell>
                <Table.HeaderCell style={{ width: '15%' }}>
                  {t('entities.invoice.props.financialYear')}
                </Table.HeaderCell>
                <Table.HeaderCell>{t('entities.generalProps.lastUpdate')}</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {productInstances.map((p) => (
                <InvoiceCompactRow key={p.id} invoice={p.invoice!} />
              ))}
            </Table.Body>
          </Table>
          <TablePagination
            countTotal={countTotal}
            countFetched={productInstances.length}
            skip={skip}
            take={take}
            nextPage={this.nextPage}
            prevPage={this.prevPage}
            setTake={this.setTake}
          />
        </>
      );
    }

    return (
      <>
        <h3>{t('entity.invoices')}</h3>
        <Loader active={loading} />
        {invoiceList}
      </>
    );
  }
}

export default withTranslation()(ContractCompactTable);
