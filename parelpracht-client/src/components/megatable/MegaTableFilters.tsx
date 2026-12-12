import { connect } from 'react-redux';
import { Dispatch } from 'redux';
import { Dropdown, Form } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { CategorySummary } from '../../clients/server.generated';
import { RootState } from '../../stores/store';
import { getSummaryCollection } from '../../stores/summaries/selectors';
import { SummaryCollections } from '../../stores/summaries/summaries';
import { fetchTable, setFilterTable } from '../../stores/tables/actionCreators';
import { getFilter } from '../../stores/tables/selectors';
import { Tables } from '../../stores/tables/tables';
import DateRangeFilter from '../tablefilters/DateRangeFilter';

interface SelfProps {
  open: boolean;
}

interface Props extends SelfProps {
  categories: CategorySummary[];
  selectedCategories: number[];
  setCategories: (ids: number[]) => void;
}

function MegaTableFilters({ open, categories, selectedCategories, setCategories }: Props) {
  const { t } = useTranslation();

  return (
    <Form id="insights-filters" style={{ marginTop: '1em', display: open ? undefined : 'none' }}>
      <Form.Group widths="equal">
        <Form.Field>
          <label htmlFor="insights-filter-category">{t('entity.productcategory')}</label>
          <Dropdown
            searchInput={{ id: 'insights-filter-category' }}
            placeholder={t('pages.insights.filters.allCategories')}
            selection
            multiple
            search
            clearable
            fluid
            value={selectedCategories}
            onChange={(_, data) => setCategories(data.value as number[])}
            options={categories.map((c) => ({ value: c.id, key: c.id, text: c.name }))}
          />
        </Form.Field>
        <Form.Field>
          <label htmlFor="insights-filter-confirmed">{t('pages.insights.filters.confirmedDate')}</label>
          <DateRangeFilter id="insights-filter-confirmed" column="confirmedDate" table={Tables.ETCompanies} />
        </Form.Field>
        <Form.Field>
          <label htmlFor="insights-filter-invoiced">{t('pages.insights.filters.invoiceDate')}</label>
          <DateRangeFilter
            id="insights-filter-invoiced"
            column="invoiceDate"
            table={Tables.ETCompanies}
            replacesColumn="invoiced"
          />
        </Form.Field>
      </Form.Group>
    </Form>
  );
}

const mapStateToProps = (state: RootState) => ({
  categories: getSummaryCollection<CategorySummary>(state, SummaryCollections.ProductCategories).options,
  selectedCategories: getFilter(state, Tables.ETCompanies, 'categoryId').values,
});

const mapDispatchToProps = (dispatch: Dispatch) => ({
  setCategories: (ids: number[]) => {
    dispatch(setFilterTable(Tables.ETCompanies, { column: 'categoryId', values: ids }));
    dispatch(fetchTable(Tables.ETCompanies));
  },
});

export default connect(mapStateToProps, mapDispatchToProps)(MegaTableFilters);
