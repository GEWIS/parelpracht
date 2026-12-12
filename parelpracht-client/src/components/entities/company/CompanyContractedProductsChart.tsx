import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TabPane } from 'semantic-ui-react';
import { Client, Company, ContractedProductsAnalysis } from '../../../clients/server.generated';
import CategoryLineChart from '../../chart/CategoryLineChart';

interface Props {
  company: Company;
}

function CompanyContractedProductsChart({ company }: Props) {
  const { t } = useTranslation();
  const [data, setData] = useState<ContractedProductsAnalysis | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    const client = new Client();
    client
      .getCompanyStatistics(company.id)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setLoading(false);
        }
      })
      .catch(console.error);

    return () => {
      cancelled = true;
    };
  }, [company.id]);

  if (data === undefined) {
    return <TabPane loading={loading} />;
  }

  return (
    <TabPane loading={loading}>
      <CategoryLineChart data={data.categories} labels={data.labels || []} />
      <p style={{ textAlign: 'center', fontStyle: 'italic', marginTop: '0.5em' }}>
        {t('entities.product.warningFinancialYear')}
      </p>
    </TabPane>
  );
}

export default CompanyContractedProductsChart;
