import { SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Dropdown, DropdownProps, Form } from 'semantic-ui-react';
import COUNTRY_OPTIONS from './countries.json';

interface Country {
  key: string;
  value: string;
  flag: string;
  text: string;
}

const countries: Country[] = COUNTRY_OPTIONS;

interface Props {
  editing: boolean;
  country: string;
  updateValue: (e: SyntheticEvent<HTMLElement>, data: DropdownProps) => void;
  id: string;
}

function CountrySelector({ editing, country, updateValue, id }: Props) {
  const { t } = useTranslation();

  return (
    <Form.Field disabled={!editing}>
      <label htmlFor={id}>{t('entities.company.props.country')}</label>
      <Dropdown
        id={id}
        placeholder={t('entities.company.props.country')}
        fluid
        search
        selection
        clearable
        options={countries}
        value={country}
        lazyLoad
        onChange={(e, data) => updateValue(e, data)}
      />
    </Form.Field>
  );
}

export default CountrySelector;
