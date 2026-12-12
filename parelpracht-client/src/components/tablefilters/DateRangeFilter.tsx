import { useState } from 'react';
import { connect } from 'react-redux';
import { Dispatch } from 'redux';
import DatePicker from 'react-datepicker';
import { useTranslation } from 'react-i18next';
import { fetchTable, setFilterTable } from '../../stores/tables/actionCreators';
import { Tables } from '../../stores/tables/tables';
import 'react-datepicker/dist/react-datepicker.css';

interface SelfProps {
  id: string;
  column: string;
  table: Tables;
  replacesColumn?: string;
}

interface Props extends SelfProps {
  setPeriod: (start: Date, end: Date) => void;
  clearPeriod: () => void;
}

function DateRangeFilter({ id, setPeriod, clearPeriod }: Props) {
  const { t } = useTranslation();
  const [[start, end], setRange] = useState<[Date | null, Date | null]>([null, null]);

  return (
    <DatePicker
      id={id}
      wrapperClassName="date-range-filter"
      selectsRange
      startDate={start}
      endDate={end}
      onChange={([newStart, newEnd]) => {
        setRange([newStart, newEnd]);
        if (newStart && newEnd) {
          setPeriod(newStart, newEnd);
        } else if (!newStart) {
          clearPeriod();
        }
      }}
      onCalendarClose={() => {
        if (start && !end) {
          setRange([null, null]);
          clearPeriod();
        }
      }}
      onChangeRaw={(e) => e?.preventDefault()}
      dateFormat="dd-MM-yyyy"
      placeholderText={t('pages.insights.filters.periodPlaceholder')}
      showMonthDropdown
      showYearDropdown
      dropdownMode="select"
      isClearable
      autoComplete="off"
    />
  );
}

const mapDispatchToProps = (dispatch: Dispatch, { table, column, replacesColumn }: SelfProps) => ({
  setPeriod: (start: Date, end: Date) => {
    const dayAfterEnd = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
    if (replacesColumn) dispatch(setFilterTable(table, { column: replacesColumn, values: [] }));
    dispatch(setFilterTable(table, { column, values: [start.toISOString(), dayAfterEnd.toISOString()] }));
    dispatch(fetchTable(table));
  },
  clearPeriod: () => {
    dispatch(setFilterTable(table, { column, values: [] }));
    dispatch(fetchTable(table));
  },
});

export default connect(null, mapDispatchToProps)(DateRangeFilter);
