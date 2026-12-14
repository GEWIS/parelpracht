import { useState } from 'react';
import { connect } from 'react-redux';
import { Dropdown, DropdownProps } from 'semantic-ui-react';
import { ContactFunction, ContactSummary } from '../../../clients/server.generated';
import { formatContactName, formatFunctionShort, sortContactsByFunction } from '../../../helpers/contact';
import { RootState } from '../../../stores/store';
import { SummariesState } from '../../../stores/summaries/reducer';

interface Props {
  disabled?: boolean;
  /** Allow leaving the contact empty. Clearing it calls onChange with -1 */
  optional?: boolean;
  companyId: number;
  value: number;
  placeholder: string;
  options: ContactSummary[];
  onChange: (value: number | number[]) => void;
}

function ContactSelector(props: Props & DropdownProps) {
  const [open, changeOpen] = useState(false);

  const { value, onChange, options, disabled = false, optional = false, companyId, placeholder } = props;

  const dropdownOptions = sortContactsByFunction([...options], true)
    .filter((c) => c.companyId === companyId && (c.function !== ContactFunction.OLD || c.id === value))
    .map((x) => ({
      key: x.id,
      text: formatContactName(x.firstName, x.lastNamePreposition, x.lastName),
      description: formatFunctionShort(x.function),
      value: x.id,
    }));

  return (
    <Dropdown
      placeholder={placeholder}
      disabled={disabled}
      search
      selection
      clearable={optional}
      error={!optional && value <= 0 && !open}
      options={dropdownOptions}
      value={value < 0 ? '' : value}
      onChange={(_, data) => onChange(data.value === '' ? -1 : (data.value as number | number[]))}
      // Because the text is also red when error=true, we need to
      // keep a state whether the dropdown is open
      onOpen={() => changeOpen(true)}
      onClose={() => changeOpen(false)}
      fluid
    />
  );
}

const mapStateToProps = (state: RootState) => ({
  options: (state.summaries as SummariesState).Contacts.options,
});

export default connect(mapStateToProps)(ContactSelector);
