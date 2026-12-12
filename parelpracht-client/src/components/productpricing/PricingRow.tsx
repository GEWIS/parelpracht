import { useTranslation } from 'react-i18next';
import { Button, Input, Table } from 'semantic-ui-react';

interface Props {
  pricing: string[];
  header: boolean;
  editing: boolean;
  row: number;

  updateField: (row: number, index: number, value: string) => void;
  removeRow: (index: number) => void;
}

function PricingRow({ pricing, header, editing, row, updateField, removeRow }: Props) {
  const { t } = useTranslation();

  if (!editing) {
    return (
      <Table.Row>
        {pricing.map((p) =>
          header ? <Table.HeaderCell key={p}>{p}</Table.HeaderCell> : <Table.Cell key={p}>{p}</Table.Cell>,
        )}
      </Table.Row>
    );
  }

  return (
    <Table.Row>
      {pricing.map((p, i) => {
        if (header) {
          return (
            <Table.HeaderCell key={p}>
              <Input
                fluid
                onChange={(e) => updateField(row, i, e.target.value)}
                value={p}
                placeholder={t('entities.product.insights.placeholderHeader')}
              />
            </Table.HeaderCell>
          );
        }
        return (
          <Table.Cell key={p}>
            <Input
              fluid
              onChange={(e) => updateField(row, i, e.target.value)}
              value={p}
              placeholder={t('entities.product.insights.placeholderValue')}
            />
          </Table.Cell>
        );
      })}
      {editing ? (
        <Table.HeaderCell collapsing>
          <Button negative onClick={() => removeRow(row)} icon="trash" size="tiny" />
        </Table.HeaderCell>
      ) : null}
    </Table.Row>
  );
}

export default PricingRow;
