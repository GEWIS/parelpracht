import { useState } from 'react';
import { Button, Icon, Input, Modal } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';

interface Props {
  header: string;
  description: string;
  button: string;

  inputField?: string;
  defaultInput?: string;

  onApprove: (parameter?: string) => Promise<void>;

  disabled: boolean;
}

function ConfirmDialogWithParameter({
  header,
  description,
  button,
  inputField,
  defaultInput,
  onApprove,
  disabled,
}: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [input, setInput] = useState<string>(defaultInput ?? '');

  const onClose = () => {
    setOpen(false);
  };

  const handleApprove = () => {
    setLoading(true);
    onApprove(inputField ? input : undefined)
      .then(() => {
        setLoading(false);
        setOpen(false);
      })
      .catch((e) => console.error(e));
  };

  return (
    <Modal
      trigger={
        <Button disabled={disabled} style={{ marginBottom: '0.25rem' }}>
          {button}
        </Button>
      }
      closeIcon
      open={open}
      size="tiny"
      basic
      onOpen={() => setOpen(true)}
      onClose={onClose}
    >
      <Modal.Header>
        <p>{header}</p>
        {inputField ? (
          <Input
            error={input === ''}
            onChange={(event) => setInput(event.target.value)}
            fluid
            placeholder={inputField}
            value={input}
            size="mini"
          />
        ) : null}
      </Modal.Header>
      <Modal.Content>
        <p>{description}</p>
      </Modal.Content>
      <Modal.Actions>
        <Button color="red" onClick={onClose}>
          <Icon name="remove" /> {t('buttons.cancel')}
        </Button>
        <Button
          color="green"
          onClick={handleApprove}
          loading={loading}
          disabled={inputField !== undefined && input === ''}
        >
          <Icon name="checkmark" /> {t('buttons.ok')}
        </Button>
      </Modal.Actions>
    </Modal>
  );
}

export default ConfirmDialogWithParameter;
