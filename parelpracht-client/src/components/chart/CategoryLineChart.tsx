import { ReactNode, useRef, useState } from 'react';
import { Dropdown, Grid } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { Chart } from 'react-chartjs-2';
import { useSelector } from 'react-redux';
import { Chart as ChartJS, ChartData, ChartOptions } from 'chart.js';
import { formatPriceFull } from '../../helpers/monetary';
import { randomColorSet } from '../../helpers/colors';
import { CategorySummary, ProductsPerCategory } from '../../clients/server.generated';
import { RootState } from '../../stores/store';
import { getSummaryCollection } from '../../stores/summaries/selectors';
import { SummaryCollections } from '../../stores/summaries/summaries';

export enum DataSet {
  VALUES,
  AMOUNTS,
}

interface Props {
  data: ProductsPerCategory[];
  labels: string[];
  extraDropdown?: ReactNode;
}

function CategoryLineChart({ data, labels, extraDropdown }: Props) {
  const { t } = useTranslation();
  const [dataSetSelection, setDataSetSelection] = useState<DataSet>(DataSet.VALUES);
  const chartReference = useRef<ChartJS<'line'> | null>(null);
  const categoryCollection = useSelector((state: RootState) =>
    getSummaryCollection<CategorySummary>(state, SummaryCollections.ProductCategories),
  );

  const getCatName = (id: number): string => {
    const category = categoryCollection.lookup[id];
    if (category === undefined) return '...';
    return category.name;
  };

  const createLineChartDataObject = (): ChartData<'line'> => {
    let valueArray: 'amount' | 'nrOfProducts';
    switch (dataSetSelection) {
      case DataSet.VALUES:
        valueArray = 'amount';
        break;
      case DataSet.AMOUNTS:
        valueArray = 'nrOfProducts';
        break;
      default:
        throw new Error();
    }

    const result: ChartData<'line'> = {
      labels,
      datasets: [],
    };

    data.forEach((c, i) => {
      result.datasets.push({
        label: getCatName(c.categoryId),
        data: c[valueArray],
        fill: false,
        backgroundColor: randomColorSet(i),
        borderColor: randomColorSet(i),
        pointBackgroundColor: randomColorSet(i),
      });
    });

    return result;
  };

  const chartData = createLineChartDataObject();

  let options: ChartOptions<'line'> = {};
  switch (dataSetSelection) {
    case DataSet.VALUES:
      options = {
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback(value: number | string) {
                // First case should never apply
                if (typeof value === 'string') return formatPriceFull(parseInt(value));
                return formatPriceFull(value);
              },
            },
          },
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              label(tooltipItem) {
                const value = formatPriceFull(tooltipItem.raw as number);
                const { label } = tooltipItem.dataset;
                return ` ${label}: ${value}`;
              },
            },
          },
        },
      };
      break;
    case DataSet.AMOUNTS:
      options = {
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback(value: number | string) {
                return value;
              },
              precision: 0,
            },
          },
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              label(tooltipItem) {
                const value = tooltipItem.raw as number;
                const { label } = tooltipItem.dataset;
                return ` ${label}: ${value}`;
              },
            },
          },
        },
      };
      break;
    default:
  }

  return (
    <>
      <Grid style={{ marginBottom: '1em' }}>
        <Grid.Row columns={2}>
          <Grid.Column textAlign="left">
            <h3>{t('dashboard.categoryLinechart.header')}</h3>
          </Grid.Column>
          <Grid.Column textAlign="right" verticalAlign="bottom" style={{ fontSize: '1.2em' }}>
            {extraDropdown}
            <Dropdown
              options={[
                { key: 1, value: DataSet.VALUES, text: t('entities.graph.label.value') },
                { key: 2, value: DataSet.AMOUNTS, text: t('entities.graph.label.amount') },
              ]}
              basic
              value={dataSetSelection}
              float="right"
              style={{ marginLeft: '1em' }}
              onChange={(_, d) => setDataSetSelection(d.value as DataSet)}
            />
          </Grid.Column>
        </Grid.Row>
      </Grid>
      <div>
        <Chart type="line" ref={chartReference} data={chartData} options={options} redraw />
      </div>
    </>
  );
}

export default CategoryLineChart;
