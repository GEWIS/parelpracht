import ColumnFilter from '../ColumnFilter';
import { ContractStatus } from '../../clients/server.generated';
import { formatTranslateStatus } from '../../helpers/activity';
import { Tables } from '../../stores/tables/tables';

interface Props {
  column?: string;
  columnName?: string;
  table?: Tables;
}

function ContractStatusFilter({
  column = 'activities.subType',
  columnName = 'Status',
  table = Tables.Contracts,
}: Props) {
  const options = Object.values(ContractStatus).map((s, i) => {
    return { key: i, value: s, text: formatTranslateStatus(s) };
  });

  return <ColumnFilter column={column} columnName={columnName} table={table} options={options} />;
}

export default ContractStatusFilter;
