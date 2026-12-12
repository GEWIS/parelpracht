import { useEffect, useState } from 'react';
import { Segment, Table } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { Client, ExpiredInvoice } from '../../clients/server.generated';
import DashboardInvoicesRow from './DashboardInvoicesRow';
import './DashboardInvoices.scss';

function DashboardInvoices() {
  const { t } = useTranslation();
  const [invoices, setInvoices] = useState<ExpiredInvoice[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    const client = new Client();
    setLoading(true);
    client
      .getExpiredInvoices()
      .then((result) => {
        if (!cancelled) {
          setInvoices(result);
          setLoading(false);
        }
      })
      .catch(console.error);

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Segment loading={loading}>
      <h3>{t('dashboard.expiredInvoices.header')}</h3>
      <Table striped compact fixed singleLine className="expired-invoices" unstackable>
        <Table.Body>
          {invoices.map((i) => (
            <DashboardInvoicesRow invoice={i} key={i.id} />
          ))}
        </Table.Body>
      </Table>
    </Segment>
  );
}

export default DashboardInvoices;
