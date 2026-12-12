import { useState } from 'react';
import { Button, Table, TextArea, Form } from 'semantic-ui-react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Client, Partial_PricingParams_, ProductPricing } from '../../clients/server.generated';
import PropsButtons from '../PropsButtons';
import { SingleEntities } from '../../stores/single/single';
import ResourceStatus from '../../stores/resourceStatus';
import { fetchSingle } from '../../stores/single/actionCreators';
import PricingRow from './PricingRow';

interface Props {
  pricing: ProductPricing;
  productId: number;
}

function PricingTable({ pricing, productId }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [pricingData, setPricingData] = useState<string[][]>(() => pricing.data.map((row) => [...row]));
  const [description, setDescription] = useState<string>(pricing.description);
  const [editing, setEditing] = useState<boolean>(false);

  const fetchProduct = (id: number) => dispatch(fetchSingle(SingleEntities.Product, id));

  const updateField = (row: number, index: number, value: string) => {
    setPricingData((prev) =>
      prev.map((r, rIdx) => (rIdx === row ? r.map((cell, cIdx) => (cIdx === index ? value : cell)) : r)),
    );
  };

  const addColumn = () => {
    setPricingData((prev) => prev.map((r) => [...r, '']));
  };

  const removeColumn = (index: number) => {
    setPricingData((prev) => prev.map((r) => r.filter((_, cIdx) => cIdx !== index)));
  };

  const addRow = () => {
    setPricingData((prev) => {
      if (prev.length === 0) {
        return [['']];
      }
      return [...prev, Array<string>(prev[0].length).fill('')];
    });
  };

  const removeRow = (index: number) => {
    setPricingData((prev) => prev.filter((_, rIdx) => rIdx !== index));
  };

  const edit = () => {
    setEditing(true);
  };

  const save = () => {
    const client = new Client();
    client
      .updatePricing(productId, {
        description,
        data: pricingData,
      } as Partial_PricingParams_)
      .then(() => {
        fetchProduct(productId);
        setEditing(false);
      })
      .catch((e) => console.error(e));
  };

  const cancel = () => {
    setEditing(false);
  };

  const remove = () => {
    const client = new Client();
    client
      .deletePricing(productId)
      .then(() => {
        fetchProduct(productId);
      })
      .catch((e) => console.error(e));
  };

  return (
    <>
      <h3>
        {t('entities.product.insights.header')}
        {editing ? (
          <>
            <Button primary floated="right" onClick={addRow} style={{ marginTop: '-0.5em' }}>
              {t('entities.product.insights.addRow')}
            </Button>
            <Button primary floated="right" onClick={addColumn} style={{ marginTop: '-0.5em' }}>
              {t('entities.product.insights.addColumn')}
            </Button>
          </>
        ) : null}
        <PropsButtons
          editing={editing}
          canEdit
          canDelete
          canSave
          entity={SingleEntities.Product}
          status={ResourceStatus.FETCHED}
          cancel={cancel}
          edit={edit}
          save={save}
          remove={remove}
          style={{ marginTop: '-0.5em' }}
        />
      </h3>
      {editing ? (
        <Form>
          <TextArea
            value={description}
            placeholder={t('entities.product.insights.addDescription')}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Form>
      ) : (
        <p>{description}</p>
      )}
      <Table compact>
        <Table.Header>
          {pricingData.length > 0 ? (
            <PricingRow
              key="0"
              pricing={pricingData[0]}
              header
              editing={editing}
              row={0}
              updateField={updateField}
              removeRow={removeRow}
            />
          ) : null}
        </Table.Header>
        <Table.Body>
          {pricingData.map((p, i) => {
            if (i === 0) return null;
            return (
              <PricingRow
                key={p.toString()}
                pricing={p}
                header={false}
                editing={editing}
                row={i}
                updateField={updateField}
                removeRow={removeRow}
              />
            );
          })}
        </Table.Body>
        {editing && pricingData.length > 0 ? (
          <Table.Footer>
            <Table.Row>
              {pricingData[0].map((p, i) => (
                <Table.HeaderCell key={p} style={{ textAlign: 'center' }}>
                  <Button negative onClick={() => removeColumn(i)} icon="trash" size="tiny" />
                </Table.HeaderCell>
              ))}
              <Table.HeaderCell />
            </Table.Row>
          </Table.Footer>
        ) : null}
      </Table>
    </>
  );
}

export default PricingTable;
