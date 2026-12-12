import { useState } from 'react';
import { Button, Dropdown, Icon, Modal } from 'semantic-ui-react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  Body as SBody,
  Client,
  Contract,
  InvoiceCreateParams,
  InvoiceStatus,
  InvoiceSummary,
} from '../clients/server.generated';
import { RootState } from '../stores/store';
import { SummaryCollections } from '../stores/summaries/summaries';
import { getSummaryCollection } from '../stores/summaries/selectors';
import { createSingle, fetchSingle } from '../stores/single/actionCreators';
import { SingleEntities } from '../stores/single/single';

interface Props {
  contract: Contract;
  productInstanceIds: number[];
  clearSelection: () => void;
}

function ContractInvoiceModal({ contract, productInstanceIds, clearSelection }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const invoices = useSelector(
    (state: RootState) => getSummaryCollection<InvoiceSummary>(state, SummaryCollections.Invoices).options,
  );

  const [open, setOpen] = useState<boolean>(false);
  const [selectedInvoice, setSelectedInvoice] = useState<number | undefined>(-1);
  const [loading, setLoading] = useState<boolean>(false);

  const save = async () => {
    setLoading(true);

    if (selectedInvoice === -1) {
      dispatch(
        createSingle(
          SingleEntities.Invoice,
          new InvoiceCreateParams({
            title: contract.title,
            companyId: contract.companyId,
            productInstanceIds,
          }),
        ),
      );
    } else if (selectedInvoice !== undefined) {
      const client = new Client();
      await Promise.all(
        productInstanceIds.map((x) => {
          return client.addProductToInvoice(selectedInvoice, new SBody({ productId: x }));
        }),
      );
      dispatch(fetchSingle(SingleEntities.Contract, contract.id));
    }
    clearSelection();
    setOpen(false);
    setLoading(false);
  };

  const availableInvoices = invoices.filter((i) => {
    return (
      i.companyId === contract.companyId && (i.status === InvoiceStatus.CREATED || i.status === InvoiceStatus.PROPOSED)
    );
  });
  const dropdownOptions = [
    { key: -1, text: t('pages.contract.products.createNewInvoice'), value: -1 },
    ...availableInvoices.map((x) => ({
      key: x.id,
      description: `F${x.id.toString()}`,
      text: x.title,
      value: x.id,
    })),
  ];

  const header =
    productInstanceIds.length === 1
      ? t('pages.contract.products.addSingleToInvoice')
      : t('pages.contract.products.addToInvoice', { amount: productInstanceIds.length });

  const dropdown = (
    <Dropdown
      placeholder={t('entity.invoice')}
      search
      selection
      options={dropdownOptions}
      value={selectedInvoice}
      onChange={(_, data) => setSelectedInvoice(Number(data.value))}
    />
  );

  const trigger = (
    <Button
      icon
      labelPosition="left"
      floated="right"
      style={{ marginTop: '-0.5em' }}
      basic
      disabled={productInstanceIds.length === 0}
    >
      <Icon name="money bill alternate outline" />
      {header}
    </Button>
  );

  return (
    <Modal
      onClose={() => {
        setOpen(false);
      }}
      onOpen={() => {
        setOpen(true);
      }}
      closeIcon
      open={open}
      dimmer="blurring"
      size="tiny"
      trigger={trigger}
    >
      <Modal.Header>
        {header}
        <Button
          icon
          labelPosition="left"
          color="green"
          floated="right"
          onClick={() => {
            save().catch(console.error);
          }}
          loading={loading}
        >
          <Icon name="save" />
          {t('buttons.save')}
        </Button>
        <Button
          icon
          floated="right"
          onClick={() => {
            setOpen(false);
          }}
        >
          {t('buttons.cancel')}
        </Button>
      </Modal.Header>
      <Modal.Content attached="bottom">{dropdown}</Modal.Content>
    </Modal>
  );
}

export default ContractInvoiceModal;
