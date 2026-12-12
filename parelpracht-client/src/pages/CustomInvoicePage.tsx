import { useEffect, useState } from 'react';
import { Button, Container, Grid, Header, Icon, Segment } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import * as validator from 'validator';
import {
  CustomInvoiceGenSettings,
  CustomProduct,
  CustomRecipient,
  ICustomInvoiceGenSettings,
  Language,
  ReturnFileType,
  Roles,
  VAT,
} from '../clients/server.generated';
import CustomInvoiceProducts from '../components/custominvoice/CustomInvoiceProducts';
import CustomInvoiceProps from '../components/custominvoice/CustomInvoiceProps';
import CustomInvoiceRecipient from '../components/custominvoice/CustomInvoiceRecipient';
import { FilesClient } from '../clients/filesClient';
import AuthorizationComponent from '../components/AuthorizationComponent';
import { isInvalidDate } from '../helpers/timestamp';
import { useTitle } from '../components/TitleContext';

function CustomInvoicePage() {
  const { t } = useTranslation();
  const { setTitle } = useTitle();
  const [loading, setLoading] = useState<boolean>(false);
  const [customInvoice, setCustomInvoice] = useState<ICustomInvoiceGenSettings>(() => ({
    language: Language.DUTCH,
    fileType: ReturnFileType.PDF,
    subject: '',
    ourReference: '',
    theirReference: '',
    date: new Date(),
    recipient: new CustomRecipient({
      name: '',
      organizationName: '',
      number: '',
      street: '',
      postalCode: '',
      city: '',
      country: '',
    }),
    products: [
      new CustomProduct({
        name: '',
        amount: 0,
        pricePerOne: 0,
        valueAddedTax: VAT.HIGH,
      }),
    ],
  }));

  useEffect(() => {
    setTitle(t('pages.customInvoice.title'));
  }, [setTitle, t]);

  const setAttribute = <T extends keyof ICustomInvoiceGenSettings = keyof ICustomInvoiceGenSettings>(
    attribute: T,
    value: ICustomInvoiceGenSettings[T],
  ) => {
    setCustomInvoice((prev) => ({
      ...prev,
      [attribute]: value,
    }));
  };

  const addProduct = () => {
    const newProduct = new CustomProduct({
      name: '',
      amount: 0,
      pricePerOne: 0,
      valueAddedTax: VAT.HIGH,
    });
    setCustomInvoice((prev) => ({
      ...prev,
      products: [...prev.products, newProduct],
    }));
  };

  const updateProduct = <T extends keyof CustomProduct = keyof CustomProduct>(
    id: number,
    attribute: T,
    value: CustomProduct[T],
  ) => {
    setCustomInvoice((prev) => ({
      ...prev,
      products: prev.products.map((product, index) => {
        if (index !== id) return product;
        return new CustomProduct({
          ...product,
          [attribute]: value,
        });
      }),
    }));
  };

  const removeProduct = (id: number) => {
    setCustomInvoice((prev) => ({
      ...prev,
      products: prev.products.filter((_, index) => index !== id),
    }));
  };

  const updateRecipientAttribute = <T extends keyof CustomRecipient = keyof CustomRecipient>(
    attribute: T,
    value: CustomRecipient[T],
  ) => {
    setCustomInvoice((prev) => ({
      ...prev,
      recipient: new CustomRecipient({
        ...prev.recipient,
        [attribute]: value,
      }),
    }));
  };

  const generate = async () => {
    setLoading(true);
    const client = new FilesClient();
    await client.generateCustomInvoiceFile(new CustomInvoiceGenSettings(customInvoice));

    setLoading(false);
  };

  const { subject, ourReference, recipient, products, date } = customInvoice;

  return (
    <AuthorizationComponent roles={[Roles.FINANCIAL, Roles.ADMIN]} notFound>
      <Segment style={{ backgroundColor: 'rgba(237, 237, 237, 0.98)' }} vertical basic>
        <Container style={{ paddingTop: '1em' }}>
          <Grid columns={2}>
            <Grid.Column width={10}>
              <Header as="h1">
                <Icon name="credit card" />
                <Header.Content>
                  <Header.Subheader>{t('pages.customInvoice.subheader')}</Header.Subheader>
                  {t('pages.customInvoice.header')}
                </Header.Content>
              </Header>
            </Grid.Column>
            <Grid.Column width="6">
              <Button
                icon
                labelPosition="left"
                primary
                floated="right"
                onClick={() => {
                  generate().catch(console.error);
                }}
                loading={loading}
                disabled={
                  isInvalidDate(date) ||
                  validator.isEmpty(subject) ||
                  validator.isEmpty(ourReference) ||
                  validator.isEmpty(recipient.name)
                }
              >
                <Icon name="download" />
                {t('pages.customInvoice.generateButton')}
              </Button>
            </Grid.Column>
          </Grid>
        </Container>
      </Segment>
      <Container style={{ marginTop: '2em' }}>
        <Grid>
          <Grid.Row columns={2}>
            <Grid.Column>
              <CustomInvoiceProps customInvoice={customInvoice} setAttribute={setAttribute} />
            </Grid.Column>
            <Grid.Column>
              <CustomInvoiceRecipient recipient={recipient} updateRecipientAttribute={updateRecipientAttribute} />
            </Grid.Column>
          </Grid.Row>
          <Grid.Row>
            <Grid.Column>
              <CustomInvoiceProducts
                products={products}
                addProduct={addProduct}
                updateProduct={updateProduct}
                removeProduct={removeProduct}
              />
            </Grid.Column>
          </Grid.Row>
        </Grid>
      </Container>
    </AuthorizationComponent>
  );
}

export default CustomInvoicePage;
