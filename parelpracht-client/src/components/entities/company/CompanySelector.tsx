import { useState } from 'react';
import { connect } from 'react-redux';
import { Dropdown, DropdownProps } from 'semantic-ui-react';
import { CompanyStatus, CompanySummary } from '../../../clients/server.generated';
import { RootState } from '../../../stores/store';
import { SummariesState } from '../../../stores/summaries/reducer';

interface Props {
  value: number;
  options: CompanySummary[];
  onChange: (value: number | number[]) => void;
  disabled?: boolean;
  /** Allow leaving the company empty. Clearing it calls onChange with -1 */
  optional?: boolean;
  /** Also show companies that are inactive */
  includeInactive?: boolean;
  placeholder?: string;
  fluid?: boolean;
}

function CompanySelector(props: Props & DropdownProps) {
  const [open, changeOpen] = useState(false);

  const {
    value,
    onChange,
    options,
    disabled = false,
    optional = false,
    includeInactive = false,
    placeholder = 'Company',
    fluid = false,
  } = props;
  const dropdownOptions = [...options]
    .filter((c) => includeInactive || c.status !== CompanyStatus.INACTIVE)
    .sort((c1, c2) => {
      const n1 = c1.name.toUpperCase();
      const n2 = c2.name.toUpperCase();
      if (n1 < n2) return -1;
      if (n1 > n2) return 1;
      return 0;
    })
    .map((x) => ({
      key: x.id,
      text: x.name,
      value: x.id,
    }));

  return (
    <Dropdown
      placeholder={placeholder}
      disabled={disabled}
      search
      selection
      fluid={fluid}
      clearable={optional}
      error={!optional && !(value > -1) && !open}
      options={dropdownOptions}
      value={value < 0 ? '' : value}
      onChange={(_, data) => onChange(data.value === '' ? -1 : (data.value as number | number[]))}
      // Because the text is also red when error=true, we need to
      // keep a state whether the dropdown is open
      onOpen={() => changeOpen(true)}
      onClose={() => changeOpen(false)}
    />
  );
}

const mapStateToProps = (state: RootState) => ({
  options: (state.summaries as SummariesState).Companies.options,
});

export default connect(mapStateToProps)(CompanySelector);
