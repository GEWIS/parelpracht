import { useEffect, useState } from 'react';
import { Dropdown, Segment } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { Client, ContractedProductsAnalysis } from '../../clients/server.generated';
import { dateToFinancialYear } from '../../helpers/timestamp';
import CategoryLineChart from '../chart/CategoryLineChart';

function DashboardContractedCategoryGraph() {
  const { t } = useTranslation();
  const [data, setData] = useState<ContractedProductsAnalysis | undefined>(undefined);
  const [financialYear, setFinancialYear] = useState<number>(() => dateToFinancialYear(new Date()));
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const client = new Client();
    client
      .getContractedProductsStatistics(financialYear)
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
  }, [financialYear]);

  const createDropdownOptions = () => {
    const financialYears = data?.financialYears || [];
    return financialYears.map((y: number) => ({
      key: y,
      value: y,
      text: `${(y - 1).toString()} - ${y.toString()}`,
    }));
  };

  if (data === undefined) {
    return <Segment loading={loading} />;
  }

  return (
    <Segment loading={loading}>
      <CategoryLineChart
        data={data.categories}
        labels={
          data.labels === undefined
            ? [
                t('entities.graph.month.jun'),
                t('entities.graph.month.jul'),
                t('entities.graph.month.aug'),
                t('entities.graph.month.sep'),
                t('entities.graph.month.okt'),
                t('entities.graph.month.nov'),
                t('entities.graph.month.dec'),
                t('entities.graph.month.jan'),
                t('entities.graph.month.feb'),
                t('entities.graph.month.maa'),
                t('entities.graph.month.apr'),
                t('entities.graph.month.mei'),
                t('entities.graph.month.jun'),
              ]
            : data.labels
        }
        extraDropdown={
          <Dropdown
            options={createDropdownOptions()}
            basic
            value={financialYear}
            float="right"
            onChange={(_, d) => {
              setFinancialYear(d.value as number);
            }}
          />
        }
      />
    </Segment>
  );
}

export default DashboardContractedCategoryGraph;
