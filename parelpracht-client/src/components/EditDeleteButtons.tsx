import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Popup } from 'semantic-ui-react';

interface Props {
  editDisabled?: boolean;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}

/**
 * Small edit and delete buttons for an item in a feed. Deleting asks for confirmation.
 */
function EditDeleteButtons({ editDisabled = false, onEdit, onDelete }: Props) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);

  const remove = () => {
    setDeleting(true);
    onDelete()
      .finally(() => setDeleting(false))
      .catch(console.error);
  };

  return (
    <>
      <Button
        basic
        size="mini"
        icon="pencil"
        style={{ marginLeft: '1em' }}
        title={t('buttons.edit')}
        aria-label={t('buttons.edit')}
        disabled={editDisabled}
        onClick={onEdit}
      />
      <Popup
        trigger={
          <Button
            basic
            size="mini"
            icon="trash"
            title={t('buttons.delete.short')}
            aria-label={t('buttons.delete.short')}
          />
        }
        on="click"
        hideOnScroll
        header={t('buttons.delete.confirm')}
        content={
          <Button color="red" onClick={remove} loading={deleting} disabled={deleting} style={{ marginTop: '0.5em' }}>
            {t('buttons.delete.short')}
          </Button>
        }
      />
    </>
  );
}

export default EditDeleteButtons;
