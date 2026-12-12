import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Button, ButtonProps, Icon, Modal } from 'semantic-ui-react';
import { useTranslation } from 'react-i18next';
import { Client, Roles, TransferUserParams } from '../../../clients/server.generated';
import { clearSingle, fetchSingle } from '../../../stores/single/actionCreators';
import { SingleEntities } from '../../../stores/single/single';
import UserSelector from './UserSelector';

interface Props extends ButtonProps {
  userId: number;
}

function UserMoveAssignmentsButton({ userId }: Props) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [open, setOpen] = useState<boolean>(false);
  const [selectedUser, setSelectedUser] = useState<number | undefined>(undefined);

  const moveAssignmentsUser = async () => {
    const client = new Client();

    setIsLoading(true);
    await client.transferAssignments(userId, new TransferUserParams({ toUserId: selectedUser! }));
    dispatch(clearSingle(SingleEntities.User));
    dispatch(fetchSingle(SingleEntities.User, userId));
    setIsLoading(false);
    setOpen(false);
  };

  const trigger = (
    <Button>
      <Icon name="arrow up" /> {t('pages.user.responsibilities.transferButton')}
    </Button>
  );

  return (
    <Modal
      onClose={() => {
        setOpen(false);
      }}
      onOpen={() => {
        setOpen(true);
      }}
      closeIcon
      open={open}
      dimmer="blurring"
      size="tiny"
      trigger={trigger}
    >
      <Modal.Header>
        {t('pages.user.responsibilities.transferButton')}
        <Button
          icon
          positive
          disabled={selectedUser === undefined}
          loading={isLoading}
          onClick={() => {
            moveAssignmentsUser().catch(console.error);
          }}
          floated="right"
        >
          <Icon name="arrow right" />
          {t('pages.user.responsibilities.transfer')}
        </Button>
        <Button
          icon
          floated="right"
          onClick={() => {
            setOpen(false);
          }}
        >
          {t('pages.user.responsibilities.cancel')}
        </Button>
      </Modal.Header>
      <Modal.Content>
        <UserSelector
          id="user-selector"
          value={selectedUser}
          onChange={(val: number | '') => setSelectedUser(val === '' ? undefined : val)}
          clearable
          role={Roles.GENERAL}
        />
      </Modal.Content>
    </Modal>
  );
}

export default UserMoveAssignmentsButton;
