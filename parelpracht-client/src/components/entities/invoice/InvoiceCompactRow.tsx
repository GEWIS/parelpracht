import { Table } from 'semantic-ui-react';
import { connect } from 'react-redux';
import { Invoice, InvoiceStatus } from '../../../clients/server.generated';
import { dateToFullFinancialYear, formatLastUpdate } from '../../../helpers/timestamp';
import { RootState } from '../../../stores/store';
import { formatTranslateStatus } from '../../../helpers/activity';
import { getInvoiceStatus } from '../../../stores/invoice/selectors';
import CompanyLink from '../company/CompanyLink';
import InvoiceLink from './InvoiceLink';

interface Props {
  invoice?: Invoice;

  status: InvoiceStatus;
}

function InvoiceCompactRow(props: Props) {
  const { invoice, status } = props;
  if (invoice === undefined) return <Table.Row />;
  return (
    <Table.Row>
      <Table.Cell>
        <InvoiceLink id={invoice.id} short={false} />
      </Table.Cell>
      <Table.Cell>
        <CompanyLink id={invoice.companyId} />
      </Table.Cell>
      <Table.Cell>{formatTranslateStatus(status)}</Table.Cell>
      <Table.Cell>{dateToFullFinancialYear(invoice.startDate)}</Table.Cell>
      <Table.Cell>{formatLastUpdate(invoice.updatedAt)}</Table.Cell>
    </Table.Row>
  );
}

const mapStateToProps = (state: RootState, props: { invoice: Invoice }) => {
  if (props.invoice === undefined) {
    return {
      status: InvoiceStatus.CREATED,
    };
  }
  return {
    status: getInvoiceStatus(state, props.invoice.id),
  };
};

export default connect(mapStateToProps)(InvoiceCompactRow);
