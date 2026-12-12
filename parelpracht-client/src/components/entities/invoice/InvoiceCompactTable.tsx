import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader, Table } from 'semantic-ui-react';
import { Client, PaginationParams, Product, ProductInstance } from '../../../clients/server.generated';
import TablePagination from '../../TablePagination';
import InvoiceCompactRow from './InvoiceCompactRow';

interface Props {
  product: Product;
}

function InvoiceCompactTable({ product }: Props) {
  const { t } = useTranslation();
  const [productInstances, setProductInstances] = useState<ProductInstance[]>([]);
  const [countTotal, setCountTotal] = useState<number>(0);
  const [skip, setSkip] = useState<number>(0);
  const [take, setTakeState] = useState<number>(20);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const client = new Client();

    client
      .getProductInvoices(product.id, {
        skip,
        take,
      } as PaginationParams)
      .then((result) => {
        if (!cancelled) {
          setProductInstances(result.list);
          setCountTotal(result.count);
          setLoading(false);
        }
      })
      .catch(console.error);

    return () => {
      cancelled = true;
    };
  }, [product.id, skip, take]);

  const nextPage = () => {
    if (skip + take < countTotal) {
      setSkip(skip + take);
    }
  };

  const prevPage = () => {
    if (skip > 0) {
      setSkip(Math.max(skip - take, 0));
    }
  };

  const setTake = (newTake: number) => {
    setSkip(0);
    setTakeState(newTake);
  };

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
              <Table.HeaderCell style={{ width: '15%' }}>{t('entities.invoice.props.financialYear')}</Table.HeaderCell>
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
          nextPage={nextPage}
          prevPage={prevPage}
          setTake={setTake}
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

export default InvoiceCompactTable;
