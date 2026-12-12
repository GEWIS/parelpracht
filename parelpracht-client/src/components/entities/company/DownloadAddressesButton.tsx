import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Button, Icon } from 'semantic-ui-react';
import { FilesClient } from '../../../clients/filesClient';
import { showTransientAlert } from '../../../stores/alerts/actionCreators';

function DownloadAddressesButton() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);

  const download = async () => {
    setLoading(true);
    const success = await new FilesClient().getCompanyAddresses().catch(() => false);
    setLoading(false);

    if (!success) {
      dispatch(
        showTransientAlert({
          title: 'Error',
          message: t('pages.companies.downloadAddressesError'),
          type: 'error',
        }),
      );
    }
  };

  return (
    <Button
      icon
      labelPosition="left"
      floated="right"
      loading={loading}
      disabled={loading}
      title={t('pages.companies.downloadAddressesHint')}
      onClick={() => {
        download().catch(console.error);
      }}
    >
      <Icon name="download" />
      {t('pages.companies.downloadAddresses')}
    </Button>
  );
}

export default DownloadAddressesButton;
